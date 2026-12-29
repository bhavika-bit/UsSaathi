'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const nodeCrypto = require('crypto');
const sources = require('./lib/sources');
const { buildPlan } = require('./lib/engine');
const { render } = require('./lib/i18n');
const llm = require('./lib/llm');
const cr = require('./lib/crypto');
const store = require('./lib/store');
const voice = require('./lib/voice');
const agent = require('./lib/agent');
const rlaif = require('./lib/rlaif');
const autonomy = require('./lib/autonomy');
const persist = require('./lib/persist');
const { detectLang } = require('./lib/lang');
const questions = require('./lib/questions');
const context = require('./lib/context');
const MAX_QUESTION = 1200;

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };
store.init();

const cache = new Map();
async function cached(key, ttl, fn) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < ttl) return hit.v;
  const v = await fn();
  cache.set(key, { t: Date.now(), v });
  if (cache.size > 500) cache.delete(cache.keys().next().value);
  return v;
}
const getWeather = (lat, lon) => cached(`wx:${Number(lat).toFixed(2)},${Number(lon).toFixed(2)}`, 30 * 60e3, () => sources.getWeather(lat, lon));
const hits = new Map();
const limited = (ip, bucket, max) => { const k = bucket + ip, now = Date.now(), a = (hits.get(k) || []).filter((t) => now - t < 3600e3); a.push(now); hits.set(k, a); return a.length > max; };
const turns = new Map(); // turnId -> context for feedback (memory only, 500 most recent)

