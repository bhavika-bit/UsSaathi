'use strict';
// Exercise the real front-end recording state machine without microphone hardware.
// A fake recorder emits a final chunk only on stop, matching MediaRecorder semantics.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const script = fs.readFileSync(path.join(__dirname, '..', 'public/app.js'), 'utf8').replace(/init\(\);\s*\}\)\(\);\s*$/, 'globalThis.testVoice = { talk, ask, editTranscript, caps, state, get phase() { return phase; } }; })();');
function harness() {
  const els = new Map(), requests = []; let micStops = 0, rec, release;
  function element() { return { value: '', textContent: '', hidden: true, children: [], classList: { toggle() {} }, setAttribute() {}, append(v) { this.children.push(v); }, focus() {}, remove() {} }; }
  const get = id => { if (!els.has(id)) els.set(id, element()); return els.get(id); };
  const stream = { getTracks: () => [{ stop() { micStops++; } }] };
  class Recorder {
    static isTypeSupported() { return true; }
    constructor() { rec = this; this.state = 'inactive'; this.mimeType = 'audio/webm'; }
    start() { this.state = 'recording'; this.ondataavailable({ data: new Blob([Buffer.alloc(1000)]) }); }
    stop() { this.state = 'inactive'; this.ondataavailable({ data: new Blob([Buffer.alloc(700)]) }); this.onstop(); }
  }
  const window = { MediaRecorder: Recorder };
  const ctx = { document: { querySelector: get, createElement: element, createTextNode: x => ({ nodeType: 3, textContent: x }) }, localStorage: { getItem: () => null }, window, navigator: { mediaDevices: { getUserMedia: async () => stream } }, MediaRecorder: Recorder, Blob, AbortController, performance, setTimeout, clearTimeout, setInterval, clearInterval, fetch: async (url, opts) => {
    requests.push({ url, opts });
    if (url === '/api/voice/transcribe') return { ok: true, json: async () => ({ transcript: 'Irrigation cycle for sugarcane crop.' }) };
    if (url === '/api/agent') return await new Promise(r => { release = () => r({ ok: true, json: async () => ({ text: 'A cycle depends on the stage.', lang: 'en' }) }); });
    throw Error('unexpected ' + url);
  } };
  vm.runInNewContext(script, ctx);
  const control = ctx.testVoice;
  control.state.lang = 'en'; control.caps.voice.stt = true;
  return { control, requests, get, get micStops() { return micStops; }, get rec() { return rec; }, get release() { return release; } };
}
const until = async f => { for (let i = 0; i < 50; i++) { if (f()) return; await new Promise(r => setTimeout(r, 5)); } throw Error('condition never met'); };
test('manual recording collects final chunk, shows transcript before answer, and never restarts', async () => {
  const h = harness(); const run = h.control.talk();
  await until(() => h.control.phase === 'recording');
  assert.match(h.get('#talk').textContent, /Stop recording & send/);
  assert.equal(h.rec.state, 'recording');
  assert.equal(h.requests.length, 0);
  // Pause longer than the old 1.3-second silence threshold; nothing is submitted.
  await new Promise(r => setTimeout(r, 1500));
  assert.equal(h.control.phase, 'recording'); assert.equal(h.requests.length, 0);
  await h.control.talk(); // tap again deliberately submits instead of cancelling
  await until(() => h.control.phase === 'thinking');
  assert.equal(h.micStops, 1); assert.equal(h.rec.state, 'inactive');
  assert.equal(h.requests[0].url, '/api/voice/transcribe');
  assert.equal(h.requests[0].opts.body.size, 1700);
  assert.equal(h.requests[1].url, '/api/agent');
  assert.equal(JSON.parse(h.requests[1].opts.body).question, 'Irrigation cycle for sugarcane crop.');
  assert.match(h.get('#chat').children[0].children[0].textContent, /Irrigation cycle/);
  h.release(); await run;
  assert.equal(h.control.phase, 'idle'); assert.equal(h.requests.length, 2);
  h.control.editTranscript(); assert.equal(h.get('#q').value, 'Irrigation cycle for sugarcane crop.');
});
test('cancel while waiting prevents delayed response appearing in chat', async () => {
  const h = harness(), run = h.control.talk(); await until(() => h.control.phase === 'recording');
  await h.control.talk(); await until(() => h.control.phase === 'thinking');
  await h.control.talk(); assert.equal(h.control.phase, 'idle'); assert.equal(h.requests[1].opts.signal.aborted, true);
  h.release(); await run; assert.equal(h.get('#chat').children.length, 1);
});
test('optional transcript review waits for corrected text instead of sending the wrong question', async () => {
  const h = harness(); h.get('#reviewVoice').checked = true;
  const run = h.control.talk(); await until(() => h.control.phase === 'recording');
  await h.control.talk(); await run;
  assert.equal(h.control.phase,'idle');
  assert.equal(h.requests.length,1); // only STT, no agent request
  assert.equal(h.get('#q').value,'Irrigation cycle for sugarcane crop.');
  h.get('#q').value = 'How is sugarcane juice extracted?';
  const ask = h.control.ask(); await until(() => h.control.phase === 'thinking');
  assert.equal(JSON.parse(h.requests[1].opts.body).question, 'How is sugarcane juice extracted?');
  h.release(); await ask;
});
