'use strict';
// Small, explicit intent routes for common farmer questions, also available offline.
// Do not treat a farmer's report as a sensor reading or silently change the plot.
const normalize = (q) => String(q || '').toLowerCase().replace(/[’‘]/g, "'").trim();
const WATER = /\b(water(?:ed|ing)?|irrigat\w*|paani|pani|sinchai)\b|पाणी|पानी|सिंचाई|सिंचन/iu;
const REPORT = /\b(?:i|we)\s+(?:haven't|have not|hadn't|had not|didn't|did not|never|not)\s+(?:yet\s+)?(?:watered?|irrigated?|given (?:any )?water)\b|\b(?:not watered|no irrigation since|not irrigated)\b|पाणी (?:दिले|दिलं|दिलेलं) नाही|पानी नहीं दिया|सिंचाई नहीं की/iu;
const CYCLE = /\b(?:cycle|schedule|frequency|interval|how often|how frequently|every how many days)\b|पाण्याची पाळी|पाणी किती दिवसांनी|किती दिवसांनी पाणी|सिंचाई (?:का चक्र|चक्र|का अंतराल|की समय सारणी)|कितने दिन(?:ों)? (?:में|बाद) (?:पानी|सिंचाई)/iu;
const DAYS = /(?:\b\d+\s*(?:days?|weeks?)\b|[०-९\d]+\s*(?:दिवस|दिन|हफ्ते|हफ़्ते|आठवडे))/iu;
const TODAY = /\b(today|tomorrow|now|next|when|should|need|due|can i|how much|why|wait)\b|आज|उद्या|कधी|द्यावे|द्यायचे|देऊ|किती|क्यों|कब|चाहिए|कल|अभी/iu;

const COPY = {
  en: {
    report: "Thanks for telling me. How many days has it been since you last watered your sugarcane? I need that detail to reassess the irrigation plan; the current estimate assumes the last watering shown in your plot settings.",
    reportedDays: "Thanks for telling me when you last watered. Please enter that interval in 'Days since last irrigation' and update the plan so I can reassess using the correct information. If it exceeds the form's range, consult your local field officer.",
    cycle: "Sugarcane does not have one fixed irrigation interval. During germination keep soil moisture steady; during tillering and grand growth monitor it closely because water demand rises. As the crop matures, demand reduces. Before harvest, confirm the irrigation stop date with your sugar mill or KVK. Rain, soil type and crop stage determine each watering.",
    next: "For your plot, the model currently estimates: ",
    unknown: "I don't have enough information to answer that question reliably. I can help with sugarcane irrigation, crop stages and weather alerts. For advice beyond these, please contact your KVK or sugar mill field officer.",
    stage: "Your crop's estimated stage is",
    weather: "The model's weather forecast is",
    ask: "Please tell me which part of sugarcane irrigation you want to know about."
  },
  hi: {
    report: "बताने के लिए धन्यवाद। गन्ने की आखिरी सिंचाई कितने दिन पहले की थी? सही सिंचाई सलाह के लिए यह जानकारी चाहिए। अभी का अनुमान खेत की सेटिंग में दिए गए दिनों पर आधारित है।",
    reportedDays: "आखिरी सिंचाई का समय बताने के लिए धन्यवाद। खेत की जानकारी में आखिरी सिंचाई के बाद के दिन भरकर योजना अपडेट करें। अगर दिन भरने की सीमा से अधिक हैं, तो क्षेत्र अधिकारी से पूछें।",
    cycle: "गन्ने की सिंचाई का एक तय अंतराल नहीं होता। अंकुरण में नमी बनाए रखें। कल्ले फूटने और तेज वृद्धि में पानी की जरूरत बढ़ती है। पकने पर जरूरत घटती है। कटाई से पहले पानी बंद करने की तारीख मिल या कृषि विज्ञान केंद्र से पूछें। सिंचाई का समय मिट्टी, बारिश और फसल की अवस्था पर निर्भर है।",
    next: "आपके खेत के लिए मौसम मॉडल का अभी का अनुमान है: ",
    unknown: "इस सवाल का भरोसेमंद जवाब देने के लिए मेरे पास पर्याप्त जानकारी नहीं है। मैं गन्ने की सिंचाई, फसल की अवस्था और मौसम की चेतावनी में मदद कर सकता हूँ। अन्य सलाह के लिए कृषि विज्ञान केंद्र या चीनी मिल अधिकारी से पूछें।",
    stage: "आपकी फसल की अनुमानित अवस्था है",
    weather: "मौसम मॉडल का अनुमान है",
    ask: "कृपया बताएं कि सिंचाई के बारे में क्या जानना चाहते हैं।"
  },
  mr: {
    report: "सांगितल्याबद्दल धन्यवाद. उसाला शेवटचे पाणी देऊन किती दिवस झाले? पाण्याचा सल्ला पुन्हा काढण्यासाठी ही माहिती हवी आहे. सध्याचा अंदाज शेताच्या माहितीत दिलेल्या दिवसांवर आधारित आहे.",
    reportedDays: "शेवटचे पाणी कधी दिले ते सांगितल्याबद्दल धन्यवाद. शेताच्या माहितीत शेवटच्या पाण्याला किती दिवस झाले ते भरून सल्ला अद्ययावत करा. दिवस फॉर्मच्या मर्यादेपेक्षा जास्त असल्यास क्षेत्र अधिकाऱ्यांना विचारा.",
    cycle: "उसाला पाणी देण्याचे एकच ठरावीक अंतर नसते. उगवणीच्या वेळी ओलावा टिकवा. फुटवे आणि जोमदार वाढीच्या काळात पाण्याची गरज वाढते. पक्वतेच्या काळात ती कमी होते. तोडणीपूर्वी पाणी बंद करण्याची तारीख कारखाना किंवा कृषी विज्ञान केंद्राकडून विचारा. पाणी देण्याची वेळ जमीन, पाऊस आणि पिकाच्या अवस्थेवर अवलंबून आहे.",
    next: "तुमच्या शेतासाठी हवामान मॉडेलचा सध्याचा अंदाज: ",
    unknown: "या प्रश्नाचे खात्रीशीर उत्तर देण्यासाठी माझ्याकडे पुरेशी माहिती नाही. उसाचे पाणी, पिकाची अवस्था आणि हवामानाच्या इशाऱ्यांबाबत मी मदत करू शकतो. इतर सल्ल्यासाठी कृषी विज्ञान केंद्र किंवा कारखान्याच्या अधिकाऱ्यांना विचारा.",
    stage: "तुमच्या पिकाची अंदाजित अवस्था",
    weather: "हवामान मॉडेलचा अंदाज",
    ask: "पाणी देण्याबद्दल नेमके काय जाणून घ्यायचे आहे ते सांगा."
  }
};
const STAGES = {
  en: { notplanted: 'not planted', germination: 'germination', tillering: 'tillering', grand: 'grand growth', maturity: 'maturity', drydown: 'pre-harvest dry-down', harvest: 'harvest' },
  hi: { notplanted: 'रोपाई बाकी', germination: 'अंकुरण', tillering: 'कल्ले फूटना', grand: 'तेज वृद्धि', maturity: 'परिपक्वता', drydown: 'कटाई से पहले पानी बंद', harvest: 'कटाई' },
  mr: { notplanted: 'लागवड बाकी', germination: 'उगवण', tillering: 'फुटवे', grand: 'जोमदार वाढ', maturity: 'पक्वता', drydown: 'तोडणीपूर्व पाणी बंद', harvest: 'तोडणी' }
};
function route(question, lang, plan, messages, history = []) {
  const q = normalize(question), c = COPY[lang] || COPY.en;
  const last = history[history.length - 1];
  // A short duration after a clarification is still a watering report, not a new query.
  const durationFollowup = last && REPORT.test(normalize(last.q)) && /^\s*(?:about\s+)?[०-९\d]+\s*(?:days?|weeks?|दिवस|दिन|हफ्ते|हफ़्ते|आठवडे)\s*[.!।]?\s*$/iu.test(q);
  if (REPORT.test(q) || durationFollowup) return { direct: true, intent: 'watering_report', text: DAYS.test(q) ? c.reportedDays : c.report };
  if (CYCLE.test(q) && WATER.test(q)) {
    return { direct: true, intent: 'irrigation_cycle', text: c.cycle + (messages[0] ? ' ' + c.next + messages[0].text : '') };
  }
  if (WATER.test(q) && TODAY.test(q)) return { intent: 'irrigation', text: c.next + messages[0].text };
  if (/\b(weather|rain|temperature|heat|forecast)\b|पाऊस|हवामान|बारिश|मौसम|तापमान/iu.test(q)) {
    const alerts = messages.filter((m) => ['heat','heavy','waterlog'].includes(m.code));
    const w = plan.water;
    const forecast = lang === 'mr' ? `पुढील ४८ तासांत ${w.rain48} मिमी पाऊस, शक्यता ${w.prob48}%.` : lang === 'hi' ? `अगले 48 घंटों में ${w.rain48} मिमी बारिश, संभावना ${w.prob48}%।` : `${w.rain48} mm of rain in the next 48 hours (${w.prob48}% chance).`;
    return { intent: 'weather', text: c.weather + ': ' + forecast + (alerts.length ? ' ' + alerts.map(m => m.text).join(' ') : '') };
  }
  if (/\b(stage|age)\b|अवस्था|टप्पा|चरण/iu.test(q)) return { intent: 'stage', text: c.stage + ': ' + STAGES[lang]?.[plan.stage] + '.' };
  return { intent: 'other', text: WATER.test(q) ? c.ask : c.unknown };
}
module.exports = { route };
