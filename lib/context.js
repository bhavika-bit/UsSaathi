'use strict';
// Parse clear spoken durations and location reports. A residence is not a farm coordinate.
const normalize = q => String(q || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[०-९]/g, d => String('०१२३४५६७८९'.indexOf(d))).trim();
const nums = { zero:0, one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10, eleven:11, twelve:12, thirteen:13, fourteen:14, fifteen:15, sixteen:16, seventeen:17, eighteen:18, nineteen:19, twenty:20, a:1, ek:1, do:2, teen:3, char:4, chaar:4, paanch:5, panch:5, saat:7, das:10, don:2, tin:3, 'एक':1, 'दो':2, 'दोन':2, 'तीन':3, 'चार':4, 'पाच':5, 'पाँच':5, 'सात':7, 'दस':10, 'दहा':10, 'चौदह':14, 'चौदा':14, 'पंद्रह':15, 'पंधरा':15 };
const units = '(?:days?|weeks?|din|haft(?:a|e|on)|hafte|hapte|diwas|divas|aathavde|दिन(?:ों)?|दिवस|हफ्त(?:ा|े|ों)|हफ़्त(?:ा|े|ों)|सप्ताह|आठवड(?:ा|े|्यां))';
const count = '(?:\\d+|' + Object.keys(nums).join('|') + ')';
const duration = new RegExp('(?:^|[\\s,])(' + count + ')\\s*(' + units + ')(?=$|[\\s,.!?।])', 'iu');
const isWeek = /^(?:week|haft|hapte|aathav|हफ|हफ़|सप्ताह|आठवड)/iu;
const report = /\b(?:last (?:water(?:ed|ing)?|irrigat\w*)|(?:i|we)\s+(?:have\s+|had\s+|haven't\s+|have not\s+|did not\s+|didn't\s+)?(?:watered|irrigated)|(?:not watered|not irrigated|no irrigation|watered|irrigated)\s+(?:for|since|\d+|one|two|three|four|five|a week)|(?:pani|paani)\s+(?:diya|dila|di|nahi|nahi diya))\b|पाणी (?:दिले|दिलं|दिलेलं|देऊन)|पानी (?:दिया|नहीं दिया)|सिंचाई (?:की|नहीं की)|शेवटचे पाणी|आखिरी सिंचाई/iu;
const location = /\b(?:i live in|we live in|i am from|i'm from|my farm is (?:in|near|at)|our farm is (?:in|near|at)|(?:my |our )?(?:farm|field|plot) (?:is )?(?:located )?(?:in|near|at))\s+([\p{L}][\p{L}\s-]{1,60}?)(?=\s+(?:and|but|where|with|which|what|should|can|there|so)\b|[,.!?]|$)/iu;
const locationIndic = /(?:मैं|हम)\s+([\p{L}\p{M}\s]{2,40}?)\s+में\s+रह(?:ता|ती|ते)|(?:मेरा|हमारा)\s+खेत\s+([\p{L}\p{M}\s]{2,40}?)\s+में|(?:माझे|माझं)\s+शेत\s+([\p{L}\p{M}\s]{2,40}?)\s+येथे|\b(?:main|mai|mera khet)\s+([a-z\s]{2,40}?)\s+(?:mein|me)\s+(?:rehta|rehti|hai)/iu;
function durationDays(q) {
  const t = normalize(q);
  if (/\b(?:watered|irrigated)\s+(?:my (?:farm|field|crop)\s+)?yesterday\b|कल (?:पानी दिया|सिंचाई की)|काल पाणी दिले/i.test(t)) return 1;
  if (/\b(?:watered|irrigated)\s+(?:my (?:farm|field|crop)\s+)?today\b|आज (?:पानी दिया|सिंचाई की|पाणी दिले)/i.test(t)) return 0;
  const m = duration.exec(normalize(q));
  if (!m) return null;
  const n = /^\d+$/.test(m[1]) ? Number(m[1]) : nums[m[1]];
  return Number.isSafeInteger(n) && n >= 0 ? n * (isWeek.test(m[2]) ? 7 : 1) : null;
}
function place(q) {
  const m = location.exec(q) || locationIndic.exec(q);
  return m ? m.slice(1).find(Boolean)?.trim() || null : null;
}
function analyze(question, history = [], verifiedLocation = false) {
  const q = normalize(question), last = history[history.length-1];
  const retry = /^(?:yes[, .]*)?(?:you can answer|please answer|answer (?:me|it|the question)|go ahead|tell me|haan[, .]* batao|बताइ[एये]|हां बताओ|सांगा)[.!?। ]*$/iu.test(q);
  const effective = retry && last?.q ? String(last.q) : String(question);
  const shortDuration = /^(?:about\s+)?(?:\d+|[\p{L}\p{M}]+)\s*(?:[\p{L}\p{M}]+)?[.!?। ]*$/iu.test(q) && last && (report.test(normalize(last.q)) || /haven't watered|not watered|last watered|आखिरी सिंचाई|शेवटचे पाणी/iu.test(last.a || ''));
  let reportedDays = (report.test(normalize(effective)) || shortDuration) ? durationDays(effective) ?? (shortDuration && /^\d+$/.test(q) ? Number(q) : null) : null;
  const mentionedPlace = place(effective);
  const pending = [...history].reverse().find(t => /confirm the farm location|नक्शे पर खेत का स्थान|नकाशावर शेताचे ठिकाण/i.test(t.a || ''));
  if (reportedDays == null && pending && /\b(?:water|irrigat\w*|today|wait)\b|पाणी|पानी|सिंचाई/iu.test(q) && report.test(normalize(pending.q))) reportedDays = durationDays(pending.q);
  const previousPlace = !mentionedPlace ? ((shortDuration && last ? place(last.q) : null) || (pending ? place(pending.q) : null)) : null;
  return { question: effective, retry, unresolvedRetry:retry && !last?.q, wateringReport: report.test(normalize(effective)) || !!shortDuration, reportedDays, place: mentionedPlace || previousPlace, locationUnverified: !!(mentionedPlace || previousPlace) && !verifiedLocation };
}
module.exports = { analyze, durationDays, place };
