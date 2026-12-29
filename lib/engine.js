'use strict';
// Deterministic decision engine. No LLM is involved in any irrigation decision.
// Method: FAO-56 style root-zone water balance (ETc = Kc x ET0), management allowed
// depletion p = 0.65 (FAO-56 value for sugarcane), plus a 48-hour rain gate.

const SOILS = { black: { taw: 110 }, medium: { taw: 85 }, light: { taw: 60 } }; // mm of plant-available water in the managed root zone (assumed)
const P_DEPLETION = 0.65;
const KC = { ini: 0.40, mid: 1.25, end: 0.75 };  // FAO-56 sugarcane Kc values; stage timing below is scaled to the cycle length
const ACRE_M2 = 4046.86;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const r1 = (x) => Math.round(x * 10) / 10;
const peff = (r) => (r >= 5 ? 0.8 * r : 0); // simple effective-rain rule

function kcAt(f) {
  if (f < 0.10) return KC.ini;
  if (f < 0.30) return KC.ini + ((KC.mid - KC.ini) * (f - 0.10)) / 0.20;
  if (f < 0.75) return KC.mid;
  return KC.mid + ((KC.end - KC.mid) * (clamp(f, 0.75, 1) - 0.75)) / 0.25;
}
function stageAt(f) {
  if (f < 0.10) return 'germination';
  if (f < 0.30) return 'tillering';
  if (f < 0.75) return 'grand';
  if (f < 0.90) return 'maturity';
  if (f < 1.00) return 'drydown';
  return 'harvest';
}

