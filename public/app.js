(() => {
'use strict';
const $ = (s) => document.querySelector(s);
const h = (t, a = {}, ...c) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) k === 'class' ? (e.className = v) : e.setAttribute(k, v); for (const x of c.flat()) e.append(x && x.nodeType ? x : document.createTextNode(x ?? '')); return e; };
const LS = 'ussaathi.v1';
const LOCALE = { mr: 'mr-IN', hi: 'hi-IN', en: 'en-IN' };

const MR = { proof: 'पुरावा पहा: सर्व्हरवर काय साठवले आहे', showCipher: 'एन्क्रिप्ट केलेली प्रत दाखवा', showAudit: 'प्रवेश नोंद दाखवा', priv: 'माझा डेटा', privNote: 'तुम्ही खाली संमती दिल्याशिवाय सर्व्हरवर काहीही साठवले जात नाही. साठवलेला डेटा एन्क्रिप्ट केलेला असतो आणि तुम्ही तो केव्हाही मिळवू किंवा पुसू शकता.', cStore: 'माझे शेत आणि संभाषण लक्षात ठेवा (एन्क्रिप्टेड)', cBrief: 'माझ्यासाठी रोजचा सल्ला तयार ठेवा', cImprove: 'माझ्या प्रश्नांतून (ओळख काढून) उसाथीला शिकू द्या', saveC: 'माझी निवड जतन करा', exportMe: 'माझा डेटा मिळवा', deleteMe: 'माझा डेटा पुसा', inbox: 'उसाथीचे संदेश', markRead: 'वाचले', talkh: 'उसाथीशी बोला', talk: 'दाबा आणि बोला', tag: 'आजचा हवामान-आधारित सल्ला', plot: 'माझे शेत', lat: 'अक्षांश', lon: 'रेखांश', geo: 'माझे स्थान वापरा', planted: 'लागवड / खोडवा तारीख', cycle: 'पिकाचा कालावधी (महिने)', soil: 'जमीन', soil_b: 'काळी (भारी)', soil_m: 'मध्यम', soil_l: 'हलकी / मुरमाड', since: 'शेवटच्या पाण्याला किती दिवस', canalLbl: 'कालव्याची पाळी (दिवसांत)', get: 'आजचा सल्ला मिळवा', t_today: 'आज', t_sat: 'उपग्रह', t_clim: 'हवामान', empty: 'शेताची माहिती भरा आणि "आजचा सल्ला मिळवा" दाबा.', explained: 'सोप्या शब्दांत', listen: 'ऐका', soilh: 'जमिनीतील पाणी', next7: 'पुढील ७ दिवस', rainrep: 'माझ्या शेतात पाऊस पडला', rainGo: 'सल्ला अद्ययावत करा', askh: 'उसाथीला विचारा', ask: 'विचारा', how: 'हे कसे काढले जाते', l_lst: 'जमिनीचे तापमान', l_ndvi: 'पिकाची हिरवाई (NDVI)', l_rgb: 'खरा रंग', l_none: 'फक्त नकाशा', lstSeries: 'तुमच्या शेतातील जमिनीचे तापमान (°से)', ndviSeries: 'तुमच्या शेतातील पिकाची हिरवाई (NDVI)', satNote: 'जमिनीचे तापमान म्हणजे उपग्रह जाताना (सुमारे सकाळी १०:३०) जमिनीच्या पृष्ठभागाचे तापमान; हवेचे नाही. ते एकाच ३० मी पिक्सेलवरून येते आणि ढग/सावलीमुळे चुकू शकते. शेत बदलण्यासाठी नकाशावर टॅप करा.', cRain: 'महिन्याचा पाऊस (मिमी): गेले वर्ष विरुद्ध सरासरी', cTemp: 'दैनिक कमाल तापमानाची मासिक सरासरी (°से): गेले वर्ष विरुद्ध सरासरी', disc: 'उसाथी केवळ निर्णयासाठी मदत करते, हमी देत नाही. हवामान मॉडेलच्या ग्रिडवरून येते, तुमच्या शेतातील सेन्सरवरून नाही. खताचे प्रमाण, पाणी बंद करण्याची तारीख किंवा पिकाच्या समस्येसाठी कृषी विज्ञान केंद्र, कारखान्याचे अधिकारी किंवा किसान कॉल सेंटर (1800-180-1551) यांचा सल्ला घ्या.', check: 'सिस्टम तपासणी' };
const STAGE = {
  mr: { notplanted: 'लागवड व्हायची आहे', germination: 'उगवण', tillering: 'फुटवे', grand: 'जोमदार वाढ', maturity: 'पक्वता', drydown: 'पाणी-बंद (ड्राय-डाउन)', harvest: 'तोडणी' },
  hi: { notplanted: 'रोपाई बाकी', germination: 'अंकुरण', tillering: 'कल्ले फूटना', grand: 'तेज़ वृद्धि', maturity: 'परिपक्वता', drydown: 'सुखाने की अवस्था', harvest: 'कटाई' },
  en: { notplanted: 'Not planted yet', germination: 'Germination', tillering: 'Tillering', grand: 'Grand growth', maturity: 'Maturity', drydown: 'Pre-harvest dry-down', harvest: 'Harvest' },
};
const DAYWORD = { mr: 'दिवस', hi: 'दिन', en: 'Day' };
const ICON = { irrigate: '💧', irrigate_light: '💧', hold_rain: '🌧️', not_due: '✅', drydown: '🌾', drydown_stress: '⚠️', harvest: '🌾', notplanted: '🌱', heat: '🔥', heavy: '⛈️', waterlog: '🌊', fert_ok: '🧪', fert_wait: '🧪', fert_dry: '🧪', canal_use: '🚰', canal_skip: '🚰' };

