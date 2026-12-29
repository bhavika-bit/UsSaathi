'use strict';
// Picks the reply language from what the farmer actually said or typed. The dropdown is only a tie-breaker.
const MR = new Set(['आहे', 'आहेत', 'नाही', 'काय', 'मला', 'पाऊस', 'द्यावे', 'करू', 'कधी', 'किती', 'पाणी', 'तुम्ही', 'माझ्या', 'आज', 'उद्या', 'उसाला', 'उसाचे', 'उसाच्या', 'पाळी', 'दिवसांनी', 'दिले', 'दिलं']);
const HI = new Set(['है', 'हैं', 'क्या', 'नहीं', 'मुझे', 'बारिश', 'करना', 'कब', 'कितना', 'पानी', 'चाहिए', 'करनी', 'करूँ', 'कल', 'मेरा', 'गन्ने', 'गन्ना', 'सिंचाई', 'की', 'किया', 'दिया', 'दिनों']);
const ROMAN = /\b(pani|paani|paus|paaus|aaj|kal|kay|kaay|karu|dyave|dya|nahi|nahin|hoy|ahe|ahet|khat|kitna|kitni|kab|karna|chahiye|hai|barish|sinchai)\b/i;

function detectLang(text, selected = 'mr') {
  const t = String(text || ''), dev = (t.match(/[\u0900-\u097F]/g) || []).length, lat = (t.match(/[A-Za-z]/g) || []).length;
  const pref = selected === 'hi' ? 'hi' : 'mr';
  if (dev + lat < 3) return selected;
  if (dev / (dev + lat) >= 0.5) {
    const tokens = t.split(/[\s,.?!।;:"'()]+/);
    const m = tokens.filter((w) => MR.has(w)).length, h = tokens.filter((w) => HI.has(w)).length;
    return h > m ? 'hi' : m > h ? 'mr' : pref;
  }
  return ROMAN.test(t) ? pref : 'en'; // romanised Marathi/Hindi still gets a Devanagari reply
}
module.exports = { detectLang };