function buildPlan(s, wx) {
  const cycleDays = (Number(s.cycleMonths) || 12) * 30.4;
  const today = new Date(wx.today + 'T00:00:00Z');
  const planted = new Date((s.plantingDate || wx.today) + 'T00:00:00Z');
  const age = Math.round((today - planted) / 864e5);
  const f = age / cycleDays;
  const stage = age < 0 ? 'notplanted' : stageAt(f);
  const taw = (SOILS[s.soil] || SOILS.medium).taw;
  const raw = P_DEPLETION * taw;
  const ti = wx.daily.findIndex((d) => d.date === wx.today);
  if (ti < 0) throw new Error('Weather data does not include today');
  const kcOf = (off) => kcAt((age + off) / cycleDays);
  const sinceIn = s.daysSinceIrrigation === '' || s.daysSinceIrrigation == null ? 3 : Number(s.daysSinceIrrigation);
  const since = clamp(Number.isFinite(sinceIn) ? sinceIn : 3, 0, 14);

  // Depletion since the last irrigation (soil assumed refilled to field capacity then).
  let dr = 0;
  for (let i = Math.max(0, ti - since + 1); i < ti; i++) {
    dr = clamp(dr + kcOf(i - ti) * wx.daily[i].et0 - peff(wx.daily[i].rain), 0, taw);
  }
  const reported = Math.max(0, Number(s.reportedRainMm) || 0); // farmer-reported rain on the plot
  dr = clamp(dr - peff(reported), 0, taw);

  // When will irrigation be due if nothing changes?
  let sim = dr, dueIn = null;
  for (let j = 0; j < 7 && ti + j < wx.daily.length; j++) {
    const d = wx.daily[ti + j];
    sim = clamp(sim + kcOf(j) * d.et0 - peff(d.rain), 0, taw);
    if (dueIn === null && sim >= raw) dueIn = j;
  }

  const prob = wx.prob48 ?? 50;
  const exp48 = wx.rain48 >= 5 ? 0.8 * wx.rain48 : 0;
  const due = dr >= raw;
  const actions = [];
  const push = (code, severity, params = {}) => actions.push({ code, severity, params });
  const kl = (mm) => Math.round((mm * ACRE_M2) / 1000);

  if (stage === 'notplanted') push('notplanted', 'info');
  else if (stage === 'harvest') push('harvest', 'info');
  else if (stage === 'drydown') {
    if (dr >= 0.9 * taw) push('drydown_stress', 'warn'); else push('drydown', 'info');
  } else if (due) {
    if (prob >= 50 && exp48 >= 0.6 * dr) push('hold_rain', 'info', { rain: r1(wx.rain48) });
    else if (wx.rain48 >= 5) push('irrigate_light', 'warn', { mm: Math.round(dr * 0.5), kl: kl(dr * 0.5), rain: r1(wx.rain48), prob });
    else push('irrigate', 'action', { mm: Math.round(dr), kl: kl(dr) });
  } else push('not_due', 'info', { dueIn });

  const tmax = Math.max(wx.daily[ti].tmax ?? 0, wx.daily[ti + 1]?.tmax ?? 0);
  if (tmax >= 40) push('heat', 'warn', { t: Math.round(tmax) });
  if (wx.rain24 >= 64.5) push('heavy', 'alert', { mm: Math.round(wx.rain24) }); // IMD "heavy rain" lower bound
  if (stage !== 'notplanted' && exp48 > taw - dr && exp48 > 20) push('waterlog', 'warn');

  if (stage === 'tillering' || (stage === 'grand' && f < 0.40)) {
    if (wx.rain48 >= 10) push('fert_wait', 'warn', { rain: r1(wx.rain48) });
    else if (dr <= raw) push('fert_ok', 'info');
    else push('fert_dry', 'info');
  }

  const cIn = s.canalInDays === '' || s.canalInDays == null ? NaN : Number(s.canalInDays);
  if (Number.isFinite(cIn) && cIn >= 0 && cIn <= 5 && stage !== 'notplanted') {
    let sm = dr;
    for (let j = 0; j <= cIn; j++) sm = clamp(sm + kcOf(j) * wx.daily[ti + j].et0 - peff(wx.daily[ti + j].rain), 0, taw);
    const around = (wx.daily[ti + cIn]?.rain || 0) + (wx.daily[ti + cIn + 1]?.rain || 0);
    const pc = wx.daily[ti + cIn]?.prob ?? 50;
    // Canal turns are rare and costly to miss: skip only when soil will still be moist AND heavy rain is likely.
    if (sm < 0.3 * raw && around >= 25 && pc >= 60) push('canal_skip', 'warn', { d: cIn });
    else push('canal_use', 'info', { d: cIn });
  }

  return {
    stage, ageDays: age, cyclePct: Math.round(clamp(f, 0, 1.5) * 100), kc: Math.round(kcOf(0) * 100) / 100,
    water: { taw, raw: r1(raw), depletion: r1(dr), dueNow: due, dueIn, rain24: r1(wx.rain24), rain48: r1(wx.rain48), prob48: prob, etcToday: r1(kcOf(0) * wx.daily[ti].et0) },
    actions,
    forecast: wx.daily.slice(ti, ti + 7).map((d) => ({ date: d.date, tmax: d.tmax, tmin: d.tmin, rain: d.rain, prob: d.prob })),
    assumptions: [
      `Plant-available water in the managed root zone is assumed as ${taw} mm for this soil type; irrigation is triggered at ${r1(raw)} mm of depletion (FAO-56 p = 0.65).`,
      'Crop coefficient follows FAO-56 sugarcane values (0.40 early, 1.25 mid-season, 0.75 late) with stage timing scaled to your crop cycle length.',
      'Reference evapotranspiration (ET0) and rain come from the Open-Meteo forecast model for the grid cell around your plot, not from a sensor on your plot.',
      'Rain is counted as effective only above 5 mm per day, at 80%. "Next 48 hours" uses hourly forecast rain from now.',
      'Fertiliser and dry-down notes are timing hints only. Doses and stop dates must come from your KVK or sugar mill.',
    ],
  };
}

module.exports = { buildPlan, kcAt, stageAt, SOILS };
