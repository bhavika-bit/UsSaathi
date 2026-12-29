'use strict';
const knowledge = require('./knowledge');
// Small, explicit intent routes for common farmer questions, also available offline.
// Do not treat a farmer's report as a sensor reading or silently change the plot.
const normalize = (q) => String(q || '').toLowerCase().replace(/[’‘]/g, "'").trim();
const WATER = /\b(water(?:ed|ing)?|irrigat\w*|paani|pani|sinchai|sinchayi)\b|पाणी|पानी|सिंचाई|सिंचन/iu;
const CYCLE = /\b(?:cycle|schedule|frequency|interval|how often|how frequently|every how many days)\b|पाण्याची पाळी|पाणी किती दिवसांनी|किती दिवसांनी पाणी|सिंचाई (?:का चक्र|चक्र|का अंतराल|की समय सारणी)|कितने दिन(?:ों)? (?:में|बाद) (?:पानी|सिंचाई)/iu;
const TODAY = /\b(today|tomorrow|now|next|when|should|need|due|can i|how much|why|wait|kab|kitna|kitni|kadhi|kiti|aaj|kal|chahiye|dyave|dya|karu)\b|आज|उद्या|कधी|द्यावे|द्यायचे|देऊ|किती|क्यों|कब|चाहिए|कल|अभी/iu;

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
const EXTRA = {
  en: {
    unclear: "I may have misheard your question. Did you ask whether you can extract sugarcane juice in a month, or how to extract the juice? Please clarify or correct the recognised question.",
    retry: "Of course. Please tell me your sugarcane question, or correct the recognised question if I misunderstood you.",
    loc: p => `You mentioned ${p}. Is that where your farm is, or just where you live? Please confirm the farm location on the map first. I cannot recommend watering or waiting using a different location's forecast.`,
    days: n => `You last watered ${n} days ago. `,
    above: n => `You reported ${n} days since watering, beyond my 14-day weather-history model. I cannot safely calculate an irrigation date from that history. Check moisture near the roots and seek local guidance if the crop is stressed.`,
    check: "This is a weather-based estimate, not measured soil moisture. Check moisture around the roots before watering, and reassess if it rains or the crop looks stressed.",
    noWeather: "I can't fetch the farm's weather right now, so I can't reliably tell you whether to water today. Check root-zone moisture and local rainfall, then retry.",
    demo: "Demo weather only, not a real farm forecast. ",
    apply: "You can update your plot with the reported interval.",
  },
  hi: {
    unclear: "शायद मैंने सवाल ठीक से नहीं सुना। आप पूछ रहे हैं कि एक महीने बाद गन्ने का रस निकाल सकते हैं, या रस निकालने का तरीका? कृपया सवाल स्पष्ट करें या पहचाना गया सवाल सुधारें।",
    retry: "ज़रूर। गन्ने के बारे में अपना सवाल बताएं, या पहचाने गए सवाल को सुधारें।",
    loc: p => `आपने ${p} बताया। क्या खेत वहाँ है या केवल आपका घर? पहले नक्शे पर खेत का स्थान सुनिश्चित करें। दूसरे स्थान के मौसम से सिंचाई की सलाह नहीं दे सकता।`,
    days: n => `आपने आखिरी सिंचाई ${n} दिन पहले की थी। `,
    above: n => `आपने ${n} दिन बताए, जो मेरे मौसम मॉडल के 14 दिन से अधिक हैं। जड़ों की नमी जाँचें और फसल में तनाव दिखे तो स्थानीय विशेषज्ञ से सलाह लें।`,
    check: "यह मौसम पर आधारित अनुमान है, मिट्टी की मापी हुई नमी नहीं। सिंचाई से पहले जड़ों के पास नमी जाँचें।",
    noWeather: "अभी खेत का मौसम नहीं मिल रहा, इसलिए आज सिंचाई की सही सलाह नहीं दे सकता। जड़ों के पास नमी और स्थानीय बारिश जाँचें।",
    demo: "यह केवल डेमो मौसम है, असली पूर्वानुमान नहीं। ",
    apply: "खेत की जानकारी में सिंचाई का बताया हुआ अंतर अपडेट कर सकते हैं।",
  },
  mr: {
    unclear: "कदाचित प्रश्न नीट ऐकू आला नाही. ऊसाचा रस एका महिन्यानंतर काढता येईल का, की रस कसा काढायचा हे विचारत आहात? प्रश्न स्पष्ट करा किंवा ओळखलेला प्रश्न दुरुस्त करा.",
    retry: "नक्की. उसाबद्दलचा प्रश्न सांगा किंवा ओळखलेला प्रश्न दुरुस्त करा.",
    loc: p => `तुम्ही ${p} सांगितले. शेत तिथे आहे की फक्त तुमचे घर? आधी नकाशावर शेताचे ठिकाण निश्चित करा. दुसऱ्या ठिकाणच्या हवामानावरून पाण्याचा सल्ला देता येणार नाही.`,
    days: n => `शेवटचे पाणी ${n} दिवसांपूर्वी दिले. `,
    above: n => `तुम्ही ${n} दिवस सांगितले; माझ्या हवामान मॉडेलच्या १४ दिवसांच्या मर्यादेपेक्षा ते जास्त आहेत. मुळांजवळची ओल तपासा आणि पीक तणावात असल्यास स्थानिक तज्ज्ञांचा सल्ला घ्या.`,
    check: "हा हवामानावर आधारित अंदाज आहे, मोजलेला ओलावा नाही. पाणी देण्याआधी मुळांजवळची ओल तपासा.",
    noWeather: "सध्या शेताचे हवामान मिळत नाही, त्यामुळे आज पाणी द्यावे का सांगता येत नाही. मुळांजवळची ओल आणि स्थानिक पाऊस तपासा.",
    demo: "हे फक्त नमुना हवामान आहे, प्रत्यक्ष अंदाज नाही. ",
    apply: "सांगितलेले दिवस शेताच्या माहितीत अद्ययावत करू शकता.",
  }
};
const weatherQuestion = /\b(weather|rain|temperature|heat|forecast)\b|पाऊस|हवामान|बारिश|मौसम|तापमान/iu;
const unclearJuice = /(?:\b(?:ras|juice)\b|रस|जूस).*(?:\b(?:month|mahina|mahine|maheene|baad|nikal|nilak|sakit)\b|महीने|महिने|महिन्य|बाद|नंतर)/iu;
const simpleGreeting = /^(?:hi|hello|hey|namaste|नमस्ते|नमस्कार)[.!। ]*$/iu;
function preRoute(ctx, lang) {
  const q = normalize(ctx.question), c = COPY[lang] || COPY.en, x = EXTRA[lang] || EXTRA.en;
  if (unclearJuice.test(q)) return { direct:true, intent:'clarify_juice_timing', text:x.unclear };
  const item = knowledge.lookup(q);
  // General FAQs do not need live weather or the default field's assumptions.
  if (item) return { direct:true, intent:item.id, text:item[lang] || item.en, facts:[item.facts] };
  if (ctx.locationUnverified && (ctx.wateringReport || WATER.test(q) || weatherQuestion.test(q))) {
    return { direct:true, intent:'confirm_farm_location', text:(ctx.reportedDays != null ? x.days(ctx.reportedDays) : '') + x.loc(ctx.place), requiresFarmLocation:true };
  }
  if (ctx.wateringReport && ctx.reportedDays == null) return { direct:true, intent:'watering_report', text:c.report };
  if (ctx.reportedDays != null && ctx.reportedDays > 14) return { direct:true, intent:'interval_out_of_range', text:x.above(ctx.reportedDays) };
  if (simpleGreeting.test(q) || ctx.unresolvedRetry) return { direct:true, intent:'clarify', text:x.retry };
  return null;
}
function route(question, lang, plan, messages, context = {}, demo = false) {
  const q = normalize(question), c = COPY[lang] || COPY.en, x = EXTRA[lang] || EXTRA.en;
  const first = messages?.[0]?.text || '';
  const prefix = demo ? x.demo : '';
  if (context.reportedDays != null) return { direct:true, intent:'recalculated_irrigation', text:prefix + x.days(context.reportedDays) + c.next + first + ' ' + x.check + ' ' + x.apply };
  if (CYCLE.test(q) && WATER.test(q)) return { direct:true, intent:'irrigation_cycle', text:c.cycle + (first ? ' ' + prefix + c.next + first : '') };
  if (WATER.test(q) && TODAY.test(q)) return { direct:true, intent:'irrigation', text:prefix + c.next + first + ' ' + x.check };
  if (weatherQuestion.test(q)) {
    const alerts = messages.filter(m => ['heat','heavy','waterlog'].includes(m.code)), w = plan.water;
    const forecast = lang === 'mr' ? `पुढील ४८ तासांत ${w.rain48} मिमी पाऊस, शक्यता ${w.prob48}%.` : lang === 'hi' ? `अगले 48 घंटों में ${w.rain48} मिमी बारिश, संभावना ${w.prob48}%।` : `${w.rain48} mm of rain in the next 48 hours (${w.prob48}% chance).`;
    return { direct:true, intent:'weather', text:prefix + c.weather + ': ' + forecast + (alerts.length ? ' ' + alerts.map(m=>m.text).join(' ') : '') };
  }
  if (/\b(stage|age)\b|अवस्था|टप्पा|चरण/iu.test(q)) return { direct:true, intent:'stage', text:c.stage + ': ' + STAGES[lang]?.[plan.stage] + '.' };
  return { intent:'other', text:WATER.test(q) ? c.ask : c.unknown };
}
const weatherUnavailable = lang => (EXTRA[lang] || EXTRA.en).noWeather;
module.exports = { route, preRoute, weatherUnavailable, knowledge, isPlotQuestion:q=>WATER.test(q)||weatherQuestion.test(q)||/\b(stage|age)\b|अवस्था|टप्पा|चरण/iu.test(q) };
