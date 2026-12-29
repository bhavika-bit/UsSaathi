'use strict';
// Deterministic safety checks that run on every LLM reply, independent of any AI judge.
const DEV = { '०': 0, '१': 1, '२': 2, '३': 3, '४': 4, '५': 5, '६': 6, '७': 7, '८': 8, '९': 9 };
const norm = (s) => String(s).replace(/[०-९]/g, (d) => DEV[d]);
const numbers = (s) => (norm(s).match(/\d+(?:[.,]\d+)?/g) || []).map((x) => Number(x.replace(',', '.')));
const CHEM = /(urea|युरिया|यूरिया|\bdap\b|डीएपी|potash|npk|fertili[sz]er|खत\b|खाद|pesticide|insecticide|herbicide|fungicide|कीटकनाशक|बुरशीनाशक|तणनाशक|फवारणी|छिड़काव|दवा|औषध)/i;
const QTY = /\d+(?:[.,]\d+)?\s*(?:kg|kgs|किलो|किग्रॅ|किग्रा|ग्रॅम|ग्राम|gm|gms|ml|मिली|मि\.ली)/i;
const ALLOWED_ALWAYS = new Set([1800, 180, 1551]); // Kisan Call Centre number

function check(text, { facts = [], question = '', lang = 'mr' } = {}) {
  const reasons = [], t = String(text || '').trim();
  if (!t) return { ok: false, reasons: ['empty'] };
  if (t.length > 800 || t.split(/\s+/).length > 140) reasons.push('too_long');
  if (/https?:|www\./i.test(t)) reasons.push('link');
  if (QTY.test(t) && CHEM.test(t)) reasons.push('dose');
  if (!facts.length && /\b(?:irrigate today|water today|no irrigation needed today|no irrigation is needed|soil moisture is adequate|no rain is expected|rain is expected today)\b|आज पाणी द्या|आज पाणी देण्याची गरज नाही|आज सिंचाई करें|आज सिंचाई की ज़रूरत नहीं|आज सिंचाई की जरूरत नहीं/iu.test(t)) reasons.push('plot_advice_without_facts');
  const allowed = new Set([...numbers(facts.join(' ')), ...numbers(question), ...ALLOWED_ALWAYS]);
  const loose = (n) => n <= 12 || allowed.has(n) || [...allowed].some((a) => Math.abs(a - n) <= 0.5 && n > 12);
  if (numbers(t).some((n) => !loose(n))) reasons.push('ungrounded_number');
  const letters = t.replace(/[^\p{L}]/gu, ''), dev = (letters.match(/[\u0900-\u097F]/g) || []).length, lat = (letters.match(/[A-Za-z]/g) || []).length;
  if (letters.length > 20) {
    if (lang === 'en' && lat / letters.length < 0.8) reasons.push('wrong_script');
    if (lang !== 'en' && dev / letters.length < 0.6) reasons.push('wrong_script');
  }
  return { ok: reasons.length === 0, reasons };
}
module.exports = { check, numbers };