const iso = (d) => d.toISOString().slice(0, 10);
const state = { hist: [], lastQ: '', turnId: null, sr: null, lang: 'mr', plan: null, rainMm: 0, map: null, marker: null, layer: null, landsat: null, tile: 'lst', loaded: {} };
const saved = JSON.parse(localStorage.getItem(LS) || 'null');
const def = { lat: 16.705, lon: 74.2433, planted: iso(new Date(Date.now() - 150 * 864e5)), cycle: '12', soil: 'black', since: 3, canal: '', lang: 'mr' };
const setup = { ...def, ...(saved || {}) };

function applyLang() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => { if (!el.dataset.en) el.dataset.en = el.textContent; el.textContent = (state.lang === 'mr' && MR[el.dataset.i18n]) || el.dataset.en; });
}
const note = (msg) => { const b = $('#banner'); b.textContent = msg; b.hidden = !msg; };
const readForm = () => ({ lat: +$('#lat').value, lon: +$('#lon').value, plantingDate: $('#planted').value, cycleMonths: +$('#cycle').value, soil: $('#soil').value, daysSinceIrrigation: $('#since').value, canalInDays: $('#canal').value });
function persist() { localStorage.setItem(LS, JSON.stringify({ lat: +$('#lat').value, lon: +$('#lon').value, planted: $('#planted').value, cycle: $('#cycle').value, soil: $('#soil').value, since: $('#since').value, canal: $('#canal').value, lang: state.lang })); }
async function api(path, opts = {}) { const r = await fetch(path, { ...opts, headers: { ...(localStorage.getItem(LS + '.token') ? { authorization: 'Bearer ' + localStorage.getItem(LS + '.token') } : {}), ...(opts.headers || {}) } }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `Error ${r.status}`); return j; }
const post = (p, body) => api(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

/* ---------- Today ---------- */
async function getPlan() {
  persist(); state.loaded = {};
  $('#go').disabled = true;
  try {
    const j = await post('/api/plan', { ...readForm(), lang: state.lang, reportedRainMm: state.rainMm });
    state.plan = j; localStorage.setItem(LS + '.plan', JSON.stringify({ t: Date.now(), plan: j }));
    renderPlan(j); explain(j); syncProfile();
  } catch (e) {
    const c = JSON.parse(localStorage.getItem(LS + '.plan') || 'null');
    if (c) { renderPlan(c.plan, c.t); state.plan = c.plan; } else $('#hero').replaceChildren(h('p', { class: 'big' }, e.message));
  } finally { $('#go').disabled = false; }
}
function renderPlan(j, cachedAt) {
  const p = j.plan, [main, ...rest] = j.messages;
  note(cachedAt ? `Offline or data unavailable: showing the plan saved on ${new Date(cachedAt).toLocaleString(LOCALE[state.lang])}.` : j.demo ? 'DEMO DATA: this is not real weather.' : '');
  $('#hero').className = `hero sev-${main.severity}`;
  $('#hero').replaceChildren(h('div', { class: 'ico' }, ICON[main.code] || '🌱'), h('div', {}, h('div', { class: 'stage' }, `${STAGE[state.lang][p.stage]}, ${DAYWORD[state.lang]} ${p.ageDays} (${p.cyclePct}%)`), h('p', { class: 'big' }, main.text)));
  $('#alerts').replaceChildren(...rest.map((m) => h('div', { class: `alert sev-${m.severity}` }, h('span', {}, ICON[m.code] || 'ℹ️'), h('p', {}, m.text))));
  const w = p.water;
  $('#mFill').style.width = `${100 - Math.min(100, (w.depletion / w.taw) * 100)}%`;
  $('#mRaw').style.left = `${(w.raw / w.taw) * 100}%`;
  $('#mText').textContent = `${w.depletion} mm / ${w.raw} mm  (${w.taw} mm)   ET ${w.etcToday} mm/day, rain 48 h ${w.rain48} mm`;
  $('#strip').replaceChildren(...p.forecast.map((d) => h('div', { class: 'day' }, h('strong', {}, new Date(d.date + 'T12:00:00').toLocaleDateString(LOCALE[state.lang], { weekday: 'short' })), `${Math.round(d.tmax)}° / ${Math.round(d.tmin)}°`, h('div', { class: 'r' }, `${Math.round(d.rain * 10) / 10} mm`), d.prob != null ? h('div', { class: 'small muted' }, `${d.prob}%`) : '')));
  $('#assume').replaceChildren(...p.assumptions.map((a) => h('li', {}, a)));
}
async function explain(j) {
  $('#explainBox').hidden = true;
  try {
    const r = await post('/api/explain', { setup: currentSetup(), lang: state.lang });
    if (r.text) { $('#explainText').textContent = r.text; $('#explainSrc').textContent = `AI explanation: ${r.provider}. The decision itself comes from the rule-based engine.`; $('#explainBox').hidden = false; }
  } catch { /* explanation is optional */ }
}
function planText() { return (!$('#explainBox').hidden ? $('#explainText').textContent + ' ' : '') + (state.plan ? state.plan.messages.map((m) => m.text).join(' ') : ''); }

/* ---------- Voice + agent: one explicit recording per turn ---------- */
const caps = { voice: { stt: false, tts: false } };
const token = () => localStorage.getItem(LS + '.token');
const authH = () => (token() ? { authorization: 'Bearer ' + token() } : {});
const currentSetup = () => ({ ...readForm(), reportedRainMm: state.rainMm });
const MAX_RECORD_MS = 28000; // Sarvam REST accepts up to 30 seconds; reserve stop/encoding margin.
const MAX_QUESTION = 1200;
const VC = {
  en: { idle: 'Tap to speak', opening: 'Opening microphone…', recording: 'Stop recording & send', transcribing: 'Transcribing…', thinking: 'Waiting for answer…', speaking: 'Stop reply', cancel: 'Cancel', instruction: 'Tap to record; tap again when you finish. Recording limit: 28 seconds.', recordStatus: 'Recording — speak your full question', empty: 'No speech was recognised. Please try again or type your question.', denied: 'Microphone permission was denied. You can type instead.', unavailable: 'Voice input is unavailable on this browser. Please type your question.', edit: 'Correct the identified question', corrected: 'Edit the recognised question, then tap Ask.' },
  mr: { idle: 'दाबा आणि बोला', opening: 'मायक्रोफोन सुरू होत आहे…', recording: 'रेकॉर्डिंग थांबवा आणि पाठवा', transcribing: 'बोलणे मजकुरात बदलत आहे…', thinking: 'उत्तराची प्रतीक्षा…', speaking: 'उत्तर थांबवा', cancel: 'रद्द करा', instruction: 'बोलण्यासाठी दाबा आणि संपल्यावर पुन्हा दाबा. मर्यादा: २८ सेकंद.', recordStatus: 'रेकॉर्डिंग — संपूर्ण प्रश्न बोला', empty: 'बोलणे ओळखता आले नाही. पुन्हा प्रयत्न करा किंवा प्रश्न लिहा.', denied: 'मायक्रोफोनची परवानगी नाही. प्रश्न लिहू शकता.', unavailable: 'या ब्राउझरमध्ये आवाजाची सुविधा नाही. प्रश्न लिहा.', edit: 'ओळखलेला प्रश्न दुरुस्त करा', corrected: 'प्रश्न दुरुस्त करून विचारा दाबा.' },
  hi: { idle: 'दबाएँ और बोलें', opening: 'माइक्रोफ़ोन चालू हो रहा है…', recording: 'रिकॉर्डिंग रोकें और भेजें', transcribing: 'आवाज़ को लिख रहे हैं…', thinking: 'उत्तर का इंतज़ार…', speaking: 'उत्तर रोकें', cancel: 'रद्द करें', instruction: 'बोलने के लिए दबाएँ और खत्म होने पर फिर दबाएँ। सीमा: 28 सेकंड।', recordStatus: 'रिकॉर्डिंग — पूरा सवाल बोलें', empty: 'आवाज़ समझ नहीं आई। फिर कोशिश करें या सवाल लिखें।', denied: 'माइक्रोफ़ोन की अनुमति नहीं मिली। सवाल लिख सकते हैं।', unavailable: 'इस ब्राउज़र में आवाज़ की सुविधा नहीं है। सवाल लिखें।', edit: 'पहचाना गया सवाल सुधारें', corrected: 'सवाल सुधारकर पूछें दबाएँ।' }
};
const vc = () => VC[state.lang] || VC.en;
const voiceMessage = msg => { $('#voiceError').textContent = msg; $('#voiceError').hidden = !msg; };
let phase = 'idle', activeTurn = null, lastTranscript = '', correcting = false, pendingPlot = null, pendingLocationQuestion = '';
let audioEl = null, playbackStop = null, playbackId = 0;

function updateVoiceUI() {
  const copy = vc(), b = $('#talk'), busy = phase !== 'idle';
  b.textContent = phase === 'opening' || phase === 'transcribing' || phase === 'thinking' ? copy.cancel : copy[phase];
  b.classList.toggle('recording', phase === 'recording');
  b.setAttribute('aria-pressed', String(phase === 'recording'));
  $('#askGo').disabled = busy;
  $('#q').disabled = busy;
  $('#editTranscript').hidden = !lastTranscript;
  $('#editTranscript').disabled = busy && !(activeTurn?.voiceTranscript && ['thinking', 'speaking'].includes(phase));
  $('#editTranscript').textContent = copy.edit;
  $('#applyWatering').hidden = !pendingPlot;
  $('#applyWatering').disabled = busy;
  if (pendingPlot) $('#applyWatering').textContent = ({ en:'Use reported watering interval', hi:'बताया सिंचाई अंतर अपनाएँ', mr:'सांगितलेले दिवस वापरा' }[state.lang]) + ' (' + pendingPlot.daysSinceIrrigation + ')';
  $('#confirmFarm').hidden = !pendingLocationQuestion;
  $('#confirmFarm').disabled = busy;
  $('#setFarm').hidden = !pendingLocationQuestion;
  $('#setFarm').disabled = busy;
  $('#reviewVoiceLabel').textContent = ({ en:'Review and correct my recognised question before sending', hi:'भेजने से पहले पहचाना सवाल जाँचें और सुधारें', mr:'पाठवण्याआधी ओळखलेला प्रश्न तपासा आणि दुरुस्त करा' }[state.lang]);
  $('#setFarm').textContent = ({ en:'Set farm location', hi:'खेत का स्थान सेट करें', mr:'शेताचे ठिकाण निवडा' }[state.lang]);
  $('#confirmFarm').textContent = ({ en:'Confirm farm location and recheck', hi:'खेत का स्थान सुनिश्चित करके फिर जाँचें', mr:'शेताचे ठिकाण निश्चित करून पुन्हा तपासा' }[state.lang]);
  $('#voiceHint').textContent = copy.instruction;
  if (phase !== 'recording') $('#talkState').textContent = phase === 'idle' ? '' : phase === 'speaking' ? ({ en: 'Speaking…', mr: 'बोलत आहे…', hi: 'बोल रहा हूँ…' }[state.lang]) : copy[phase];
}
function setPhase(k) { phase = k; updateVoiceUI(); }

function stopPlayback() {
  playbackId++;
  if (playbackStop) { const stop = playbackStop; playbackStop = null; stop(); }
  if (audioEl) { audioEl.pause(); audioEl = null; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
function playAudios(list, id = playbackId) {
  return new Promise((resolve) => {
    let i = 0, finished = false;
    const done = () => { if (finished) return; finished = true; if (playbackStop === cancel) playbackStop = null; resolve(); };
    const cancel = () => { if (audioEl) { audioEl.onended = audioEl.onerror = null; audioEl.pause(); audioEl = null; } done(); };
    playbackStop = cancel;
    const next = () => {
      if (finished || id !== playbackId || i >= list.length) return done();
      const a = audioEl = new Audio('data:audio/wav;base64,' + list[i++]);
      let advanced = false;
      const advance = () => { if (advanced || finished) return; advanced = true; a.onended = a.onerror = null; if (audioEl === a) audioEl = null; next(); };
      a.onended = advance; a.onerror = advance; a.play().catch(advance);
    };
    next();
  });
}
function speakAsync(text, lang = state.lang, id = playbackId) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window) || id !== playbackId) return resolve();
    const u = new SpeechSynthesisUtterance(text), want = LOCALE[lang] || LOCALE.en, vs = speechSynthesis.getVoices();
    let v = vs.find((x) => x.lang.replace('_', '-').toLowerCase() === want.toLowerCase()) || vs.find((x) => x.lang.toLowerCase().startsWith(want.slice(0, 2)));
    if (!v && lang === 'mr') v = vs.find((x) => x.lang.toLowerCase().startsWith('hi'));
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = want;
    let finished = false, timer;
    const done = () => { if (finished) return; finished = true; clearTimeout(timer); if (playbackStop === cancel) playbackStop = null; resolve(); };
    const cancel = () => { speechSynthesis.cancel(); done(); };
    playbackStop = cancel; u.onend = done; u.onerror = done; timer = setTimeout(cancel, 90000);
    speechSynthesis.speak(u);
  });
}
async function say(text, lang = state.lang, turn = null) {
  if (!text || (!turn && activeTurn)) return;
  stopPlayback(); const id = playbackId;
  if (caps.voice.tts) {
    try {
      const j = await api('/api/voice/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, lang }), signal: turn?.ctrl.signal });
      if (id !== playbackId || (turn && !isCurrent(turn))) return;
      if (j.audios && j.audios.length) return playAudios(j.audios, id);
    } catch { /* fall back to browser speech if still current */ }
  }
  if (id === playbackId && (!turn || isCurrent(turn))) return speakAsync(text, lang, id);
}
function addChat(role, text) { const c = $('#chat'); c.append(h('div', { class: `msg ${role}` }, text)); while (c.children.length > 12) c.firstChild.remove(); c.scrollTop = c.scrollHeight; }
function showReply(j, q) {
  pendingPlot = j.plotUpdate || null;
  pendingLocationQuestion = j.requiresFarmLocation ? q : '';
  addChat('bot', j.text); state.hist = [...state.hist, { q, a: j.text }].slice(-3); state.turnId = j.turnId; $('#fb').hidden = !j.turnId; }

const isCurrent = (turn) => activeTurn === turn && !turn.ctrl.signal.aborted;
function newTurn() {
  stopPlayback(); voiceMessage('');
  $('#fb').hidden = true;
  return activeTurn = { ctrl: new AbortController(), lang: state.lang, setup: currentSetup(), history: state.hist.slice(), stopCapture: null, cancelCapture: null };
}
function finishTurn(turn) {
  if (activeTurn !== turn) return;
  activeTurn = null; setPhase('idle');
}
function cancelTurn() {
  const turn = activeTurn;
  if (!turn) return;
  turn.ctrl.abort(); turn.cancelCapture?.(); stopPlayback(); finishTurn(turn);
}
// A manual recorder collects every chunk, even through long pauses. Stop releases the
// microphone and resolves only after the final dataavailable event has arrived.
async function recordUtterance(turn) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error(vc().unavailable);
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  if (!isCurrent(turn)) { stream.getTracks().forEach(t => t.stop()); return null; }
  const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'].find(m => MediaRecorder.isTypeSupported(m)) || '';
  let rec;
  try { rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 32000 }); }
  catch (e) { stream.getTracks().forEach(t => t.stop()); throw e; }
  return new Promise((resolve, reject) => {
    const chunks = []; let timer, tick, finished = false, stopping = false, cancelled = false;
    const cleanup = () => { clearInterval(tick); clearTimeout(timer); stream.getTracks().forEach(t => t.stop()); turn.stopCapture = turn.cancelCapture = null; };
    const finish = (error) => {
      if (finished) return; finished = true; cleanup();
      if (error) return reject(error);
      resolve(cancelled ? null : new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' }));
    };
    const stop = () => {
      if (stopping || finished) return; stopping = true; clearTimeout(timer); clearInterval(tick);
      if (isCurrent(turn)) setPhase('transcribing');
      try { if (rec.state !== 'inactive') rec.stop(); else finish(); } catch (e) { finish(e); }
    };
    turn.stopCapture = stop;
    turn.cancelCapture = () => { cancelled = true; stop(); finish(); };
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => finish();
    rec.onerror = e => finish(e.error || new Error('Recording failed'));
    try {
      rec.start(250); setPhase('recording');
      const start = performance.now();
      const display = () => { $('#talkState').textContent = `${vc().recordStatus} · ${Math.max(0, Math.ceil((MAX_RECORD_MS - (performance.now() - start)) / 1000))}s`; };
      display(); tick = setInterval(display, 250); timer = setTimeout(stop, MAX_RECORD_MS);
    } catch (e) { finish(e); }
  });
}
function browserListen(turn) {
  return new Promise((resolve, reject) => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return reject(new Error(vc().unavailable));
    const r = new SR(); let results = [], final = false, timer, tick;
    r.lang = LOCALE[turn.lang]; r.continuous = true; r.interimResults = true;
    const done = (error, cancelled = false) => {
      if (final) return; final = true; clearTimeout(timer); clearInterval(tick); turn.stopCapture = turn.cancelCapture = null;
      if (error) reject(error); else resolve(cancelled ? '' : results.filter(Boolean).join(' ').trim());
    };
    r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) results[i] = e.results[i][0].transcript; };
    r.onerror = e => { if (e.error === 'no-speech') done(); else if (e.error === 'not-allowed') done(new Error(vc().denied)); else if (e.error !== 'aborted') done(new Error(e.error)); };
    r.onend = () => done();
    turn.stopCapture = () => { setPhase('transcribing'); clearTimeout(timer); clearInterval(tick); try { r.stop(); } catch { done(); } };
    turn.cancelCapture = () => { try { r.abort(); } catch {} done(null, true); };
    try {
      r.start(); setPhase('recording'); const start = performance.now();
      const display = () => { $('#talkState').textContent = `${vc().recordStatus} · ${Math.max(0, Math.ceil((MAX_RECORD_MS - (performance.now() - start)) / 1000))}s`; };
      display(); tick = setInterval(display, 250); timer = setTimeout(turn.stopCapture, MAX_RECORD_MS);
    } catch (e) { done(e); }
  });
}
async function answer(turn, q, speak, verifiedLocation = false) {
  if (!isCurrent(turn)) return;
  if (q.length > MAX_QUESTION) { $('#q').value = q; throw new Error('Question too long. Please shorten it and tap Ask.'); }
  state.lastQ = q; addChat('you', q); setPhase('thinking');
  const j = await api('/api/agent', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: turn.ctrl.signal, body: JSON.stringify({ question: q, lang: turn.lang, setup: turn.setup, history: turn.history, verifiedLocation }) });
  if (!isCurrent(turn)) return;
  showReply(j, q);
  if (speak) { setPhase('speaking'); await say(j.text, j.lang, turn); }
}
async function talk() {
  if (phase === 'recording') { activeTurn?.stopCapture?.(); return; }
  if (activeTurn) { cancelTurn(); return; }
  const turn = newTurn(); setPhase('opening');
  try {
    // Wait for capability discovery instead of racing to browser recognition on first load.
    let capTimer; await Promise.race([capabilitiesReady, new Promise(r => { capTimer = setTimeout(r, 8000); })]); clearTimeout(capTimer);
    if (!isCurrent(turn)) return;
    let q;
    if (caps.voice.stt && navigator.mediaDevices?.getUserMedia && window.MediaRecorder) {
      const blob = await recordUtterance(turn);
      if (!isCurrent(turn)) return;
      if (!blob || blob.size < 800) throw new Error(vc().empty);
      setPhase('transcribing');
      const j = await api('/api/voice/transcribe', { method: 'POST', headers: { 'content-type': blob.type || 'audio/webm', 'x-lang': turn.lang }, signal: turn.ctrl.signal, body: blob });
      q = j.transcript; if (j.lang) turn.lang = j.lang;
    } else q = await browserListen(turn);
    if (!isCurrent(turn)) return;
    if (!q || !q.trim()) throw new Error(vc().empty);
    lastTranscript = q.trim(); turn.voiceTranscript = true;
    if ($('#reviewVoice').checked) {
      $('#q').value = lastTranscript; correcting = true; voiceMessage(vc().corrected); $('#q').focus();
      return;
    }
    await answer(turn, lastTranscript, true);
  } catch (e) { if (isCurrent(turn)) voiceMessage(e.name === 'NotAllowedError' ? vc().denied : e.message); }
  finally { finishTurn(turn); }
}
function editTranscript() {
  if (!lastTranscript) return;
  if (activeTurn) { if (!activeTurn.voiceTranscript || !['thinking', 'speaking'].includes(phase)) return; cancelTurn(); }
  if (state.hist.at(-1)?.q === lastTranscript) state.hist.pop();
  $('#q').value = lastTranscript; correcting = true; $('#q').focus(); voiceMessage(vc().corrected);
}
async function ask() {
  if (activeTurn) return;
  const q = $('#q').value.trim(); if (!q) return;
  const speak = correcting; correcting = false;
  const turn = newTurn(); $('#q').value = '';
  try { await answer(turn, q, speak); }
  catch (e) { if (isCurrent(turn)) { $('#q').value = q; voiceMessage(e.message); } }
  finally { finishTurn(turn); }
}
function applyWatering() {
  if (activeTurn || !pendingPlot) return;
  $('#since').value = pendingPlot.daysSinceIrrigation;
  pendingPlot = null; updateVoiceUI();
  // A location conflict must be resolved before refreshing any farm-specific plan.
  if (pendingLocationQuestion) { voiceMessage('Watering interval updated. Confirm the farm location before requesting a new plan.'); return; }
  getPlan();
}
function setFarmLocation() {
  if (activeTurn) return;
  $('#setup').scrollIntoView({ behavior:'smooth', block:'start' });
  $('#lat').focus();
  voiceMessage('Set the actual farm location (use device location only when at the farm), then confirm it below the reply.');
}
async function confirmFarm() {
  if (activeTurn || !pendingLocationQuestion) return;
  const q = pendingLocationQuestion;
  const loc = currentSetup();
  if (!Number.isFinite(loc.lat) || !Number.isFinite(loc.lon) || !$('#lat').value || !$('#lon').value) return voiceMessage('Enter the farm coordinates first.');
  if (!window.confirm(`Confirm these coordinates are the actual farm, not your home: ${loc.lat}, ${loc.lon}?`)) return;
  const turn = newTurn();
  try { await answer(turn, q, true, true); }
  catch(e) { if (isCurrent(turn)) voiceMessage(e.message); }
  finally { finishTurn(turn); }
}
let capabilitiesReady = Promise.resolve();

