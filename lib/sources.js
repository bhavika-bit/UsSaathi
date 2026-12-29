'use strict';
// Public data sources, all keyless:
//  - Open-Meteo: forecast, past weather and FAO-56 ET0
//  - NASA POWER: satellite/reanalysis-derived daily temperature and rainfall, plus monthly normals
//  - Microsoft Planetary Computer: Landsat 8/9 Collection 2 Level-2 (USGS) via STAC + tile API
const UA = { 'User-Agent': 'UsSaathi/1.0 (open-source educational project)' };
const STAC = 'https://planetarycomputer.microsoft.com/api/stac/v1';
const DATA = 'https://planetarycomputer.microsoft.com/api/data/v1';
const iso = (d) => d.toISOString().slice(0, 10);
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

async function getJson(url, opts = {}, timeout = 15000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const r = await fetch(url, { ...opts, signal: ctrl.signal, headers: { ...UA, ...(opts.headers || {}) } });
    if (!r.ok) throw new Error(`${new URL(url).host} responded ${r.status}`);
    return await r.json();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error(`${new URL(url).host} timed out`);
    throw e;
  } finally { clearTimeout(timer); }
}

async function mapLimit(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}

async function getWeather(lat, lon) {
  if (process.env.DEMO_MODE === '1') return demoWeather();
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,et0_fao_evapotranspiration' +
    '&hourly=precipitation&past_days=14&forecast_days=7&timezone=auto';
  const j = await getJson(u);
  const d = j.daily;
  const daily = d.time.map((date, i) => ({
    date, tmax: d.temperature_2m_max[i], tmin: d.temperature_2m_min[i], rain: d.precipitation_sum[i] ?? 0,
    prob: d.precipitation_probability_max[i], et0: d.et0_fao_evapotranspiration[i] ?? 4.5,
  }));
  const local = new Date(Date.now() + (j.utc_offset_seconds || 0) * 1000).toISOString();
  const today = local.slice(0, 10), hourKey = local.slice(0, 13);
  const h = j.hourly, k0 = Math.max(0, h.time.findIndex((t) => t.slice(0, 13) >= hourKey));
  const sum = (n) => h.precipitation.slice(k0, k0 + n).reduce((a, b) => a + (b || 0), 0);
  const ti = daily.findIndex((x) => x.date === today);
  const probs = [daily[ti]?.prob, daily[ti + 1]?.prob].filter((p) => p != null);
  return { today, localHour: Number(local.slice(11, 13)), daily, rain24: sum(24), rain48: sum(48), prob48: probs.length ? Math.max(...probs) : null, source: 'Open-Meteo' };
}

function demoWeather() { // only used when DEMO_MODE=1 (offline testing). Never enabled by default.
  const base = new Date(); base.setUTCHours(0, 0, 0, 0);
  const daily = [];
  for (let i = -14; i <= 6; i++) daily.push({ date: iso(new Date(base.getTime() + i * 864e5)), tmax: 36, tmin: 24, rain: i === 2 ? 18 : 0, prob: i >= 0 ? (i === 2 ? 70 : 10) : null, et0: 5.5 });
  return { today: iso(base), localHour: 9, daily, rain24: 0, rain48: 2, prob48: 20, source: 'demo', demo: true };
}

async function getClimate(lat, lon) {
  const end = new Date(Date.now() - 4 * 864e5), start = new Date(end.getTime() - 364 * 864e5);
  const fmt = (d) => iso(d).replace(/-/g, '');
  const q = `longitude=${lon}&latitude=${lat}&community=AG&format=JSON`;
  const [daily, clim] = await Promise.allSettled([
    getJson(`https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M_MAX,T2M_MIN,PRECTOTCORR&${q}&start=${fmt(start)}&end=${fmt(end)}`, {}, 40000),
    getJson(`https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=T2M_MAX,PRECTOTCORR&${q}`, {}, 40000),
  ]);
  if (daily.status !== 'fulfilled') throw daily.reason;
  const P = daily.value.properties.parameter;
  const months = {};
  let heatDays = 0, valid = 0;
  for (const [ymd, tmax] of Object.entries(P.T2M_MAX)) {
    if (tmax < -900) continue;
    const key = `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}`;
    const m = (months[key] ||= { n: 0, tsum: 0, rain: 0 });
    m.n++; m.tsum += tmax; valid++;
    const r = P.PRECTOTCORR?.[ymd]; if (r != null && r > -900) m.rain += r;
    if (tmax >= 40) heatDays++;
  }
  const cp = clim.status === 'fulfilled' ? clim.value.properties.parameter : null;
  const out = Object.keys(months).sort().map((key) => {
    const [y, mo] = key.split('-').map(Number);
    const dim = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    const m = months[key];
    return {
      key, label: `${MONTH_NAMES[mo - 1]} ${String(y).slice(2)}`, complete: m.n >= 0.85 * dim,
      tmax: Math.round((m.tsum / m.n) * 10) / 10, rain: Math.round(m.rain),
      normTmax: cp ? Math.round(cp.T2M_MAX[MON[mo - 1]] * 10) / 10 : null,
      normRain: cp ? Math.round(cp.PRECTOTCORR[MON[mo - 1]] * dim) : null,
    };
  }).filter((m) => m.complete);
  const sumRain = out.reduce((a, m) => a + m.rain, 0), sumNorm = out.reduce((a, m) => a + (m.normRain ?? 0), 0);
  return { months: out, heatDays, validDays: valid, rainTotal: sumRain, rainNormal: cp ? sumNorm : null, source: 'NASA POWER (daily) with POWER climatology as the normal' };
}

