'use strict';
const os = require('os'), fs = require('fs'), path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'uss-auto-'));
process.env.APP_ENC_KEY = 'c'.repeat(64);
const test = require('node:test');
const assert = require('node:assert');
const cr = require('../lib/crypto'), store = require('../lib/store'), autonomy = require('../lib/autonomy'), scen = require('../lib/scenarios');
store.init();

const setup = { lat: 16.705, lon: 74.243, plantingDate: '2026-01-16', cycleMonths: 12, soil: 'black', daysSinceIrrigation: 12 };
const weather = (o = {}, hour = 9) => async () => ({ ...scen.wx(o), localHour: hour });
const newFarmer = (consent) => { const id = cr.farmerId(cr.randomToken()); store.create(id, { consent, setup, lang: 'en' }); return id; };

test('daily briefing is created once per day, only after 6 am local, only with consent', async () => {
  const on = newFarmer({ briefing: true, improve: false }), off = newFarmer({ briefing: false, improve: false });
  await autonomy.tick(weather({}, 5), Date.now());
  assert.strictEqual(store.read(on).inbox.length, 0);
  await autonomy.tick(weather({}, 9), Date.now()); await autonomy.tick(weather({}, 10), Date.now());
  const inbox = store.read(on).inbox;
  assert.strictEqual(inbox.length, 1); assert.strictEqual(inbox[0].kind, 'daily'); assert.match(inbox[0].text, /Irrigate today/);
  assert.strictEqual(store.read(off).inbox.length, 0);
});
test('a new heat alert later the same day is sent once', async () => {
  const id = newFarmer({ briefing: true, improve: false });
  await autonomy.tick(weather({}), Date.now());
  await autonomy.tick(weather({ tmax: 41 }), Date.now()); await autonomy.tick(weather({ tmax: 41 }), Date.now());
  const kinds = store.read(id).inbox.map((i) => i.kind);
  assert.deepStrictEqual(kinds, ['daily', 'alert']);
});
test('nightly purge removes old history, old inbox items and long-inactive farmers', async () => {
  const id = newFarmer({ briefing: false, improve: false }), stale = newFarmer({ briefing: false, improve: false }), now = Date.now();
  store.update(id, (r) => { r.history = [{ t: now - 100 * 864e5, q: 'old', a: 'old' }, { t: now, q: 'new', a: 'new' }]; r.inbox = [{ ts: now - 40 * 864e5, text: 'old' }]; });
  store.update(stale, (r) => { r.lastSeen = now - 400 * 864e5; });
  await autonomy.nightly(now);
  const rec = store.read(id); assert.strictEqual(rec.history.length, 1); assert.strictEqual(rec.inbox.length, 0);
  assert.strictEqual(store.read(stale), null);
});