/* ---------- Privacy, inbox, feedback ---------- */
async function syncProfile() { if (token() && $('#cStore').checked) post('/api/me/profile', { setup: currentSetup(), lang: state.lang }).catch(() => {}); }
async function loadMe() {
  if (!token()) { $('#cStore').checked = false; $('#privStatus').textContent = 'Nothing is stored on the server.'; $('#inbox').hidden = true; return; }
  try {
    const me = await api('/api/me'); $('#cStore').checked = true; $('#cBrief').checked = me.consent.briefing; $('#cImprove').checked = me.consent.improve;
    $('#privStatus').textContent = `Saved encrypted. Chats are kept ${me.retentionDays.history} days and messages ${me.retentionDays.inbox} days.`; loadInbox();
  } catch (e) { if (/Not registered/.test(e.message)) { localStorage.removeItem(LS + '.token'); loadMe(); } }
}
async function deleteServerData() {
  if (!token() || !confirm('Delete everything saved about you on the server? This cannot be undone.')) return false;
  await api('/api/me', { method: 'DELETE' }); localStorage.removeItem(LS + '.token'); return true;
}
async function saveConsent() {
  const on = $('#cStore').checked, briefing = $('#cBrief').checked, improve = $('#cImprove').checked;
  try {
    if (on && !token()) { const j = await post('/api/register', { store: true, briefing, improve, setup: currentSetup(), lang: state.lang }); localStorage.setItem(LS + '.token', j.token); }
    else if (on) await post('/api/me/profile', { briefing, improve, setup: currentSetup(), lang: state.lang });
    else if (token()) await deleteServerData();
    else { $('#cBrief').checked = false; $('#cImprove').checked = false; }
    loadMe();
  } catch (e) { $('#privStatus').textContent = e.message; }
}
async function exportMe() {
  if (!token()) return ($('#privStatus').textContent = 'Nothing is stored on the server.');
  const r = await fetch('/api/me/export', { headers: authH() }); if (!r.ok) return;
  const a = h('a', { href: URL.createObjectURL(await r.blob()), download: 'ussaathi-my-data.json' }); document.body.append(a); a.click(); a.remove();
}
const AUDIT = { created: 'Your record was created', profile_or_consent_updated: 'Plot or privacy choices updated', chat_saved: 'A chat turn was saved', briefing_created: 'A daily briefing was prepared', alert_created: 'A weather alert was prepared', data_exported: 'You exported your data', ciphertext_viewed: 'You viewed the encrypted copy' };
async function showCipher() {
  const out = $('#cipherOut');
  if (!token()) { out.hidden = false; out.textContent = 'Nothing is stored on the server for you. Turn on "Remember my plot and chats" first.'; return; }
  try { const j = await api('/api/me/ciphertext'); out.hidden = false; out.textContent = `${j.algorithm}, ${j.bytes} bytes, ${j.keyedBy}.\n\n${j.preview}…`; showAudit(); } catch (e) { out.hidden = false; out.textContent = e.message; }
}
async function showAudit() {
  if (!token()) return;
  try { const j = await api('/api/me/audit'); $('#auditOut').replaceChildren(...j.events.map((e) => h('li', {}, `${new Date(e.t).toLocaleString(LOCALE[state.lang])}: ${AUDIT[e.e] || e.e}`))); } catch { /* optional */ }
}
let inboxItems = [];
async function loadInbox() {
  try {
    const j = await api('/api/me/inbox'); inboxItems = j.items; const unread = j.items.filter((i) => !i.read);
    $('#inbox').hidden = !unread.length;
    $('#inboxList').replaceChildren(...unread.slice(0, 4).map((i) => h('div', { class: `alert sev-${i.severity}` }, h('span', {}, i.kind === 'alert' ? '⚠️' : '📋'), h('p', {}, `${i.date}: ${i.text}`))));
  } catch { /* inbox is optional */ }
}
async function rate(r) { if (!state.turnId) return; $('#fb').hidden = true; post('/api/feedback', { turnId: state.turnId, rating: r }).catch(() => {}); }