function tileUrls(id) {
  const base = `${DATA}/item/tiles/WebMercatorQuad/{z}/{x}/{y}@1x?collection=landsat-c2-l2&item=${encodeURIComponent(id)}&nodata=0`;
  const ex = (s) => encodeURIComponent(s);
  return {
    // Landsat C2 L2 surface temperature: K = DN*0.00341802 + 149.0
    lst: `${base}&assets=lwir11&asset_as_band=true&expression=${ex('lwir11*0.00341802+149.0-273.15')}&rescale=20,50&colormap_name=inferno`,
    // NDVI from surface reflectance DN (scale 0.0000275, offset -0.2) simplifies to (nir-red)/(nir+red-14545.5)
    ndvi: `${base}&assets=nir08&assets=red&asset_as_band=true&expression=${ex('(nir08-red)/(nir08+red-14545.5)')}&rescale=0,0.9&colormap_name=rdylgn`,
    rgb: `${base}&assets=red&assets=green&assets=blue&rescale=7000,16000&color_formula=${ex('gamma RGB 2.7, saturation 1.4, sigmoidal RGB 12 0.5')}`,
  };
}

async function getLandsat(lat, lon) {
  const end = new Date(), start = new Date(end.getTime() - 365 * 864e5);
  const res = await getJson(`${STAC}/search`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      collections: ['landsat-c2-l2'], intersects: { type: 'Point', coordinates: [lon, lat] },
      datetime: `${iso(start)}T00:00:00Z/${iso(end)}T23:59:59Z`, query: { 'eo:cloud_cover': { lt: 40 } },
      sortby: [{ field: 'datetime', direction: 'desc' }], limit: 16,
    }),
  }, 30000);
  const items = (res.features || []).map((f) => ({ id: f.id, date: f.properties.datetime, cloud: f.properties['eo:cloud_cover'], platform: f.properties.platform }));
  if (!items.length) return { scene: null, tiles: null, series: [] };
  const scene = items.find((i) => i.cloud <= 20) || items[0];
  const pts = await mapLimit(items, 4, async (it) => {
    try {
      const j = await getJson(`${DATA}/item/point/${lon},${lat}?collection=landsat-c2-l2&item=${encodeURIComponent(it.id)}&assets=lwir11&assets=red&assets=nir08`, {}, 25000);
      const [lw, red, nir] = j.values || [];
      const row = { date: it.date.slice(0, 10), cloud: Math.round(it.cloud), lst: null, ndvi: null };
      if (lw > 0) { const c = lw * 0.00341802 + 149.0 - 273.15; if (c > -10 && c < 80) row.lst = Math.round(c * 10) / 10; }
      if (red > 0 && nir > 0) { const v = (nir - red) / (nir + red - 14545.5); if (v >= -1 && v <= 1) row.ndvi = Math.round(v * 100) / 100; }
      return row;
    } catch { return null; }
  });
  const series = pts.filter((r) => r && (r.lst != null || r.ndvi != null)).sort((a, b) => a.date.localeCompare(b.date));
  return { scene, tiles: tileUrls(scene.id), series, source: 'Landsat 8/9 Collection 2 Level-2 (USGS) via Microsoft Planetary Computer' };
}

async function ping(name, url, opts) {
  const t = Date.now();
  try { await getJson(url, opts, 9000); return { name, ok: true, ms: Date.now() - t }; }
  catch (e) { return { name, ok: false, ms: Date.now() - t, error: e.message }; }
}
async function health() {
  return Promise.all([
    ping('Open-Meteo weather', 'https://api.open-meteo.com/v1/forecast?latitude=16.7&longitude=74.2&daily=temperature_2m_max&forecast_days=1'),
    ping('NASA POWER climate', 'https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=T2M&community=AG&longitude=74.2&latitude=16.7&format=JSON'),
    ping('Landsat via Planetary Computer', `${STAC}/collections/landsat-c2-l2`),
  ]);
}

module.exports = { getWeather, getClimate, getLandsat, health, tileUrls };
