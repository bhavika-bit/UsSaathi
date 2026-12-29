'use strict';
// Encrypted file store: one AES-GCM file per farmer. Synchronous read-modify-write keeps updates atomic in a single process.
const fs = require('fs');
const path = require('path');
const nodeCrypto = require('crypto');
const cr = require('./crypto');
const persist = require('./persist');
const seen = new Map(); // farmer id -> hash of last written content (skips no-op writes)

const base = () => process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const dir = () => path.join(base(), 'farmers');
function init() { cr.init(base()); fs.mkdirSync(dir(), { recursive: true, mode: 0o700 }); }
const file = (id) => { if (!/^[0-9a-f]{32}$/.test(id)) throw new Error('bad id'); return path.join(dir(), id + '.enc'); };

function read(id) {
  try { return JSON.parse(cr.decrypt(fs.readFileSync(file(id), 'utf8'), 'farmer:' + id)); }
  catch (e) { if (e.code === 'ENOENT') return null; throw e; }
}
function write(id, rec) {
  const json = JSON.stringify(rec), h = nodeCrypto.createHash('sha256').update(json).digest('hex'), f = file(id);
  if (seen.get(id) === h && fs.existsSync(f)) return;
  fs.mkdirSync(dir(), { recursive: true, mode: 0o700 });
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, cr.encrypt(json, 'farmer:' + id), { mode: 0o600 });
  fs.renameSync(tmp, f); seen.set(id, h); persist.touch(`farmers/${id}.enc`);
}
const raw = (id) => { try { return fs.readFileSync(file(id), 'utf8'); } catch { return null; } };
const aud = (r, e) => { r.audit = (r.audit || []).concat({ t: Date.now(), e }).slice(-40); };
function update(id, fn) { const rec = read(id); if (!rec) return null; const out = fn(rec) || rec; write(id, out); return out; }
function remove(id) { seen.delete(id); try { fs.unlinkSync(file(id)); persist.del(`farmers/${id}.enc`).catch(() => {}); return true; } catch (e) { if (e.code === 'ENOENT') return false; throw e; } }
function list() { try { return fs.readdirSync(dir()).filter((n) => n.endsWith('.enc')).map((n) => n.slice(0, -4)); } catch { return []; } }

// Validates and normalises a plot setup. Everything else a client sends is dropped.
function cleanSetup(s = {}, decimals = 4) {
  const bad = (m) => Object.assign(new Error(m), { status: 400 });
  const lat = Number(s.lat), lon = Number(s.lon), k = 10 ** decimals;
  if (!(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180)) throw bad('Latitude/longitude out of range');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.plantingDate || '')) throw bad('Planting date required');
  const num = (v, a, b, d) => { if (v === '' || v == null) return d; const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
  return {
    lat: Math.round(lat * k) / k, lon: Math.round(lon * k) / k, plantingDate: s.plantingDate,
    cycleMonths: num(s.cycleMonths, 10, 20, 12), soil: ['black', 'medium', 'light'].includes(s.soil) ? s.soil : 'medium',
    daysSinceIrrigation: num(s.daysSinceIrrigation, 0, 14, 3), canalInDays: num(s.canalInDays, 0, 5, null), reportedRainMm: num(s.reportedRainMm, 0, 200, 0),
  };
}
function create(id, { consent, setup, lang }) {
  const now = Date.now();
  write(id, { v: 1, created: now, lastSeen: now, consent: { store: true, briefing: !!consent.briefing, improve: !!consent.improve, at: now }, setup: setup ? cleanSetup(setup, 3) : null, lang: lang || 'mr', inbox: [], history: [], lastBriefingDate: null, alertsSent: {}, audit: [{ t: now, e: 'created' }] });
}
module.exports = { init, read, write, update, remove, list, create, cleanSetup, raw, aud };
