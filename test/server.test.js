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
      fakeSeen.push({ url: req.url, key: req.headers['api-subscription-key'], ctype: req.headers['content-type'], body: Buffer.concat(parts).toString() });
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
  assert.strictEqual(a.meta.source, 'rule_based'); assert.match(a.text, /पाणी द्या/);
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
  assert.deepStrictEqual(await r.json(), { transcript: 'आज पाणी द्यावे का?', lang: 'mr' });
  assert.deepStrictEqual(fakeSeen.slice(begin).map(s => s.url), ['/speech-to-text']);
  assert.match(fakeSeen[begin].body, /codemix/); assert.match(fakeSeen[begin].body, /keyterms/);
});

test('different questions give different relevant replies without an LLM', async () => {
  const ask = async (question, lang = 'en', history = []) => (await (await call('/api/agent', { method: 'POST', body: { question, lang, setup, history } })).json());
  const report = await ask("I haven't watered.");
  assert.match(report.text, /how many days/i);
  assert.doesNotMatch(report.text, /no irrigation needed|irrigate today/i);
  const follow = await ask('10 days', 'en', [{ q: "I haven't watered.", a: report.text }]);
  assert.match(follow.text, /last watered 10 days ago/i); assert.strictEqual(follow.plotUpdate.daysSinceIrrigation, 10);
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

test('spoken irrigation date and residence override stale advice only after farm confirmation', async () => {
  const question = 'I have watered my sugarcane farm 2 weeks ago. I live in Hyderabad. Should I water it today or wait for a day or wait for more time?';
  const ask = async (body) => (await (await call('/api/agent', { method:'POST', body:{ lang:'en', setup:{...setup, daysSinceIrrigation:3}, ...body } })).json());
  const conflict = await ask({question});
  assert.equal(conflict.meta.intent, 'confirm_farm_location'); assert.equal(conflict.requiresFarmLocation, true);
  assert.equal(conflict.plotUpdate.daysSinceIrrigation, 14);
  assert.match(conflict.text, /Hyderabad/); assert.match(conflict.text, /14 days/);
  assert.doesNotMatch(conflict.text, /no irrigation is needed|irrigate today|no irrigation needed/i);
  const follow = await ask({ question:'Should I water today?', history:[{q:question,a:conflict.text}] });
  assert.equal(follow.requiresFarmLocation, true);
  const confirmed = await ask({question,verifiedLocation:true});
  assert.equal(confirmed.meta.intent, 'recalculated_irrigation');
  // Same reported 14 days must agree with the deterministic plan for 14, not the old 3.
  const plan = await (await call('/api/plan', {method:'POST',body:{...setup,daysSinceIrrigation:14,lang:'en'}})).json();
  assert.ok(confirmed.text.includes(plan.messages[0].text));
  assert.match(confirmed.text,/Demo weather only/i);
});
test('general sugarcane questions are answered directly, mixed Hindi is recognized, and unclear speech is clarified', async () => {
  const ask = async (q, history=[]) => (await (await call('/api/agent', {method:'POST',body:{question:q,lang:'en',setup,history}})).json());
  const garbled = await ask('Ka ras a month baad main nilak sakit hoon.');
  assert.equal(garbled.meta.intent,'clarify_juice_timing'); assert.match(garbled.text,/रस निकाल/); assert.equal(garbled.lang,'hi');
  const juice = await ask('Sugarcane juice kaise niklata hai?');
  assert.equal(juice.lang,'hi'); assert.equal(juice.meta.intent,'juice'); assert.match(juice.text,/क्रशर/);
  const q='I live in Maharashtra and there is little water in the sugarcane farm, what should I do?';
  const scarcity = await ask(q);
  assert.equal(scarcity.meta.intent,'scarcity'); assert.match(scarcity.text,/drip irrigation/); assert.match(scarcity.text,/root-zone/);
  const follow = await ask('You can answer.',[{q,a:scarcity.text}]);
  assert.equal(follow.meta.intent,'scarcity'); assert.doesNotMatch(follow.text,/irrigate today|stage of harvest/i);
  const suitability = await ask('It is a good place for sugarcane cultivation.');
  assert.equal(suitability.meta.intent,'suitability'); assert.match(suitability.text,/well-drained soil/);
  const long = await ask('I last watered 21 days ago. Should I water today?');
  assert.equal(long.meta.intent,'interval_out_of_range'); assert.equal(long.plotUpdate,undefined);
});
