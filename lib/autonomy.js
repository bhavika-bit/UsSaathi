'use strict';
// Background autonomy: daily briefings and weather alerts for consenting farmers, retention purge, and the nightly RLAIF self-play + guideline reflection.
// The system advises only. It never operates pumps or any other equipment.
const crypto = require('crypto');
const store = require('./store');
const rlaif = require('./rlaif');
const agent = require('./agent');
const llm = require('./llm');
const scen = require('./scenarios');
const { buildPlan } = require('./engine');
const { render } = require('./i18n');

const state = { lastTick: null, lastError: null, briefings: 0, alerts: 0, purged: 0, selfPlay: 0 };
const DAY = 864e5, RETAIN = { history: 90 * DAY, inbox: 30 * DAY, inactive: 365 * DAY };
const item = (kind, wx, msgs) => ({ id: crypto.randomUUID(), ts: Date.now(), date: wx.today, kind, severity: msgs[0].severity, text: msgs.map((m) => m.text).join('\n'), read: false });

async function tick(getWeather, now = Date.now()) {
  state.lastTick = now;
  for (const id of store.list().slice(0, 200)) {
    try {
      const rec = store.read(id);
      if (!rec || !rec.consent.store || !rec.consent.briefing || !rec.setup) continue;
      const wx = await getWeather(rec.setup.lat, rec.setup.lon);
      if (wx.localHour < 6) continue;
      const plan = buildPlan(rec.setup, wx), msgs = render(plan.actions, rec.lang), codes = ['heavy', 'heat'].filter((c) => plan.actions.some((a) => a.code === c));
      store.update(id, (r) => {
        const done = r.lastBriefingDate === wx.today;
        if (!done) { r.inbox.push(item('daily', wx, msgs)); store.aud(r, 'briefing_created'); r.lastBriefingDate = wx.today; state.briefings++; codes.forEach((c) => { r.alertsSent[`${wx.today}:${c}`] = true; }); }
        for (const c of codes) if (!r.alertsSent[`${wx.today}:${c}`]) { r.inbox.push(item('alert', wx, render(plan.actions.filter((a) => a.code === c), r.lang))); r.alertsSent[`${wx.today}:${c}`] = true; store.aud(r, 'alert_created'); state.alerts++; }
        r.inbox = r.inbox.slice(-30);
        for (const k of Object.keys(r.alertsSent)) if (k.slice(0, 10) < wx.today) delete r.alertsSent[k];
      });
    } catch (e) { state.lastError = `${e.message}`.slice(0, 120); }
  }
  if (now - rlaif.stats().lastNightly > DAY) await nightly(now);
}

async function nightly(now = Date.now()) {
  rlaif.bump({ lastNightly: now });
  for (const id of store.list()) {
    try {
      const rec = store.read(id); if (!rec) continue;
      if (now - (rec.lastSeen || rec.created) > RETAIN.inactive) { store.remove(id); state.purged++; continue; }
      store.update(id, (r) => { r.history = r.history.filter((h) => now - h.t < RETAIN.history); r.inbox = r.inbox.filter((i) => now - i.ts < RETAIN.inbox); });
    } catch (e) { state.lastError = `${e.message}`.slice(0, 120); }
  }
  if (process.env.RLAIF_ENABLED === '0' || !llm.real()) return;
  const day = Math.floor(now / DAY);
  for (const s of scen.build(day, Number(process.env.SELFPLAY_N) || 6)) { await agent.respond({ ...s, source: 'synthetic' }); state.selfPlay++; }
  if (rlaif.stats().pairsSinceReflection >= 20) await rlaif.reflect({ seed: day });
}

function start(getWeather) {
  const run = () => tick(getWeather).catch((e) => { state.lastError = e.message; });
  setInterval(run, 15 * 60e3).unref(); setTimeout(run, 20e3).unref();
}
module.exports = { start, tick, nightly, state };
