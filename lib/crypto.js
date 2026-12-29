'use strict';
// AES-256-GCM encryption at rest. Per-record keys are derived (HKDF) from one master key, and the record
// context is bound in as AAD, so a ciphertext cannot be swapped between farmers or between files.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

let MASTER = null, source = 'unset';
function init(dataDir) {
  const env = process.env.APP_ENC_KEY;
  if (env) {
    if (/^[0-9a-f]{64}$/i.test(env)) MASTER = Buffer.from(env, 'hex');
    else { const b = Buffer.from(env, 'base64'); MASTER = b.length === 32 && b.toString('base64') === env ? b : crypto.scryptSync(env, 'ussaathi-v1', 32); }
    source = 'env';
  } else {
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const kf = path.join(dataDir, '.keyfile');
    if (fs.existsSync(kf)) MASTER = Buffer.from(fs.readFileSync(kf, 'utf8').trim(), 'hex');
    else { MASTER = crypto.randomBytes(32); fs.writeFileSync(kf, MASTER.toString('hex'), { mode: 0o600 }); }
    source = 'keyfile';
  }
}
const ready = () => { if (!MASTER) init(process.env.DATA_DIR || path.join(__dirname, '..', 'data')); };
const sub = (info) => { ready(); return Buffer.from(crypto.hkdfSync('sha256', MASTER, Buffer.alloc(0), info, 32)); };

function encrypt(data, ctx) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', sub('enc:' + ctx), iv);
  c.setAAD(Buffer.from(ctx));
  const ct = Buffer.concat([c.update(String(data), 'utf8'), c.final()]);
  return 'v1.' + Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64url');
}
function decrypt(token, ctx) {
  if (!String(token).startsWith('v1.')) throw new Error('Unknown ciphertext format');
  const raw = Buffer.from(token.slice(3), 'base64url');
  const d = crypto.createDecipheriv('aes-256-gcm', sub('enc:' + ctx), raw.subarray(0, 12));
  d.setAAD(Buffer.from(ctx)); d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
}
const randomToken = () => crypto.randomBytes(32).toString('base64url');
// The server never stores the bearer token, only this keyed hash of it.
const farmerId = (token) => crypto.createHmac('sha256', sub('id')).update(String(token)).digest('hex').slice(0, 32);
const status = () => { ready(); return { keySource: source, algorithm: 'AES-256-GCM' }; };
module.exports = { init, encrypt, decrypt, randomToken, farmerId, status };
