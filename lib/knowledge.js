'use strict';
// Reviewed qualitative FAQ facts. No invented local observations, prescriptions or dates.
// References: TNAU irrigation management and cultivation practices; ICAR Kharif
// Agro-Advisory 2025; ICAR Indian Farming Oct 2025 (juice extraction).
const items = [
  {
    id: 'juice', match: /\b(?:juice|ras|rass|rasa)\b|रस|जूस|रसा/iu,
    facts: 'Prepared cane is cleaned, crushed between a purpose-built crusher’s rollers, and the extracted juice is strained; fibrous residue is bagasse. Use hygienic equipment and protected hands; do not improvise machinery.',
    en: 'Wash and clean mature sugarcane stalks. A guarded sugarcane crusher squeezes juice out of the stalks. Strain the juice through a clean food-grade filter; the remaining dry fibre is called bagasse. Use hygienic equipment and keep hands away from the rollers.',
    hi: 'पके हुए गन्ने को अच्छी तरह धोकर साफ करें। सुरक्षित गन्ना क्रशर की रोलर मशीन से रस निकालें, फिर साफ खाद्य-योग्य छलनी से छानें। बचा रेशा बगास कहलाता है। मशीन साफ रखें और हाथ रोलर से दूर रखें।',
    mr: 'पक्व ऊस स्वच्छ धुवा. सुरक्षित ऊस गाळण्याच्या यंत्राने रस काढा आणि स्वच्छ खाद्ययोग्य गाळणीने गाळा. उरलेला चोथा म्हणजे बगॅस. यंत्र स्वच्छ ठेवा आणि हात रोलरपासून दूर ठेवा.'
  },
  {
    id: 'scarcity', match: /(?:\b(?:little|low|less|limited|scarce|shortage|lack of|not enough|very little|no)\s+(?:irrigation\s+)?water\b|\bwater\s+(?:scarcity|shortage|is low|is limited|stress)\b|\b(?:dry soil|soil is dry|field is dry|farm is dry|drought|(?:pani|paani) (?:kam|bahut kam|nahi)|kam (?:pani|paani))\b|पाणी कमी|पाण्याची टंचाई|कोरडी जमीन|जमीन कोरडी|पानी कम|पानी की कमी|कम पानी|सूखी मिट्टी|मिट्टी सूखी)/iu,
    facts: 'Sugarcane needs reliable water. Cane-trash mulch helps reduce evaporation where suitable; drip irrigation supplies water efficiently near roots. In furrow systems, alternate-furrow approaches may suit some plots but should be agreed locally. Avoid runoff, leakage and waterlogging; check root-zone moisture and expected rain.',
    en: 'If water is scarce, first check whether the root-zone soil is dry. Use drip irrigation if available, repair leaks and conserve moisture with dry cane-trash mulch where suitable. Avoid flooding or wasting water. Is your irrigation water supply limited, or is the soil itself dry? Tell me the farm location and last watering date so I can assess timing.',
    hi: 'अगर पानी कम है, पहले जड़ों के पास मिट्टी की नमी जाँचें। उपलब्ध हो तो ड्रिप सिंचाई करें, रिसाव रोकें और सूखे गन्ने के पत्तों की उपयुक्त मल्चिंग से नमी बचाएँ। खेत में पानी न बहाएँ। पानी का स्रोत कम है या मिट्टी सूखी है? खेत का स्थान और आखिरी सिंचाई कब हुई, बताएं।',
    mr: 'पाणी कमी असल्यास मुळांजवळची ओल तपासा. शक्य असल्यास ठिबक सिंचन करा, गळती थांबवा आणि योग्य असेल तेथे पाचटाचे आच्छादन करा. पाणी वाया घालवू नका. पाण्याचा पुरवठा कमी आहे की माती कोरडी आहे? शेताचे ठिकाण आणि शेवटचे पाणी कधी दिले ते सांगा.'
  },
  {
    id: 'suitability', match: /\b(?:good place|suitable place|best place|suitable land|suitable soil|suitable climate|suitable for sugarcane|place for (?:growing|cultivating|sugarcane)|can i grow sugarcane|where (?:can|should) i grow|soil for sugarcane|land for sugarcane|ganna ki kheti|ganne ki kheti)\b|गन्ने की खेती|गन्ना उगाने|उसाची लागवड|उसासाठी जमीन|ऊस लागवड/iu,
    facts: 'Sugarcane generally thrives in warm conditions with deep well-drained fertile soil that retains moisture, adequate rainfall or a reliable irrigation supply, and without prolonged waterlogging. Site suitability depends on local soil, water availability and climate.',
    en: 'Sugarcane grows well in warm conditions, with deep fertile, well-drained soil that holds moisture and a reliable water supply. A region can be suitable only if the particular field has enough irrigation or well-distributed rainfall. Which district is your farm in, and what soil and water source do you have?',
    hi: 'गन्ने के लिए गर्म मौसम, गहरी उपजाऊ मिट्टी, अच्छी जल निकासी और पर्याप्त पानी उपयुक्त होते हैं। किसी क्षेत्र में गन्ना उगाना तभी उचित है जब खेत को भरोसेमंद सिंचाई या अच्छी बारिश मिले। आपका खेत किस जिले में है, और मिट्टी व पानी का स्रोत क्या है?',
    mr: 'उसासाठी उबदार हवामान, खोल सुपीक आणि पाण्याचा निचरा होणारी जमीन, तसेच खात्रीशीर पाण्याचा पुरवठा आवश्यक आहे. फक्त राज्यावरून शेत योग्य आहे असे ठरवता येत नाही. तुमचे शेत कोणत्या जिल्ह्यात आहे, माती कोणती आणि पाण्याचा स्रोत काय आहे?'
  }
];
function lookup(q) { return items.find(item => item.match.test(q)); }
module.exports = { lookup, items };
