'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { buildPlan } = require('../lib/engine');
const { T, render } = require('../lib/i18n');

const TODAY = '2026-06-15';
const dayStr = (off) => new Date(new Date(TODAY + 'T00:00:00Z').getTime() + off * 864e5).toISOString().slice(0, 10);
function wx({ et0 = 5.5, rain = 0, tmax = 34, r24 = 0, r48 = 0, prob = 20 } = {}) {
  const daily = [];
  for (let i = -14; i <= 6; i++) daily.push({ date: dayStr(i), tmax, tmin: 24, rain: i >= 0 ? rain : 0, prob: i >= 0 ? prob : null, et0 });
  return { today: TODAY, daily, rain24: r24, rain48: r48, prob48: prob };
}
const setup = (over = {}) => ({ plantingDate: dayStr(-150), cycleMonths: 12, soil: 'black', daysSinceIrrigation: 12, ...over });
const first = (plan) => plan.actions[0].code;

test('dry weather and due -> irrigate with a sensible depth', () => {
  const p = buildPlan(setup(), wx());
  assert.strictEqual(first(p), 'irrigate');
  assert.ok(p.water.depletion > 60 && p.water.depletion < 90, `depletion ${p.water.depletion}`);
  assert.strictEqual(p.stage, 'grand');
});
test('large rain forecast with high probability -> hold irrigation', () => {
  assert.strictEqual(first(buildPlan(setup(), wx({ r48: 60, prob: 80 }))), 'hold_rain');
});
test('small / uncertain rain -> lighter irrigation, not zero', () => {
  assert.strictEqual(first(buildPlan(setup(), wx({ r48: 10, prob: 30 }))), 'irrigate_light');
});
test('recently irrigated -> not due, with a due-in estimate', () => {
  const p = buildPlan(setup({ daysSinceIrrigation: 8 }), wx());
  assert.strictEqual(first(p), 'not_due');
  assert.strictEqual(p.water.dueIn, 3);
  assert.strictEqual(buildPlan(setup({ daysSinceIrrigation: 3 }), wx()).water.dueIn, null);
});
test('pre-harvest dry-down stops irrigation', () => {
  const p = buildPlan(setup({ plantingDate: dayStr(-347) }), wx());
  assert.strictEqual(p.stage, 'drydown');
  assert.strictEqual(first(p), 'drydown');
});
test('past the cycle length -> harvest; future planting -> notplanted', () => {
  assert.strictEqual(first(buildPlan(setup({ plantingDate: dayStr(-400) }), wx())), 'harvest');
  assert.strictEqual(first(buildPlan(setup({ plantingDate: dayStr(10) }), wx())), 'notplanted');
});
test('heat and heavy-rain alerts', () => {
  assert.ok(buildPlan(setup(), wx({ tmax: 41 })).actions.some((a) => a.code === 'heat'));
  assert.ok(buildPlan(setup(), wx({ r24: 80, r48: 90, prob: 90 })).actions.some((a) => a.code === 'heavy'));
});
test('fertiliser timing follows rain', () => {
  const s = setup({ plantingDate: dayStr(-60), daysSinceIrrigation: 3 });
  assert.ok(buildPlan(s, wx({ r48: 12 })).actions.some((a) => a.code === 'fert_wait'));
  assert.ok(buildPlan(s, wx()).actions.some((a) => a.code === 'fert_ok'));
});
test('canal turn: use by default, skip only if soil stays moist and heavy rain is likely', () => {
  assert.ok(buildPlan(setup({ daysSinceIrrigation: 3, canalInDays: 3 }), wx()).actions.some((a) => a.code === 'canal_use'));
  assert.ok(buildPlan(setup({ daysSinceIrrigation: 1, canalInDays: 3 }), wx({ rain: 30, prob: 80 })).actions.some((a) => a.code === 'canal_skip'));
});
test('farmer-reported rain reduces depletion', () => {
  const a = buildPlan(setup(), wx()).water.depletion, b = buildPlan(setup({ reportedRainMm: 20 }), wx()).water.depletion;
  assert.ok(b < a);
});
test('every action code has Marathi, Hindi and English text', () => {
  const codes = Object.keys(T.en);
  for (const l of ['mr', 'hi']) assert.deepStrictEqual(Object.keys(T[l]).sort(), codes.slice().sort());
  const p = { mm: 40, kl: 162, rain: 20, prob: 60, dueIn: 2, t: 41, d: 3 };
  for (const l of ['en', 'mr', 'hi']) for (const c of codes) assert.ok(render([{ code: c, severity: 'info', params: p }], l)[0].text.length > 10);
});
