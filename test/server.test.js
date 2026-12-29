'use strict';
// End-to-end: real server process + a fake Sarvam voice API. Offline demo weather, no LLM.
const os = require('os'), fs = require('fs'), path = require('path'), http = require('http');
const { spawn } = require('child_process');
const test = require('node:test');
const assert = require('node:assert');

let child, base, fake, fakeSeen = [];
const today = new Date(Date.now() - 150 * 864e5).toISOString().slice(0, 10);
const setup = { lat: 16.705, lon: 74.2433, plantingDate: today, cycleMonths: 12, soil: 'black', daysSinceIrrigation: 12 };
const call = (p, { method = 'GET', body, headers = {}, raw } = {}) => fetch(base + p, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers }, body: raw || (body ? JSON.stringify(body) : undefined) });

test.before(async () => {
  fake = http.createServer((req, res) => {
    const parts = []; req.on('data', (c) => parts.push(c)); req.on('end', () => {
      fakeSeen.push({ url: req.url, key: req.headers['api-subscription-key'], ctype: req.headers['content-type'] });
      res.setHeader('content-type', 'application/json');
      res.end(req.url === '/speech-to-text' ? JSON.stringify({ transcript: 'आज पाणी द्यावे का?', language_code: 'mr-IN' }) : JSON.stringify({ audios: ['UklGRg=='] }));
    });
  });
  await new Promise((r) => fake.listen(0, r));
  const port = 4300 + Math.floor(Math.random() * 500);
  base = `http://localhost:${port}`;
  child = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT: String(port), DEMO_MODE: '1', LLM_DISABLE_KEYLESS: '1', APP_ENC_KEY: 'd'.repeat(64), DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'uss-srv-')), SARVAM_API_KEY: 'test-key', SARVAM_BASE_URL: `http://localhost:${fake.address().port}`, ADMIN_TOKEN: 'adm-secret-token' }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base + '/healthz')).ok) return; } catch { /* waiting */ } await new Promise((r) => setTimeout(r, 100)); }
  throw new Error('server did not start');
});
test.after(() => { child.kill(); fake.close(); });

test('stateless plan and agent fall back to rule-based text without an LLM', async () => {
  const plan = await (await call('/api/plan', { method: 'POST', body: { ...setup, lang: 'mr' } })).json();
  assert.strictEqual(plan.messages[0].code, 'irrigate');
  const a = await (await call('/api/agent', { method: 'POST', body: { question: 'आज पाणी द्यावे का?', lang: 'mr', setup } })).json();
  assert.strictEqual(a.meta.fallback, true); assert.match(a.text, /पाणी द्या/);
});
test('register -> encrypted profile -> history -> export -> delete', async () => {
  assert.strictEqual((await call('/api/register', { method: 'POST', body: { store: false } })).status, 400);
  const { token } = await (await call('/api/register', { method: 'POST', body: { store: true, briefing: true, improve: false, setup, lang: 'mr' } })).json();
  const auth = { authorization: 'Bearer ' + token };
  assert.strictEqual((await call('/api/me')).status, 401);
  assert.strictEqual((await call('/api/me', { headers: { authorization: 'Bearer ' + 'x'.repeat(43) } })).status, 401);
  const me = await (await call('/api/me', { headers: auth })).json(); assert.strictEqual(me.consent.briefing, true); assert.strictEqual(me.hasSetup, true);
  await call('/api/agent', { method: 'POST', headers: auth, body: { question: 'आज पाणी द्यावे का?', lang: 'mr' } }); // uses stored plot
  const exp = await (await call('/api/me/export', { headers: auth })).json();
  assert.strictEqual(exp.history.length, 1); assert.strictEqual(exp.setup.lat, 16.705);
  assert.deepStrictEqual(await (await call('/api/me', { method: 'DELETE', headers: auth })).json(), { deleted: true });
  assert.strictEqual((await call('/api/me', { headers: auth })).status, 401);
});
test('voice turn: speech-to-text -> agent -> text-to-speech through the provider', async () => {
  const audio = Buffer.alloc(3000, 1);
  const r = await call('/api/voice/turn', { method: 'POST', raw: audio, headers: { 'content-type': 'audio/webm;codecs=opus', 'x-lang': 'mr', 'x-setup': Buffer.from(JSON.stringify(setup)).toString('base64') } });
  const j = await r.json(); assert.strictEqual(r.status, 200);
  assert.strictEqual(j.transcript, 'आज पाणी द्यावे का?'); assert.match(j.text, /पाणी/); assert.deepStrictEqual(j.audios, ['UklGRg==']);
  assert.ok(fakeSeen.some((s) => s.url === '/speech-to-text' && s.key === 'test-key' && /multipart\/form-data/.test(s.ctype)));
  assert.ok(fakeSeen.some((s) => s.url === '/text-to-speech' && /json/.test(s.ctype)));
  assert.strictEqual((await call('/api/voice/turn', { method: 'POST', raw: Buffer.alloc(10), headers: { 'x-lang': 'mr' } })).status, 400);
});
test('admin endpoints need the admin token; capabilities report the privacy setup', async () => {
  assert.strictEqual((await call('/api/admin/status')).status, 403);
  assert.strictEqual((await call('/api/admin/status', { headers: { 'x-admin-token': 'adm-secret-token' } })).status, 200);
  const c = await (await call('/api/capabilities')).json();
  assert.strictEqual(c.voice.stt, true); assert.strictEqual(c.storage.algorithm, 'AES-256-GCM'); assert.strictEqual(c.storage.keySource, 'env');
});

test('voice transcription can finish before the agent and TTS; the endpoint does not generate a reply', async () => {
  const begin = fakeSeen.length;
  const r = await call('/api/voice/transcribe', { method: 'POST', raw: Buffer.alloc(3000, 1), headers: { 'content-type': 'audio/webm', 'x-lang': 'mr' } });
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(await r.json(), { transcript: 'आज पाणी द्यावे का?' });
  assert.deepStrictEqual(fakeSeen.slice(begin).map(s => s.url), ['/speech-to-text']);
});

test('different questions give different relevant replies without an LLM', async () => {
  const ask = async (question, lang = 'en', history = []) => (await (await call('/api/agent', { method: 'POST', body: { question, lang, setup, history } })).json());
  const report = await ask("I haven't watered.");
  assert.match(report.text, /how many days/i);
  assert.doesNotMatch(report.text, /no irrigation needed|irrigate today/i);
  const follow = await ask('10 days', 'en', [{ q: "I haven't watered.", a: report.text }]);
  assert.match(follow.text, /update the plan/i);
  const cycle = await ask('Irrigation cycle for sugarcane crop.');
  assert.match(cycle.text, /no(?:t have one| fixed).*interval/i);
  assert.match(cycle.text, /germination.*tillering.*grand growth.*harvest/i);
  assert.notStrictEqual(cycle.text, report.text);
  assert.match((await ask('What is the weather forecast?')).text, /rain in the next 48 hours/i);
  assert.match((await ask('What is the price of sugar?')).text, /don't have enough information/i);
  assert.match((await ask('मी पाणी दिले नाही', 'mr')).text, /किती दिवस/);
  assert.match((await ask('गन्ने की सिंचाई का चक्र', 'hi')).text, /तय अंतराल/);
});

test('agent validates oversized questions rather than silently truncating them', async () => {
  const r = await call('/api/agent', { method: 'POST', body: { setup, lang: 'en', question: 'x'.repeat(1201) } });
  assert.strictEqual(r.status, 400);
});