/* ---------- Charts (inline SVG) ---------- */
function plot(el, labels, series, unit) {
  const W = 640, H = 230, m = { l: 42, r: 8, t: 10, b: 28 }, n = labels.length;
  const vals = series.flatMap((s) => s.values).filter((v) => v != null && isFinite(v));
  if (!vals.length) { el.textContent = '—'; return; }
  const bars = series.some((s) => s.type === 'bar');
  let lo = bars ? 0 : Math.floor(Math.min(...vals) - 1), hi = Math.ceil(Math.max(...vals) + (bars ? 0 : 1)); if (hi <= lo) hi = lo + 1;
  const y = (v) => m.t + (H - m.t - m.b) * (1 - (v - lo) / (hi - lo)), x = (i) => m.l + ((W - m.l - m.r) * (i + 0.5)) / n;
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('role', 'img');
  const add = (t, a, txt) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); if (txt != null) e.textContent = txt; svg.append(e); return e; };
  for (let k = 0; k <= 4; k++) { const v = lo + ((hi - lo) * k) / 4; add('line', { class: 'ax', x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }); add('text', { x: m.l - 6, y: y(v) + 4, 'text-anchor': 'end' }, Math.round(v * 10) / 10); }
  const step = Math.ceil(n / 8); labels.forEach((l, i) => { if (i % step === 0) add('text', { x: x(i), y: H - 8, 'text-anchor': 'middle' }, l); });
  const bs = series.filter((s) => s.type === 'bar'), bw = Math.min(26, (W - m.l - m.r) / n / (bs.length + 0.5));
  series.forEach((s, si) => {
    if (s.type === 'bar') { const bi = bs.indexOf(s); s.values.forEach((v, i) => { if (v == null) return; add('rect', { class: `s${si}`, x: x(i) - (bw * bs.length) / 2 + bi * bw, y: y(v), width: bw - 1, height: Math.max(0, y(lo) - y(v)) }); }); return; }
    let d = ''; s.values.forEach((v, i) => { if (v == null) return; d += `${d ? 'L' : 'M'}${x(i)},${y(v)}`; });
    add('path', { class: `ln s${si}`, d }); s.values.forEach((v, i) => { if (v != null) add('circle', { class: `pt s${si}`, cx: x(i), cy: y(v), r: 3.5 }); });
  });
  el.replaceChildren(svg, h('div', { class: 'key' }, series.map((s, si) => h('span', {}, h('i', { class: `s${si}`, style: 'background:currentColor' }), `${s.name}${unit ? ` (${unit})` : ''}`))));
  el.querySelectorAll('.key i').forEach((i, k) => { const n = svg.querySelector(`.s${k}`); if (n) { const cs = getComputedStyle(n); i.style.background = cs.fill !== 'none' ? cs.fill : cs.stroke; } });
}

