'use strict';
// Parsing tests against fixtures that follow the documented API response shapes. They do not call the network.
const test = require('node:test');
const assert = require('node:assert');
const sources = require('../lib/sources');

function withFetch(handler, fn) {
  const real = global.fetch;
  global.fetch = async (url, opts) => { const body = await handler(String(url), opts); return { ok: true, status: 200, json: async () => body }; };
  return Promise.resolve(fn()).finally(() => { global.fetch = real; });
}
const dayStr = (off) => new Date(Date.now() + off * 864e5).toISOString().slice(0, 10);

test('getWeather normalises Open-Meteo output and sums the next 24/48 h of rain', () => withFetch(() => {
  const time = [], tmax = [], tmin = [], rain = [], prob = [], et0 = [];
  for (let i = -14; i <= 6; i++) { time.push(dayStr(i)); tmax.push(35); tmin.push(23); rain.push(i === 1 ? 12 : 0); prob.push(i >= 0 ? 40 : null); et0.push(5); }
  const ht = [], hp = [];
  for (let i = -14 * 24; i < 7 * 24; i++) { const t = new Date(Date.now() + i * 3600e3); ht.push(t.toISOString().slice(0, 13) + ':00'); hp.push(0.5); }
  return { utc_offset_seconds: 0, daily: { time, temperature_2m_max: tmax, temperature_2m_min: tmin, precipitation_sum: rain, precipitation_probability_max: prob, et0_fao_evapotranspiration: et0 }, hourly: { time: ht, precipitation: hp } };
}, async () => {
  const wx = await sources.getWeather(16.7, 74.2);
  assert.strictEqual(wx.today, dayStr(0));
  assert.ok(Math.abs(wx.rain24 - 12) < 1.01 && Math.abs(wx.rain48 - 24) < 1.01, `${wx.rain24} ${wx.rain48}`);
  assert.strictEqual(wx.prob48, 40);
  assert.strictEqual(wx.daily.length, 21);
}));

test('getClimate builds monthly totals and normals from NASA POWER shapes', () => withFetch((url) => {
  if (url.includes('/climatology/')) { const o = (v) => Object.fromEntries(['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC','ANN'].map((m) => [m, v])); return { properties: { parameter: { T2M_MAX: o(33), PRECTOTCORR: o(2) } } }; }
  const T2M_MAX = {}, PRECTOTCORR = {};
  for (let i = 4; i <= 368; i++) { const k = dayStr(-i).replace(/-/g, ''); T2M_MAX[k] = i % 50 === 0 ? 41 : 34; PRECTOTCORR[k] = 1; }
  return { properties: { parameter: { T2M_MAX, T2M_MIN: T2M_MAX, PRECTOTCORR } } };
}, async () => {
  const c = await sources.getClimate(16.7, 74.2);
  assert.ok(c.months.length >= 11 && c.months.length <= 13, `months ${c.months.length}`);
  assert.ok(c.months.every((m) => m.normRain > 0 && m.normTmax === 33));
  assert.ok(c.heatDays >= 5);
}));

test('getLandsat converts DN to degrees C and NDVI, and builds tile URLs', () => withFetch((url) => {
  if (url.endsWith('/search')) return { features: [{ id: 'LC09_A', properties: { datetime: '2026-12-01T05:00:00Z', 'eo:cloud_cover': 5, platform: 'landsat-9' } }, { id: 'LC08_B', properties: { datetime: '2026-11-15T05:00:00Z', 'eo:cloud_cover': 12, platform: 'landsat-8' } }] };
  return { values: [Math.round((310 - 149) / 0.00341802), 9000 + 14545, 30000 + 14545] };
}, async () => {
  const r = await sources.getLandsat(16.7, 74.2);
  assert.strictEqual(r.scene.id, 'LC09_A');
  assert.strictEqual(r.series.length, 2);
  assert.ok(Math.abs(r.series[0].lst - 36.85) < 0.2, `lst ${r.series[0].lst}`);
  assert.ok(Math.abs(r.series[0].ndvi - 0.39) < 0.02, `ndvi ${r.series[0].ndvi}`);
  assert.ok(r.tiles.lst.includes('{z}/{x}/{y}') && r.tiles.lst.includes('collection=landsat-c2-l2&item=LC09_A'));
}));