const json = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };
const readRaw = (req, max) => new Promise((ok, no) => {
  const parts = []; let n = 0;
  req.on('data', (c) => { n += c.length; if (n > max) { no(Object.assign(new Error('Request too large'), { status: 413 })); req.destroy(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts)));
  req.on('error', no);
});
const readBody = async (req) => { const b = await readRaw(req, 30000); try { return b.length ? JSON.parse(b.toString('utf8')) : {}; } catch { throw Object.assign(new Error('Invalid JSON'), { status: 400 }); } };
const pickLang = (l) => (['mr', 'hi', 'en'].includes(l) ? l : 'mr');
const fromHeader = (h) => { try { return JSON.parse(Buffer.from(String(h || ''), 'base64').toString('utf8')); } catch { return null; } };
const cleanHistory = (h) => (Array.isArray(h) ? h.slice(-3).map((t) => ({ q: String(t.q || '').slice(0, 200), a: String(t.a || '').slice(0, 500) })) : null);

function auth(req) {
  const m = /^Bearer ([A-Za-z0-9_-]{20,80})$/.exec(req.headers.authorization || '');
  if (!m) return null;
  try { const id = cr.farmerId(m[1]), rec = store.read(id); return rec ? { id, rec } : null; } catch { return null; }
}
const needAuth = (req) => { const a = auth(req); if (!a) throw Object.assign(new Error('Not registered'), { status: 401 }); return a; };

async function planFor(setup, lang) {
  const wx = await getWeather(setup.lat, setup.lon), plan = buildPlan(setup, wx), w = plan.water;
  const facts = render(plan.actions, 'en').map((m) => m.text);
  facts.unshift(`Last irrigation was entered as ${setup.daysSinceIrrigation} days ago; this is a plot setting, not a verified observation. Soil water is modelled, not measured. This interval is the one used in this calculation; the farmer can report a correction.`, `Crop stage: ${plan.stage}, day ${plan.ageDays} of the crop cycle.`,
    `Soil water: ${w.depletion} mm used up; irrigation becomes due at ${w.raw} mm. Rain forecast: ${w.rain24} mm in 24 hours, ${w.rain48} mm in 48 hours (${w.prob48}% chance). Maximum temperature today ${Math.round(wx.daily.find((d) => d.date === wx.today).tmax)}°C.`);
  return { wx, plan, messages: render(plan.actions, lang), facts };
}
const setupFrom = (a, body, hdr) => {
  const raw = body && body.setup ? body.setup : hdr || (a && a.rec.setup);
  if (!raw) throw Object.assign(new Error('Plot setup required'), { status: 400 });
  return store.cleanSetup(raw);
};
function remember(a, q, text) {
  if (a && a.rec.consent.store) store.update(a.id, (r) => { r.history.push({ t: Date.now(), q: String(q).slice(0, 300), a: String(text).slice(0, 800) }); r.history = r.history.slice(-50); r.lastSeen = Date.now(); store.aud(r, 'chat_saved'); });
}
async function converse({ a, setup, lang: selected, question, history, verifiedLocation = false }) {
  // Use the current conversation even with opt-in storage; saved chats may be stale.
  const hist = Array.isArray(history) ? history : (a?.rec.consent.store ? a.rec.history.slice(-3).map(h => ({ q:h.q, a:h.a })) : []);
  const ctx = context.analyze(question, hist, verifiedLocation);
  const lang = detectLang(ctx.question, selected);
  const reported = ctx.reportedDays != null && ctx.reportedDays <= 14 ? ctx.reportedDays : null;
  const adjusted = reported != null ? { ...setup, daysSinceIrrigation: reported } : setup;
  let intent = questions.preRoute(ctx, lang), facts = intent?.facts || [], out;
  if (!intent) {
    // General knowledge questions must not be flooded with irrelevant daily-plan facts.
    // Only fetch weather when a question actually concerns this plot's irrigation, weather or stage.
    const needsPlot = reported != null || questions.isPlotQuestion(ctx.question);
    if (needsPlot) {
      try {
        const current = await planFor(adjusted, lang);
        intent = questions.route(ctx.question, lang, current.plan, current.messages, ctx, !!current.wx.demo);
        facts = current.facts;
      } catch {
        intent = { direct:true, intent:'weather_unavailable', text:questions.weatherUnavailable(lang) };
      }
    } else intent = questions.route(ctx.question, lang, null, [], ctx);
  }
  if (intent.direct) out = { text:intent.text, meta:{ fallback:false, intent:intent.intent, source:'rule_based' } };
  else out = await agent.respond({ question:ctx.question, lang, facts, history:hist, fallbackText:intent.text, source:a?.rec.consent.improve ? 'farmer_opt_in' : 'farmer' });
  const turnId = nodeCrypto.randomUUID();
  turns.set(turnId, { question, text:out.text, lang, facts, improve:!!a?.rec.consent.improve });
  if (turns.size > 500) turns.delete(turns.keys().next().value);
  remember(a, question, out.text);
  return { ...out, turnId, lang,
    ...(reported != null ? { plotUpdate:{ daysSinceIrrigation:reported } } : {}),
    ...(intent.requiresFarmLocation ? { requiresFarmLocation:true } : {})
  };
}

async function api(req, res, url) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(), p = url.pathname, tooMany = (b, n) => limited(ip, b, n);
  if (p === '/api/health') return json(res, 200, { sources: await sources.health(), llm: llm.status(), voice: voice.status() });
  if (p === '/api/capabilities') return json(res, 200, { voice: voice.status(), llm: llm.status(), rlaif: { enabled: process.env.RLAIF_ENABLED !== '0' && llm.real(), ...rlaif.stats(), policyVersion: rlaif.policy().version }, storage: { encrypted: true, ...cr.status(), replica: persist.status() }, autonomy: { ...autonomy.state } });

  if (p === '/api/plan' && req.method === 'POST') {
    const b = await readBody(req), a = auth(req), s = store.cleanSetup(b), out = await planFor(s, pickLang(b.lang));
    if (a && a.rec.consent.store && Date.now() - a.rec.lastSeen > 3600e3) store.update(a.id, (r) => { r.lastSeen = Date.now(); });
    return json(res, 200, { plan: out.plan, messages: out.messages, facts: out.facts, demo: !!out.wx.demo, weatherAsOf: out.wx.today });
  }
  if (p === '/api/explain' && req.method === 'POST') {
    if (tooMany('llm', 60)) return json(res, 429, { error: 'Too many requests, try again later' });
    const b = await readBody(req), { facts } = await planFor(store.cleanSetup(b.setup), pickLang(b.lang));
    return json(res, 200, (await llm.explain(facts, pickLang(b.lang), rlaif.policy().guidelines)) || { text: null, provider: null });
  }
  if (p === '/api/agent' && req.method === 'POST') {
    if (tooMany('llm', 60)) return json(res, 429, { error: 'Too many requests, try again later' });
    const b = await readBody(req), a = auth(req), question = String(b.question || '').trim();
    if (!question) return json(res, 400, { error: 'question required' });
    if (question.length > MAX_QUESTION) return json(res, 400, { error: 'Question too long. Please shorten it and try again.' });
    return json(res, 200, await converse({ a, setup: setupFrom(a, b), lang: pickLang(b.lang), question, history: cleanHistory(b.history), verifiedLocation: b.verifiedLocation === true }));
  }
  if (['/api/voice/turn', '/api/voice/transcribe'].includes(p) && req.method === 'POST') {
    if (!voice.status().stt) return json(res, 501, { error: 'voice_unavailable' });
    if (tooMany('voice', 60)) return json(res, 429, { error: 'Too many requests, try again later' });
    const audio = await readRaw(req, 1.5e6), lang = pickLang(req.headers['x-lang']), a = auth(req);
    if (audio.length < 800) return json(res, 400, { error: 'No audio received' });
    const stt = await voice.transcribe(audio, req.headers['content-type'], lang), transcript = stt.transcript;
    if (p === '/api/voice/transcribe') return json(res, 200, stt);
    if (transcript.length > MAX_QUESTION) return json(res, 400, { error: 'Question too long. Please shorten it and try again.' });
    if (!transcript) return json(res, 200, { transcript: '', text: '', audios: [] });
    const out = await converse({ a, setup: setupFrom(a, null, fromHeader(req.headers['x-setup'])), lang: stt.lang || lang, question: transcript, history: cleanHistory(fromHeader(req.headers['x-history'])) });
    let audios = []; try { audios = await voice.synthesize(out.text, out.lang); } catch { /* client falls back to browser speech */ }
    return json(res, 200, { transcript, text: out.text, lang: out.lang, audios, turnId: out.turnId, meta: out.meta, plotUpdate: out.plotUpdate, requiresFarmLocation: out.requiresFarmLocation });
  }
  if (p === '/api/voice/tts' && req.method === 'POST') {
    if (!voice.status().tts) return json(res, 501, { error: 'voice_unavailable' });
    if (tooMany('voice', 120)) return json(res, 429, { error: 'Too many requests, try again later' });
    const b = await readBody(req);
    return json(res, 200, { audios: await voice.synthesize(String(b.text || '').slice(0, 1200), pickLang(b.lang)) });
  }
  if (p === '/api/feedback' && req.method === 'POST') {
    const b = await readBody(req), t = turns.get(b.turnId);
    if (t && ['up', 'down'].includes(b.rating)) rlaif.feedback({ ...t, rating: b.rating, facts: t.improve ? t.facts : [] });
    return json(res, 200, { ok: true });
  }

  if (p === '/api/register' && req.method === 'POST') {
    if (tooMany('reg', 10)) return json(res, 429, { error: 'Too many requests, try again later' });
    const b = await readBody(req);
    if (!b.store) return json(res, 400, { error: 'Consent to store data is required' });
    const token = cr.randomToken(), id = cr.farmerId(token);
    store.create(id, { consent: { briefing: !!b.briefing, improve: !!b.improve }, setup: b.setup ? store.cleanSetup(b.setup, 3) : null, lang: pickLang(b.lang) });
    return json(res, 200, { token });
  }
  if (p === '/api/me' && req.method === 'GET') { const { rec } = needAuth(req); return json(res, 200, { consent: rec.consent, hasSetup: !!rec.setup, unread: rec.inbox.filter((i) => !i.read).length, retentionDays: { history: 90, inbox: 30 } }); }
  if (p === '/api/me/profile' && req.method === 'POST') {
    const a = needAuth(req), b = await readBody(req);
    store.update(a.id, (r) => { if (b.setup) r.setup = store.cleanSetup(b.setup, 3); if (b.lang) r.lang = pickLang(b.lang); if ('briefing' in b) r.consent.briefing = !!b.briefing; if ('improve' in b) r.consent.improve = !!b.improve; r.lastSeen = Date.now(); store.aud(r, 'profile_or_consent_updated'); });
    return json(res, 200, { ok: true });
  }
  if (p === '/api/me/inbox' && req.method === 'GET') return json(res, 200, { items: needAuth(req).rec.inbox.slice().reverse() });
  if (p === '/api/me/inbox/read' && req.method === 'POST') { const a = needAuth(req); store.update(a.id, (r) => { r.inbox.forEach((i) => { i.read = true; }); }); return json(res, 200, { ok: true }); }
  if (p === '/api/me/export' && req.method === 'GET') { const a = needAuth(req), rec = store.update(a.id, (r) => { store.aud(r, 'data_exported'); }); res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'content-disposition': 'attachment; filename="ussaathi-my-data.json"', 'cache-control': 'no-store' }); return res.end(JSON.stringify(rec, null, 2)); }
  if (p === '/api/me/audit' && req.method === 'GET') return json(res, 200, { events: (needAuth(req).rec.audit || []).slice().reverse().slice(0, 15) });
  if (p === '/api/me/ciphertext' && req.method === 'GET') { const a = needAuth(req), c = store.raw(a.id) || ''; store.update(a.id, (r) => { store.aud(r, 'ciphertext_viewed'); }); return json(res, 200, { preview: c.slice(0, 220), bytes: c.length, algorithm: 'AES-256-GCM', keyedBy: 'per-farmer key derived (HKDF) from the server master key', replica: persist.status().provider }); }
  if (p === '/api/me' && req.method === 'DELETE') { const a = needAuth(req); store.remove(a.id); await persist.del(`farmers/${a.id}.enc`).catch(() => {}); return json(res, 200, { deleted: true }); }

  if (p.startsWith('/api/admin/')) {
    const want = process.env.ADMIN_TOKEN, got = String(req.headers['x-admin-token'] || '');
    if (!want || got.length !== want.length || !nodeCrypto.timingSafeEqual(Buffer.from(got), Buffer.from(want))) return json(res, 403, { error: 'Forbidden' });
    if (p === '/api/admin/rlaif.jsonl') { res.writeHead(200, { 'content-type': 'application/x-ndjson' }); return res.end(rlaif.exportJsonl()); }
    if (p === '/api/admin/status') return json(res, 200, { stats: rlaif.stats(), policy: rlaif.policy(), autonomy: autonomy.state, farmers: store.list().length, replica: persist.status() });
  }
  if (p === '/api/climate') { const s = store.cleanSetup({ ...Object.fromEntries(url.searchParams), plantingDate: '2000-01-01' }); return json(res, 200, await cached(`cl:${s.lat.toFixed(1)},${s.lon.toFixed(1)}`, 24 * 3600e3, () => sources.getClimate(s.lat, s.lon))); }
  if (p === '/api/landsat') { const s = store.cleanSetup({ ...Object.fromEntries(url.searchParams), plantingDate: '2000-01-01' }); return json(res, 200, await cached(`ls:${s.lat.toFixed(3)},${s.lon.toFixed(3)}`, 6 * 3600e3, () => sources.getLandsat(s.lat, s.lon))); }
  return json(res, 404, { error: 'Not found' });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (url.pathname === '/healthz') { res.writeHead(200); return res.end('ok'); }
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    const rel = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    const file = path.join(PUBLIC, path.normalize(rel));
    if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end('Forbidden'); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(data);
    });
  } catch (e) { json(res, e.status || 502, { error: e.message }); }
});
(async () => {
  try { const r = await persist.restore(); if (r.enabled) console.log(`Restored ${r.restored} encrypted file(s) from Upstash.`); } catch (e) { console.warn('Could not restore from Upstash:', e.message); }
  server.listen(PORT, () => {
  const k = cr.status();
  console.log(`UsSaathi running on http://localhost:${PORT}`);
  if (k.keySource !== 'env') console.warn('WARNING: APP_ENC_KEY is not set. A key file was created next to the data, which protects against casual disk reads only. Set APP_ENC_KEY in your host settings.');
  autonomy.start(getWeather);
  });
})();
process.on('SIGTERM', async () => { await persist.flush().catch(() => {}); process.exit(0); });