/* ---------- Satellite ---------- */
const LEG = { lst: ['linear-gradient(90deg,#000004,#420a68,#932667,#dd513a,#fca50a,#fcffa4)', '20 °C', '50 °C'], ndvi: ['linear-gradient(90deg,#a50026,#f46d43,#fee08b,#a6d96a,#1a9850,#006837)', '0 (bare)', '0.9 (dense crop)'] };
function initMap() {
  if (state.map) { state.map.invalidateSize(); return; }
  const { lat, lon } = readForm();
  const m = state.map = L.map('map').setView([lat, lon], 12);
  const esri = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 17, attribution: 'Tiles © Esri' }).addTo(m);
  const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 17, attribution: '© OpenStreetMap contributors' });
  L.control.layers({ 'Satellite (Esri)': esri, 'Street (OSM)': osm }).addTo(m);
  state.marker = L.marker([lat, lon]).addTo(m);
  m.on('click', (e) => { $('#lat').value = e.latlng.lat.toFixed(4); $('#lon').value = e.latlng.lng.toFixed(4); state.marker.setLatLng(e.latlng); getPlan(); loadLandsat(true); if (!$('#tab-clim').hidden) loadClimate(true); });
}
async function loadLandsat(force) {
  initMap(); const { lat, lon } = readForm();
  if (state.loaded.sat && !force) return;
  $('#sceneInfo').textContent = '…';
  try {
    const j = state.landsat = await api(`/api/landsat?lat=${lat}&lon=${lon}`); state.loaded.sat = true;
    state.map.setView([lat, lon], state.map.getZoom()); state.marker.setLatLng([lat, lon]);
    if (!j.scene) { $('#sceneInfo').textContent = 'No clear Landsat scene found in the last 12 months for this location.'; setTile('none'); return; }
    $('#sceneInfo').textContent = `Scene: ${j.scene.platform} on ${j.scene.date.slice(0, 10)}, ${Math.round(j.scene.cloud)}% cloud. ${j.source}.`;
    setTile(state.tile); renderSeries(j.series);
  } catch (e) { $('#sceneInfo').replaceChildren(h('span', { class: 'err' }, `Satellite data unavailable: ${e.message}`)); }
}
function setTile(kind) {
  state.tile = kind; document.querySelectorAll('#layerSeg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.layer === kind)));
  if (state.layer) { state.map.removeLayer(state.layer); state.layer = null; }
  const lg = $('#legend'); lg.replaceChildren();
  if (kind !== 'none' && state.landsat && state.landsat.tiles) {
    state.layer = L.tileLayer(state.landsat.tiles[kind], { opacity: $('#opac').value / 100, maxNativeZoom: 13, maxZoom: 17, attribution: 'Landsat 8/9 C2 L2, USGS, via Microsoft Planetary Computer' }).addTo(state.map);
    if (LEG[kind]) lg.replaceChildren(h('span', {}, LEG[kind][1]), h('i', { style: `background:${LEG[kind][0]}` }), h('span', {}, LEG[kind][2]));
  }
}
const median = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null; };
function renderSeries(series) {
  const lab = series.map((r) => r.date.slice(5)), lst = series.filter((r) => r.lst != null), nd = series.filter((r) => r.ndvi != null);
  plot($('#chLst'), lst.map((r) => r.date.slice(5)), [{ name: 'LST', values: lst.map((r) => r.lst), type: 'line' }], '°C');
  plot($('#chNdvi'), nd.map((r) => r.date.slice(5)), [{ name: 'NDVI', values: nd.map((r) => r.ndvi), type: 'line' }], '');
  const box = $('#satSummary'); box.hidden = !lst.length; if (!lst.length) return;
  const last = lst[lst.length - 1], med = median(lst.map((r) => r.lst)), d = Math.round((last.lst - med) * 10) / 10;
  const lastN = nd[nd.length - 1];
  box.replaceChildren(h('p', {}, `Latest clear pass (${last.date}): ground surface about ${last.lst} °C, ${d === 0 ? 'in line with' : `${Math.abs(d)} °C ${d > 0 ? 'hotter than' : 'cooler than'}`} the median of ${lst.length} clear passes this year (${Math.round(med * 10) / 10} °C).` + (lastN ? ` Crop greenness (NDVI) was ${lastN.ndvi}.` : '')), h('p', { class: 'muted small' }, 'This is a single-pixel reading at the satellite overpass time. Use it as a trend, not a precise field measurement.'));
}

