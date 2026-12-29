'use strict';
// Plan messages in Marathi (mr), Hindi (hi) and English (en). Have a native speaker review wording before public launch.
const T = {
  en: {
    irrigate: (p) => `Irrigate today: about ${p.mm} mm (about ${p.kl} thousand litres per acre). No significant rain is expected in the next 48 hours.`,
    irrigate_light: (p) => `Give a lighter irrigation today: about ${p.mm} mm (about half the full need). Some rain is forecast (${p.rain} mm, ${p.prob}% chance), so avoid a full dose, but do not leave the crop stressed.`,
    hold_rain: (p) => `Do not irrigate today. About ${p.rain} mm of rain is expected in the next 48 hours and should cover the need.`,
    not_due: (p) => 'No irrigation needed today; soil moisture is adequate.' + (p.dueIn == null ? ' The model does not predict irrigation will be due in the coming week if the forecast holds; recheck daily.' : ` Expect to irrigate in about ${p.dueIn + 1} day(s).`),
    drydown: () => 'The crop is in its pre-harvest dry-down phase: keep irrigation stopped to help sugar build-up. Ask your sugar mill or KVK officer for the exact stop date.',
    drydown_stress: () => 'Pre-harvest dry-down, but the soil is very dry: ask your KVK or mill officer before giving any water.',
    harvest: () => 'The crop has reached its planned cycle length and may be ready to harvest. Fix a cutting date with your sugar mill.',
    notplanted: () => 'The planting date is in the future, so there is no crop-stage advice yet.',
    heat: (p) => `Heat alert: maximum temperature up to ${p.t}°C. Irrigate early morning or evening and mulch with cane trash.`,
    heavy: (p) => `Heavy rain warning: about ${p.mm} mm in the next 24 hours. Keep drains open and avoid fertiliser and spraying.`,
    waterlog: () => 'Rain may exceed what the soil can hold. Keep drains open to avoid waterlogging.',
    fert_ok: () => 'Today is a good window for a urea top-dressing: no heavy rain in the next 48 hours and the soil is moist. Use the dose recommended by your KVK or mill.',
    fert_wait: (p) => `Hold the urea top-dressing: ${p.rain} mm of rain is expected and can wash it away. Apply after the rain.`,
    fert_dry: () => 'The soil is dry: apply urea only with, or just before, irrigation, at the dose recommended by your KVK or mill.',
    canal_use: (p) => `Canal turn in ${p.d} day(s): take it and fill the plot fully.`,
    canal_skip: (p) => `Canal turn in ${p.d} day(s), but the soil will still be moist and heavy rain is forecast: you could skip or shorten it. Check when the next turn comes first.`,
  },
  hi: {
    irrigate: (p) => `आज सिंचाई करें: लगभग ${p.mm} मिमी (प्रति एकड़ करीब ${p.kl} हज़ार लीटर)। अगले 48 घंटों में ज़्यादा बारिश की संभावना नहीं है।`,
    irrigate_light: (p) => `आज हल्की सिंचाई करें: लगभग ${p.mm} मिमी (पूरी ज़रूरत का करीब आधा)। कुछ बारिश का अनुमान है (${p.rain} मिमी, संभावना ${p.prob}%), इसलिए पूरा पानी न दें, पर फसल को सूखने भी न दें।`,
    hold_rain: (p) => `आज सिंचाई न करें। अगले 48 घंटों में लगभग ${p.rain} मिमी बारिश अपेक्षित है, जो ज़रूरत पूरी कर देगी।`,
    not_due: (p) => 'आज सिंचाई की ज़रूरत नहीं; मिट्टी में पर्याप्त नमी है।' + (p.dueIn == null ? ' मौजूदा अनुमान के अनुसार आने वाले हफ़्ते में सिंचाई की ज़रूरत नहीं दिखती; रोज़ दोबारा जाँचें।' : ` लगभग ${p.dueIn + 1} दिन बाद सिंचाई करनी होगी।`),
    drydown: () => 'फसल कटाई से पहले की सुखाने (ड्राई-डाउन) अवस्था में है: सिंचाई बंद रखें, इससे शक्कर बढ़ती है। सही तारीख़ के लिए चीनी मिल या कृषि विज्ञान केंद्र से पूछें।',
    drydown_stress: () => 'ड्राई-डाउन चल रहा है, पर मिट्टी बहुत सूखी है: पानी देने से पहले कृषि विज्ञान केंद्र या मिल अधिकारी से पूछें।',
    harvest: () => 'फसल अपनी तय अवधि पूरी कर चुकी है और कटाई के लिए तैयार हो सकती है। चीनी मिल के साथ कटाई की तारीख़ तय करें।',
    notplanted: () => 'रोपाई की तारीख़ आगे की है, इसलिए अभी फसल-अवस्था की सलाह नहीं है।',
    heat: (p) => `गर्मी की चेतावनी: अधिकतम तापमान ${p.t}°C तक। सिंचाई सुबह जल्दी या शाम को करें और गन्ने की पत्तियों (पाचट) से मल्चिंग करें।`,
    heavy: (p) => `भारी बारिश की चेतावनी: अगले 24 घंटों में लगभग ${p.mm} मिमी। निकासी नालियाँ खुली रखें; खाद और छिड़काव न करें।`,
    waterlog: () => 'बारिश मिट्टी की क्षमता से ज़्यादा हो सकती है: जलभराव से बचने के लिए निकासी खुली रखें।',
    fert_ok: () => 'यूरिया की किस्त देने के लिए आज अच्छा दिन है: अगले 48 घंटों में भारी बारिश नहीं और मिट्टी नम है। मात्रा कृषि विज्ञान केंद्र या मिल की सलाह के अनुसार रखें।',
    fert_wait: (p) => `यूरिया अभी न दें: अपेक्षित ${p.rain} मिमी बारिश खाद बहा सकती है। बारिश के बाद दें।`,
    fert_dry: () => 'मिट्टी सूखी है: यूरिया सिंचाई के साथ या ठीक पहले ही दें, मात्रा कृषि विज्ञान केंद्र या मिल की सलाह से।',
    canal_use: (p) => `नहर की बारी ${p.d} दिन में है: बारी लें और खेत पूरा भर दें।`,
    canal_skip: (p) => `नहर की बारी ${p.d} दिन में है, पर मिट्टी तब भी नम रहेगी और भारी बारिश का अनुमान है: बारी छोड़ने या छोटी करने पर विचार कर सकते हैं। पहले देख लें कि अगली बारी कब है।`,
  },
  mr: {
    irrigate: (p) => `आज पाणी द्या: सुमारे ${p.mm} मिमी (एकरी सुमारे ${p.kl} हजार लिटर). पुढील ४८ तासांत मोठा पाऊस अपेक्षित नाही.`,
    irrigate_light: (p) => `आज हलके पाणी द्या: सुमारे ${p.mm} मिमी (गरजेच्या सुमारे निम्मे). थोडा पाऊस अपेक्षित आहे (${p.rain} मिमी, शक्यता ${p.prob}%), म्हणून पूर्ण पाणी देऊ नका, पण पिकाला ताणही पडू देऊ नका.`,
    hold_rain: (p) => `आज पाणी देऊ नका. पुढील ४८ तासांत सुमारे ${p.rain} मिमी पाऊस अपेक्षित आहे, तो गरज भागवेल.`,
    not_due: (p) => 'आज पाणी देण्याची गरज नाही; जमिनीत पुरेसा ओलावा आहे.' + (p.dueIn == null ? ' सध्याच्या अंदाजानुसार येत्या आठवड्यात पाण्याची गरज दिसत नाही; रोज पुन्हा तपासा.' : ` साधारण ${p.dueIn + 1} दिवसांनी पाणी द्यावे लागेल.`),
    drydown: () => 'पीक तोडणीपूर्वीच्या पाणी-बंद (ड्राय-डाउन) टप्प्यात आहे: पाणी बंद ठेवा, त्यामुळे उसात साखर वाढते. नेमकी तारीख साखर कारखाना किंवा कृषी विज्ञान केंद्राकडून विचारा.',
    drydown_stress: () => 'ड्राय-डाउन सुरू आहे, पण जमीन खूप कोरडी आहे: पाणी देण्यापूर्वी कृषी विज्ञान केंद्र किंवा कारखान्याच्या अधिकाऱ्याला विचारा.',
    harvest: () => 'पिकाचा ठरलेला कालावधी पूर्ण झाला आहे; ऊस तोडणीसाठी तयार असू शकतो. साखर कारखान्याशी तोडणीची तारीख ठरवा.',
    notplanted: () => 'लागवडीची तारीख पुढची आहे, त्यामुळे अजून पिकाच्या अवस्थेनुसार सल्ला नाही.',
    heat: (p) => `उष्णतेचा इशारा: कमाल तापमान ${p.t}°C पर्यंत. पाणी सकाळी लवकर किंवा संध्याकाळी द्या आणि उसाच्या पाचटाचे आच्छादन करा.`,
    heavy: (p) => `जोरदार पावसाचा इशारा: पुढील २४ तासांत सुमारे ${p.mm} मिमी. पाण्याचा निचरा होणारे चर मोकळे ठेवा; खत आणि फवारणी टाळा.`,
    waterlog: () => 'पाऊस जमिनीच्या क्षमतेपेक्षा जास्त पडू शकतो: पाणी साचू नये म्हणून चर मोकळे ठेवा.',
    fert_ok: () => 'युरियाचा हप्ता देण्यासाठी आज चांगला दिवस आहे: पुढील ४८ तासांत जोरदार पाऊस नाही आणि जमीन ओली आहे. प्रमाण कृषी विज्ञान केंद्र किंवा कारखान्याच्या शिफारशीनुसार ठेवा.',
    fert_wait: (p) => `युरिया आता देऊ नका: अपेक्षित ${p.rain} मिमी पावसाने खत वाहून जाऊ शकते. पाऊस झाल्यावर द्या.`,
    fert_dry: () => 'जमीन कोरडी आहे: युरिया पाण्याबरोबर किंवा पाणी देण्यापूर्वी द्या; प्रमाण कृषी विज्ञान केंद्र किंवा कारखान्याच्या शिफारशीनुसार.',
    canal_use: (p) => `कालव्याची पाळी ${p.d} दिवसांनी आहे: पाळी घ्या आणि शेत पूर्ण भिजवा.`,
    canal_skip: (p) => `कालव्याची पाळी ${p.d} दिवसांनी आहे, पण तेव्हाही जमीन ओली राहील आणि जोरदार पावसाचा अंदाज आहे: पाळी वगळण्याचा किंवा कमी घेण्याचा विचार करू शकता. आधी पुढची पाळी कधी आहे ते तपासा.`,
  },
};

function render(actions, lang) {
  const L = T[lang] || T.en;
  return actions.map((a) => ({ code: a.code, severity: a.severity, text: (L[a.code] || T.en[a.code])(a.params || {}) }));
}
module.exports = { T, render };
