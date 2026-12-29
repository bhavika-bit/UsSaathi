'use strict';
// A fake Upstash REST server proves that only ciphertext leaves the host, that data survives a wiped disk, and that deletes propagate.
const os = require('os'), fs = require('fs'), path = require('path'), http = require('http');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'uss-persist-'));
process.env.APP_ENC_KEY = 'f'.repeat(64);
const test = require('node:test');
const assert = require('node:assert');
const cr = require('../lib/crypto'), store = require('../lib/store'), persist = require('../lib/persist');

const db = new Map(); let fake;
test.before(async () => {
  fake = http.createServer((req, res) => {
    const parts = []; req.on('data', (c) => parts.push(c)); req.on('end', () => {
      if (req.headers.authorization !== 'Bearer tok') { res.statusCode = 401; return res.end('{"error":"unauthorized"}'); }
      const [c, k, ...rest] = JSON.parse(Buffer.concat(parts).toString()); let result = null;
      if (c === 'SET') { db.set(k, rest[0]); result = 'OK'; } else if (c === 'GET') result = db.get(k) ?? null;
      else if (c === 'DEL') result = db.delete(k) ? 1 : 0; else if (c === 'SCAN') result = ['0', [...db.keys()]];
      res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ result }));
    });
  });
  await new Promise((r) => fake.listen(0, r));
  process.env.UPSTASH_REDIS_REST_URL = `http://localhost:${fake.address().port}`; process.env.UPSTASH_REDIS_REST_TOKEN = 'tok';
  store.init();
});
test.after(() => fake.close());

test('only ciphertext is replicated, and data survives a wiped disk', async () => {
  const id = cr.farmerId(cr.randomToken());
  store.create(id, { consent: { briefing: true, improve: false }, setup: { lat: 16.705, lon: 74.243, plantingDate: '2026-01-16', soil: 'black' }, lang: 'mr' });
  store.update(id, (r) => { r.history.push({ t: 1, q: 'आज पाणी द्यावे का?', a: 'secret answer' }); });
  await persist.flush();
  const remote = db.get(`uss:farmers/${id}.enc`);
  assert.ok(remote && remote.startsWith('v1.')); assert.ok(!/पाणी|secret|16\.705|black/.test(remote));
  fs.rmSync(path.join(process.env.DATA_DIR, 'farmers'), { recursive: true }); // simulate a restart on a host with an ephemeral disk
  assert.strictEqual(store.read(id.replace(/./, (m) => (m === 'a' ? 'b' : 'a'))), null);
  const r = await persist.restore(); assert.ok(r.restored >= 1);
  assert.strictEqual(store.read(id).history[0].a, 'secret answer');
});
test('delete propagates to the replica; restore ignores unexpected paths', async () => {
  const id = cr.farmerId(cr.randomToken());
  store.create(id, { consent: { briefing: false, improve: false }, setup: null, lang: 'en' }); await persist.flush();
  assert.ok(db.has(`uss:farmers/${id}.enc`));
  store.remove(id); await persist.del(`farmers/${id}.enc`);
  assert.ok(!db.has(`uss:farmers/${id}.enc`));
  db.set('uss:../../evil.txt', 'x'); db.set('uss:farmers/not-an-id.enc', 'x');
  await persist.restore();
  assert.ok(!fs.existsSync(path.join(process.env.DATA_DIR, '..', 'evil.txt')) && !fs.existsSync(path.join(process.env.DATA_DIR, 'farmers', 'not-an-id.enc')));
});
test('no-op updates do not trigger rewrites (protects the free command quota)', async () => {
  const id = cr.farmerId(cr.randomToken());
  store.create(id, { consent: { briefing: true, improve: false }, setup: null, lang: 'en' });
  const f = path.join(process.env.DATA_DIR, 'farmers', id + '.enc'), before = fs.readFileSync(f, 'utf8');
  store.update(id, (r) => { r.inbox = r.inbox.slice(-30); });
  assert.strictEqual(fs.readFileSync(f, 'utf8'), before);
});
