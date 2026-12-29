'use strict';
// Optional off-host replica of the encrypted data directory in Upstash Redis (free tier, REST API).
// Only ciphertext (and non-personal counters) is ever sent: the AES-GCM encryption happens before this layer.
// Local disk stays the working copy; this layer restores it after a restart and mirrors every write.
const fs = require('fs');
const path = require('path');
const PFX = 'uss:';
const base = () => process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const enabled = () => !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
const ALLOWED = /^(farmers\/[0-9a-f]{32}\.enc|rlaif\/(pairs\.log|stats\.json|policy\.json))$/;
const timers = new Map();
let lastSync = null, lastError = null, restored = 0;

async function cmd(args) {
  const r = await fetch(process.env.UPSTASH_REDIS_REST_URL, { method: 'POST', headers: { authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify(args) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error || `Upstash ${r.status}`);
  return j.result;
}
function content(rel) {
  const s = fs.readFileSync(path.join(base(), rel), 'utf8');
  return rel === 'rlaif/pairs.log' ? s.split('\n').filter(Boolean).slice(-300).join('\n') + '\n' : s; // replicate the newest 300 pairs only
}
async function push(rel) {
  timers.delete(rel);
  try { await cmd(['SET', PFX + rel, content(rel)]); lastSync = Date.now(); lastError = null; } catch (e) { lastError = String(e.message).slice(0, 120); }
}
function touch(rel) { // debounce: many writes in a few seconds become one SET
  if (!enabled()) return;
  clearTimeout(timers.get(rel)); const t = setTimeout(() => push(rel), 3000); t.unref(); timers.set(rel, t);
}
async function del(rel) {
  if (!enabled()) return;
  clearTimeout(timers.get(rel)); timers.delete(rel);
  try { await cmd(['DEL', PFX + rel]); } catch (e) { lastError = String(e.message).slice(0, 120); throw e; }
}
async function flush() { for (const [rel, t] of [...timers]) { clearTimeout(t); await push(rel); } }
async function restore() {
  if (!enabled()) return { enabled: false, restored: 0 };
  let cursor = '0'; const keys = [];
  do { const [c, ks] = await cmd(['SCAN', cursor, 'MATCH', PFX + '*', 'COUNT', 200]); cursor = String(c); keys.push(...ks); } while (cursor !== '0');
  for (const k of keys) {
    const rel = k.slice(PFX.length), f = path.join(base(), rel);
    if (!ALLOWED.test(rel) || fs.existsSync(f)) continue; // never restore unexpected paths; never overwrite a newer local file
    const v = await cmd(['GET', k]); if (typeof v !== 'string') continue;
    fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 }); fs.writeFileSync(f, v, { mode: 0o600 }); restored++;
  }
  return { enabled: true, restored };
}
const status = () => ({ enabled: enabled(), provider: enabled() ? 'Upstash Redis' : null, lastSync, lastError, restored });
module.exports = { touch, del, flush, restore, status };