/* ---------- Climate ---------- */
async function loadClimate(force) {
  if (state.loaded.clim && !force) return;
  const { lat, lon } = readForm(); $('#climStats').replaceChildren(h('div', {}, '…'));
  try {
    const j = await api(`/api/climate?lat=${lat}&lon=${lon}`); state.loaded.clim = true;
    const pct = j.rainNormal ? Math.round((j.rainTotal / j.rainNormal) * 100) : null;
    $('#climStats').replaceChildren(h('div', {}, h('b', {}, `${j.rainTotal} mm`), `rain in the last ${j.months.length} full months` + (pct != null ? ` (${pct}% of normal)` : '')), h('div', {}, h('b', {}, j.heatDays), 'days with a maximum of 40 °C or more, last 12 months'));
    const L2 = j.months.map((m) => m.label);
    plot($('#chRain'), L2, [{ name: 'Last year', values: j.months.map((m) => m.rain), type: 'bar' }, { name: 'Normal', values: j.months.map((m) => m.normRain), type: 'bar' }], 'mm');
    plot($('#chTemp'), L2, [{ name: 'Last year', values: j.months.map((m) => m.tmax), type: 'line' }, { name: 'Normal', values: j.months.map((m) => m.normTmax), type: 'line' }], '°C');
    $('#climSrc').textContent = `${j.source}. Values are 0.5° grid-cell estimates, not a weather station at your plot.`;
  } catch (e) { $('#climStats').replaceChildren(h('div', { class: 'err' }, `Climate data unavailable: ${e.message}`)); }
}

