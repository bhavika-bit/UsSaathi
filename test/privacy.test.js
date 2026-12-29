'use strict';
const os = require('os'), fs = require('fs'), path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'uss-priv-'));
process.env.APP_ENC_KEY = 'a'.repeat(64);
const test = require('node:test');
const assert = require('node:assert');
const cr = require('../lib/crypto');
const store = require('../lib/store');
const guard = require('../lib/guard');
store.init();

test('encryption round-trips and rejects tampering and wrong context', () => {
  const t = cr.encrypt('secret plot 16.705', 'farmer:abc');
  assert.strictEqual(cr.decrypt(t, 'farmer:abc'), 'secret plot 16.705');
  assert.throws(() => cr.decrypt(t, 'farmer:xyz'));
  const raw = Buffer.from(t.slice(3), 'base64url'); raw[raw.length - 1] ^= 1;
  assert.throws(() => cr.decrypt('v1.' + raw.toString('base64url'), 'farmer:abc'));
  assert.notStrictEqual(cr.encrypt('x', 'c'), cr.encrypt('x', 'c')); // fresh IV every time
});
test('farmer id is a keyed hash, not the bearer token', () => {
  const tok = cr.randomToken(), id = cr.farmerId(tok);
  assert.match(id, /^[0-9a-f]{32}$/); assert.ok(!tok.includes(id)); assert.strictEqual(id, cr.farmerId(tok));
});
test('stored files contain no plaintext and can be exported, updated and deleted', () => {
  const id = cr.farmerId(cr.randomToken());
  store.create(id, { consent: { briefing: true, improve: false }, setup: { lat: 16.70512, lon: 74.24331, plantingDate: '2026-01-16', soil: 'black' }, lang: 'mr' });
  const raw = fs.readFileSync(path.join(process.env.DATA_DIR, 'farmers', id + '.enc'), 'utf8');
  assert.ok(!/16\.70|74\.24|black|2026-01-16/.test(raw));
  const rec = store.read(id); assert.strictEqual(rec.setup.lat, 16.705); // minimised to ~100 m
  store.update(id, (r) => { r.history.push({ t: 1, q: 'q', a: 'a' }); });
  assert.strictEqual(store.read(id).history.length, 1);
  assert.strictEqual(store.remove(id), true); assert.strictEqual(store.read(id), null);
});
test('cleanSetup rejects bad input and drops unknown fields', () => {
  assert.throws(() => store.cleanSetup({ lat: 999, lon: 0, plantingDate: '2026-01-01' }));
  assert.throws(() => store.cleanSetup({ lat: 1, lon: 1, plantingDate: 'yesterday' }));
  const s = store.cleanSetup({ lat: 16.7, lon: 74.2, plantingDate: '2026-01-01', soil: 'x', evil: '<script>', canalInDays: 99 });
  assert.strictEqual(s.soil, 'medium'); assert.ok(!('evil' in s)); assert.strictEqual(s.canalInDays, 5);
});
test('guard blocks doses, ungrounded numbers, links and wrong script', () => {
  const ctx = { facts: ['Irrigate today: about 76 mm.'], question: '', lang: 'en' };
  assert.ok(guard.check('Irrigate today, about 76 mm of water is needed.', ctx).ok);
  assert.ok(guard.check('Apply 50 kg urea per acre.', ctx).reasons.includes('dose'));
  assert.ok(guard.check('Give about 300 mm of water.', ctx).reasons.includes('ungrounded_number'));
  assert.ok(guard.check('See http://example.com for details.', ctx).reasons.includes('link'));
  assert.ok(guard.check('आज पाणी द्या, सुमारे ७६ मिमी.', { ...ctx, lang: 'mr' }).ok);
  assert.ok(guard.check('Irrigate today with water please now', { ...ctx, lang: 'mr' }).reasons.includes('wrong_script'));
  assert.ok(guard.check('Call the Kisan Call Centre on 1800-180-1551.', ctx).ok);
});
