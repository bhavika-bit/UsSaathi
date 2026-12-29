'use strict';
// Sarvam AI speech-to-text and text-to-speech over REST (docs.sarvam.ai). Audio is processed in memory and never written to disk.
const KEY = () => process.env.SARVAM_API_KEY;
const BASE = () => process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai';
const CODE = { mr: 'mr-IN', hi: 'hi-IN', en: 'en-IN' };
const status = () => ({ stt: !!KEY(), tts: !!KEY(), provider: KEY() ? 'Sarvam AI' : null });

async function call(url, init) {
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(url, { ...init, signal: ctrl.signal, headers: { 'api-subscription-key': KEY(), ...(init.headers || {}) } });
    if (!r.ok) throw Object.assign(new Error(r.status === 403 ? 'Voice provider rejected the API key' : r.status === 429 ? 'Voice provider rate limit reached' : `Voice provider error ${r.status}`), { status: 502 });
    return await r.json();
  } catch (e) { if (e.name === 'AbortError') throw Object.assign(new Error('Voice provider timed out'), { status: 504 }); throw e; }
  finally { clearTimeout(timer); }
}
const ext = (ct = '') => (/mp4|m4a|aac/.test(ct) ? 'm4a' : /ogg/.test(ct) ? 'ogg' : /wav/.test(ct) ? 'wav' : 'webm');

async function transcribe(buf, contentType, lang) {
  if (!KEY()) throw Object.assign(new Error('voice_unavailable'), { status: 501 });
  const form = new FormData();
  form.append('file', new Blob([buf], { type: (contentType || 'audio/webm').split(';')[0] }), `speech.${ext(contentType)}`);
  const model = process.env.SARVAM_STT_MODEL || 'saaras:v4';
  form.append('model', model);
  form.append('mode', process.env.SARVAM_STT_MODE || (model === 'saaras:v4' ? 'codemix' : 'transcribe'));
  form.append('language_code', CODE[lang] && process.env.SARVAM_STT_AUTODETECT === '0' ? CODE[lang] : 'unknown');
  if (model === 'saaras:v4' && process.env.SARVAM_STT_KEYTERMS !== '0') {
    form.append('keyterms', JSON.stringify(['sugarcane', 'irrigation', 'sugarcane juice', 'soil moisture', 'drip irrigation', 'water shortage', 'rainfall', 'Hyderabad', 'Telangana', 'Maharashtra', 'गन्ना', 'गन्ने का रस', 'सिंचाई', 'मिट्टी की नमी', 'पानी की कमी', 'हैदराबाद', 'ऊस', 'उसाचा रस', 'ठिबक सिंचन', 'पाणी', 'जमिनीतील ओलावा', 'महाराष्ट्र']));
  }
  let j;
  try { j = await call(`${BASE()}/speech-to-text`, { method:'POST', body:form }); }
  catch(e) {
    if (!/Voice provider error (400|422)$/.test(e.message) || model !== 'saaras:v4') throw e;
    form.delete('keyterms'); form.set('mode', 'transcribe');
    j = await call(`${BASE()}/speech-to-text`, { method:'POST', body:form });
  }
  return { transcript:String(j.transcript || '').trim(), lang:Object.keys(CODE).find(k => CODE[k] === j.language_code) || lang };
}
async function synthesize(text, lang) {
  if (!KEY()) throw Object.assign(new Error('voice_unavailable'), { status: 501 });
  const j = await call(`${BASE()}/text-to-speech`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: String(text).slice(0, 1200), language_code: CODE[lang] || 'mr-IN', speaker: process.env.SARVAM_SPEAKER || 'shubh', model: process.env.SARVAM_TTS_MODEL || 'bulbul:v3' }),
  });
  return Array.isArray(j.audios) ? j.audios : [];
}
module.exports = { status, transcribe, synthesize };