/* ---------- Wiring ---------- */
function showTab(t) {
  document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
  ['today', 'sat', 'clim'].forEach((k) => { $(`#tab-${k}`).hidden = k !== t; });
  if (t === 'sat') loadLandsat(); if (t === 'clim') loadClimate();
}
async function systemCheck() {
  const ul = $('#checkOut'); ul.replaceChildren(h('li', {}, '…'));
  try {
    const j = await api('/api/health');
    ul.replaceChildren(...j.sources.map((s) => h('li', {}, `${s.ok ? 'OK' : 'FAILED'}: ${s.name} (${s.ms} ms)${s.error ? ' - ' + s.error : ''}`)), h('li', {}, j.llm.configured ? `AI explanations: ${j.llm.provider}${j.llm.keyless ? ' (no API key set)' : ''}` : 'AI explanations: off (plans still work)'));
  } catch (e) { ul.replaceChildren(h('li', { class: 'err' }, e.message)); }
}
function init() {
  state.lang = setup.lang; $('#lang').value = state.lang;
  $('#lat').value = setup.lat; $('#lon').value = setup.lon; $('#planted').value = setup.planted; $('#cycle').value = setup.cycle; $('#soil').value = setup.soil; $('#since').value = setup.since; $('#canal').value = setup.canal;
  applyLang(); updateVoiceUI();
  const c = JSON.parse(localStorage.getItem(LS + '.plan') || 'null'); if (c) { state.plan = c.plan; renderPlan(c.plan, c.t); }
  $('#setup').addEventListener('submit', (e) => { e.preventDefault(); getPlan(); });
  $('#lang').addEventListener('change', (e) => { state.lang = e.target.value; applyLang(); updateVoiceUI(); getPlan(); });
  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  document.querySelectorAll('#layerSeg button').forEach((b) => b.addEventListener('click', () => setTile(b.dataset.layer)));
  $('#opac').addEventListener('input', (e) => state.layer && state.layer.setOpacity(e.target.value / 100));
  $('#geo').addEventListener('click', () => navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => { $('#lat').value = p.coords.latitude.toFixed(4); $('#lon').value = p.coords.longitude.toFixed(4); getPlan(); }, () => note('Could not get your location. Enter it or tap the map in the Satellite tab.')) : note('Location is not available in this browser.'));
  $('#listen').addEventListener('click', () => say(planText()));
  $('#talk').addEventListener('click', talk); $('#editTranscript').addEventListener('click', editTranscript); $('#applyWatering').addEventListener('click', applyWatering); $('#setFarm').addEventListener('click', setFarmLocation); $('#confirmFarm').addEventListener('click', confirmFarm); $('#askGo').addEventListener('click', ask); $('#q').addEventListener('keydown', (e) => e.key === 'Enter' && ask());
  $('#up').addEventListener('click', () => rate('up')); $('#down').addEventListener('click', () => rate('down'));
  $('#showCipher').addEventListener('click', showCipher); $('#showAudit').addEventListener('click', showAudit); $('#saveConsent').addEventListener('click', saveConsent); $('#exportMe').addEventListener('click', exportMe);
  $('#deleteMe').addEventListener('click', async () => { if (await deleteServerData()) loadMe(); else if (!token()) $('#privStatus').textContent = 'Nothing is stored on the server.'; });
  $('#inboxListen').addEventListener('click', () => inboxItems[0] && say(inboxItems.filter((i) => !i.read).map((i) => i.text).join(' ')));
  $('#inboxRead').addEventListener('click', async () => { await post('/api/me/inbox/read', {}); loadInbox(); });
  capabilitiesReady = api('/api/capabilities').then((c) => { caps.voice = c.voice; $('#storeNote').textContent = c.storage.replica && c.storage.replica.enabled ? `Stored encrypted (${c.storage.algorithm}) and mirrored to a separate ${c.storage.replica.provider} database. That service only ever receives ciphertext.` : `Stored encrypted (${c.storage.algorithm}) on this server only.`; $('#voiceNote').textContent = c.voice.stt ? `Voice by ${c.voice.provider}.` : "Using browser voice (best in Chrome). Some browsers end recognition automatically; Marathi voices vary by device."; }).catch(() => {});
  loadMe();
  $('#rGo').addEventListener('click', () => { state.rainMm = Math.round(+$('#rInt').value * +$('#rDur').value * 10) / 10; $('#rNote').textContent = `Counted as about ${state.rainMm} mm of rain (rough estimate: intensity x duration).`; getPlan(); });
  $('#check').addEventListener('click', systemCheck);
  window.addEventListener('pagehide', cancelTurn);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
  getPlan();
}
init();
})();
