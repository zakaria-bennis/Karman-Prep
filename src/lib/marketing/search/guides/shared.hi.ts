// shared.ts in Hindi, name for name: what is true for every country's students, for the guide that has a Hindi
// version. Links and dates are the English ones; guides.test.ts fails when the two disagree.
import {
  COMMON_APP,
  CSS_PROFILE as CSS_PROFILE_EN,
  GRID,
  NEXT_TEST as NEXT_TEST_EN,
} from "./shared";
import type { Block } from "./types";

type Points = Extract<Block, { points: unknown }>["points"][number];
type List = Extract<Block, { list: unknown }>["list"][number];
type Calendar = Extract<Block, { calendar: unknown }>["calendar"][number];

const untilOf = (x: Block | List) => (typeof x === "object" && "until" in x ? x.until! : "");

/* ---------- एडमिशन की संभावना ---------- */

export const UC =
  "[University of California](https://www.universityofcalifornia.edu/about-uc/information-center/admissions-source-school)";
export const UC_COST =
  "University of California के Davis कैंपस में एक साल का ख़र्च [करीब $77,000 से $97,000](https://www.ucdavis.edu/admissions/cost) है, और अंतरराष्ट्रीय स्टूडेंट्स के लिए आर्थिक सहायता बहुत कम है।";
export const UC_NO_SAT =
  "University of California अभी SAT स्कोर नहीं देखती, और इसे बदलना है या नहीं, इसका [फ़ैसला 2027 के मध्य तक](https://www.universityofcalifornia.edu/academic-senate-review-admissions) होना है।";

export const CHANCES_TABLE: readonly Block[] = [
  {
    p: "अमेरिका के लिए सबसे अच्छा अंदाज़ा इससे लगता है कि हर यूनिवर्सिटी कितने अंतरराष्ट्रीय स्टूडेंट्स को एडमिशन देती है। ये आँकड़े यूनिवर्सिटियों की अपनी सालाना रिपोर्टों से लिए गए हैं।",
  },
  {
    chances:
      "ये अमेरिका से बाहर रहने वाले वे स्टूडेंट्स हैं जिन्होंने फ़ॉल 2025 में शुरू होने वाले फ़र्स्ट ईयर के लिए अप्लाई किया (Harvard: फ़ॉल 2024)। फ़र्स्ट ईयर के आधे स्टूडेंट्स का स्कोर SAT के दिए गए दो नंबरों के बीच था। इसमें स्कोर भेजने वाले सभी स्टूडेंट्स गिने गए हैं, सिर्फ़ अंतरराष्ट्रीय नहीं। आर्थिक सहायता के आँकड़े सभी अंतरराष्ट्रीय अंडरग्रेजुएट स्टूडेंट्स के हैं।",
  },
  {
    p: "देखें कि टेबल में ऊपर से नीचे तक कितना फ़र्क है। Bowdoin ने हर 80 अंतरराष्ट्रीय आवेदकों में से करीब 1 को एडमिशन दिया। Michigan State ने हर 10 में से लगभग 9 को दिया। शुरुआत पैसों से करें: हिसाब लगाएँ कि आपका परिवार हर साल कितना दे सकता है, फिर ऐसी यूनिवर्सिटियाँ ढूँढें जो बाकी ख़र्च उठा सकती हों। उनमें से कुछ ऐसी चुनें जिनमें एडमिशन मुश्किल है, कुछ बीच की, और कम से कम दो ऐसी जो शायद आपको एडमिशन दे देंगी।",
  },
  {
    p: "आख़िरी कॉलम भी देखें। जिन यूनिवर्सिटियों में एडमिशन सबसे मुश्किल है, अक्सर वही सबसे ज़्यादा पैसा देती हैं। कुछ बड़ी सरकारी यूनिवर्सिटियाँ आसानी से एडमिशन दे देती हैं, और फिर लगभग पूरा ख़र्च आपसे माँगती हैं।",
  },
];

/* ---------- SAT ---------- */

export const SAT_REQUIRED: Block = {
  p: "कुछ यूनिवर्सिटियाँ बिना स्कोर के आपकी एप्लिकेशन पढ़ेंगी ही नहीं। [Harvard](https://college.harvard.edu/admissions/apply/application-requirements), [Yale](https://admissions.yale.edu/standardized-testing), Brown और Cornell में अब SAT या ACT ज़रूरी है। [Princeton](https://admission.princeton.edu/apply/standardized-testing) में भी फ़ॉल 2028 से पढ़ाई शुरू करने वालों के लिए यह ज़रूरी होगा।",
};
export const WASHINGTON_AND_LEE =
  "[Washington and Lee](https://www.wlu.edu/admissions/apply/test-optional-policy) जिन अंतरराष्ट्रीय स्टूडेंट्स को एडमिशन देती है, उनकी पूरी आर्थिक ज़रूरत का ख़र्च उठाती है। दूसरे देशों के राष्ट्रीय स्कूल सिस्टम में पढ़ने वालों से वह कहती है कि अगर वे टेस्ट दे सकते हैं, तो स्कोर भेजने पर गंभीरता से विचार करें।";
export const HARVARD_GRADES =
  "[Harvard](https://college.harvard.edu/admissions/apply/application-requirements) का कहना है कि दुनिया भर के स्कूल इतने अलग-अलग तरीकों से नंबर देते हैं कि सिर्फ़ नंबरों से तुलना करना मुश्किल है।";
export const CORNELL_STUDY: Block = {
  p: "[Cornell](https://irp.dpb.cornell.edu/wp-content/uploads/2024/04/Test-Score-Task-Force-update-release.pdf) ने उन सालों का अध्ययन किया जब स्कोर भेजना या न भेजना स्टूडेंट्स पर छोड़ा गया था। इंजीनियरिंग में अप्लाई करने वालों में से 30% ने स्कोर भेजा था, लेकिन जिन्हें एडमिशन मिला, उनमें से 61% ने भेजा था। स्कोर भेजने वाले स्टूडेंट्स अक्सर दूसरी चीज़ों में भी मज़बूत होते हैं। लेकिन ग्रेड और दूसरी बातों का असर अलग रखने के बाद भी Cornell ने पाया कि स्कोर भेजने से एडमिशन की संभावना बढ़ी। यह अध्ययन सभी आवेदकों पर है, सिर्फ़ अंतरराष्ट्रीय स्टूडेंट्स पर नहीं।",
};
export const NEXT_TEST: Block = {
  p: "अगर आप अभी अप्लाई कर रहे हैं, तो अगला टेस्ट 6 मार्च 2027 को है और रजिस्ट्रेशन 19 फ़रवरी तक करना होगा। जनवरी और फ़रवरी की डेडलाइनों के लिए तब तक बहुत देर हो चुकी होगी, लेकिन जो यूनिवर्सिटी बाद में फ़ैसला करती है, वहाँ यह स्कोर काम आ सकता है। इसलिए हर यूनिवर्सिटी से पूछ लें।",
  until: untilOf(NEXT_TEST_EN),
};
export const KARMAN_TEST =
  "Karman का फ़्री प्रैक्टिस टेस्ट SAT की तरह अंग्रेज़ी में है। यह आपको 1600 में से स्कोर देता है और दिखाता है कि किन स्किल्स में आपके सबसे ज़्यादा पॉइंट कट रहे हैं, ताकि आपको पता हो कि पहले किस पर काम करना है।";

/* ---------- पैसे ---------- */

export const NEED: Block = {
  p: "यूनिवर्सिटी की वेबसाइट पर लिखा ख़र्च आर्थिक सहायता घटाने से पहले का होता है। उसमें से आपको कितना देना पड़ सकता है, यह दो शब्दों से तय होता है। “Need-blind” यूनिवर्सिटी में पैसों की मदद माँगने से आपके एडमिशन पर कोई असर नहीं पड़ता। “Need-aware” यूनिवर्सिटी में असर पड़ सकता है।",
};
export const NEED_LISTS: readonly Points[] = [
  [
    "Need-blind, और आपकी पूरी ज़रूरत का ख़र्च उठाती हैं",
    "इनमें Harvard, [Yale](https://admissions.yale.edu/international), [Princeton](https://admission.princeton.edu/apply/international-students), [Brown](https://finaid.brown.edu/apply/first-year-international), [Bowdoin](https://www.bowdoin.edu/admissions/apply/international-students/index.html) और [Washington and Lee](https://www.wlu.edu/admissions/financial-aid/types-of-aid/international-student-aid) शामिल हैं।",
  ],
  [
    "Need-aware, और एडमिशन मिलने पर आपकी पूरी ज़रूरत का ख़र्च उठाती हैं",
    "इनमें Cornell, [Northwestern](https://undergradaid.northwestern.edu/help-support/international-students/), [Lafayette](https://admissions.lafayette.edu/apply/international-students/), [Bates](https://www.bates.edu/admission/apply/international-students/), [Grinnell](https://www.grinnell.edu/admission/apply/international), [Vassar](https://www.vassar.edu/admission/apply/international) और [Oberlin](https://www.oberlin.edu/admissions-and-aid/financial-aid/applying-aid-international-students) शामिल हैं।",
  ],
];
export const scoreAwards = (slug: string): Points => [
  "स्कोर से तय होने वाली स्कॉलरशिप",
  `University of Alabama और University of Mississippi एक टेबल छापती हैं, जिसमें हर SAT स्कोर के सामने डॉलर में रकम लिखी होती है। [देखें कि आपके स्कोर पर कितनी रकम मिल सकती है](/sat-prep/${slug}/hi#spw-worth)।`,
];
export const FULL_NEED: Block = {
  p: "“पूरी ज़रूरत” (full need) वह रकम है जो यूनिवर्सिटी के हिसाब से आपका परिवार नहीं दे सकता। यह वह रकम नहीं है जिसके बारे में परिवार ख़ुद कहे कि वह नहीं दे सकता। इसलिए घर पर असली आँकड़ों के साथ जल्दी बात कर लें।",
};
export const ASK_FOR_AID =
  "**अप्लाई करते समय ही आर्थिक सहायता माँगें।** Cornell, Washington and Lee, Vassar, Bates, Grinnell, Northwestern और कुछ दूसरी यूनिवर्सिटियों में अगर उस समय नहीं माँगी, तो बाद में नहीं माँगी जा सकती।";
export const FREE_TO_APPLY = `**अप्लाई करना फ़्री हो सकता है।** Common App के [650 से ज़्यादा कॉलेज](${COMMON_APP}) अंतरराष्ट्रीय स्टूडेंट्स से कोई फ़ीस नहीं लेते। Bates, Grinnell, Macalester, Oberlin और Wooster इनमें से पाँच हैं।`;
export const FEE_WAIVER = `**अगर फ़ीस है, तो फ़ीस माफ़ी (fee waiver) माँगें,** यानी आपको वह फ़ीस नहीं देनी पड़ेगी। अंतरराष्ट्रीय स्टूडेंट्स की फ़ीस माफ़ करनी है या नहीं, यह हर कॉलेज ख़ुद तय करता है, और [यह टेबल](${GRID}) दिखाती है कि कौन-से कॉलेज करते हैं। Harvard का कहना है कि माफ़ी माँगने से आपको कोई नुकसान नहीं होगा।`;
export const AID_PAPERS =
  "**काग़ज़ तैयार रखें।** परिवारों से आम तौर पर इनकम टैक्स रिटर्न या यह लिखित बयान कि वे रिटर्न नहीं भरते, एम्प्लॉयर की चिट्ठी और बैंक स्टेटमेंट माँगे जाते हैं। अगर आपके माता-पिता खेती करते हैं या छोटा कारोबार चलाते हैं, तो पूछें कि यूनिवर्सिटी इनकी जगह क्या स्वीकार करती है।";
export const CSS_PROFILE: List = {
  text: "**इस सीज़न में CSS Profile फ़्री है।** कई यूनिवर्सिटियाँ आर्थिक सहायता के लिए College Board का यह फ़ॉर्म इस्तेमाल करती हैं। यह अभी ऑफ़लाइन है और इसके [15 जनवरी को वापस आने की उम्मीद](https://newsroom.collegeboard.org/securityupdate) है। इस साल की एप्लिकेशन के लिए इसकी फ़ीस माफ़ है। अगर आपने इसे 22 नवंबर से पहले शुरू किया था और सबमिट नहीं किया, तो फिर से शुरू करना होगा। Bates, Grinnell, Macalester और Wooster के अपने फ़्री फ़ॉर्म हैं।",
  until: untilOf(CSS_PROFILE_EN),
};

/* ---------- क्या भेजना है ---------- */

export const NO_GPA =
  "फ़ॉर्म में आपका GPA माँगा जाएगा, यानी अमेरिकी स्केल पर आपका औसत। अगर आपका स्कूल GPA नहीं देता, तो Common App कहता है कि वह बॉक्स ख़ाली छोड़ दें। ख़ुद हिसाब लगाकर न भरें।";
export const ANY_OFFICIAL = `[Common App के मुताबिक](${COMMON_APP}) आप स्कूल के ऐसे किसी भी अधिकारी को इनवाइट कर सकते हैं जिसकी पहुँच आपके एकेडमिक रिकॉर्ड तक हो।`;
export const TWO_TEACHERS =
  "कई यूनिवर्सिटियाँ अलग-अलग विषयों के दो टीचर्स से रिकमेंडेशन लेटर (recommendation letter) माँगती हैं। वे दो टीचर चुनें जो जानते हों कि आप कैसे सोचते हैं, न कि वे जिनका पद सबसे बड़ा है। उन्हें एक महीने का समय दें, और क्लास का कोई प्रोजेक्ट या पल याद दिलाएँ जिसके बारे में वे लिख सकें।";
export const ACTIVITIES =
  "क्लबों की लिस्ट होना ज़रूरी नहीं है। [Common App में](https://www.commonapp.org/apply/first-year-students) नौकरी, शौक और घर की ज़िम्मेदारियाँ भी गिनी जाती हैं।";
export const ENGLISH_YEARS =
  "अगर आपने तीन साल अंग्रेज़ी में पढ़ाने वाले स्कूल में पढ़ाई की है, तो [Princeton](https://admission.princeton.edu/apply/international-students) को इंग्लिश टेस्ट नहीं चाहिए, और [Yale](https://admissions.yale.edu/standardized-testing) के लिए दो साल काफ़ी हैं।";
export const NOT_YOUR_WORK =
  "नकल किए हुए एसे को, या AI के लिखे को अपना बताने को, [Common App धोखाधड़ी मानता है](https://www.commonapp.org/fraud-policy)।";

/* ---------- तारीख़ें: फ़ॉल 2028 ---------- */

export const PATTERN =
  "ये तारीख़ें इस साल की तारीख़ों को देखकर लिखी गई हैं, क्योंकि अगले साल की तारीख़ें अभी नहीं आई हैं। अगस्त में हर तारीख़ जाँच लें।";
export const APPLYING: readonly Calendar[] = [
  [
    "1 अगस्त 2027",
    "Common App खुलता है। यह एक ही फ़ॉर्म है जिसे सैकड़ों यूनिवर्सिटियाँ स्वीकार करती हैं।",
  ],
  [
    "अगस्त से अक्टूबर 2027",
    "ज़रूरत हो तो SAT दोबारा दें। College Board के मुताबिक टेस्ट 28 अगस्त, 18 सितंबर और 9 अक्टूबर को होने की उम्मीद है।",
  ],
  [
    "1 से 15 नवंबर 2027",
    "अर्ली डेडलाइनें। Early Decision में आप बँध जाते हैं: एडमिशन मिला, तो वहीं जाना होगा। जब तक परिवार को पता न हो कि वह कितना ख़र्च उठा सकता है, इस पर साइन न करें।",
  ],
  [
    "नवंबर 2027 से फ़रवरी 2028",
    "आर्थिक सहायता के फ़ॉर्म जमा करने का समय। कई यूनिवर्सिटियों में इसकी तारीख़ वही होती है जो एप्लिकेशन की है, इसलिए दोनों तारीख़ें लिख लें।",
  ],
  ["1 से 15 जनवरी 2028", "ज़्यादातर रेगुलर डेडलाइनें।"],
  ["मार्च 2028 के आख़िर में", "ज़्यादातर जवाब आ जाते हैं।"],
];
export const AFTER_YES: Calendar = [
  "ऑफ़र स्वीकार करते ही",
  "अपना I-20 माँगें, जो वीज़ा के लिए ज़रूरी फ़ॉर्म है, और इंटरव्यू बुक करें।",
];
export const YOUR_MIDNIGHT: Block = {
  p: "Common App पर डेडलाइन आपके यहाँ के समय से रात 11:59 बजे ख़त्म होती है, कॉलेज के शहर के समय से नहीं। आर्थिक सहायता के फ़ॉर्म में नियम अलग हो सकता है, इसलिए हर एक को अलग से देख लें।",
};

/* ---------- तारीख़ें: फ़ॉल 2027 के लिए जो अब भी खुली हैं ---------- */

export const STILL_OPEN: Block = {
  p: "फ़ॉल 2027 के लिए अब भी समय है, लेकिन हर जगह नहीं। ये यूनिवर्सिटियाँ नए साल के बाद भी फ़र्स्ट ईयर के लिए अंतरराष्ट्रीय स्टूडेंट्स की एप्लिकेशन लेती हैं। शुरू करने से पहले तारीख़ यूनिवर्सिटी के अपने पेज पर देख लें, क्योंकि Common App जैसी वेबसाइटों की लिस्टें अंतरराष्ट्रीय स्टूडेंट्स के मामले में ग़लत हो सकती हैं।",
};
export const LATE: readonly List[] = [
  { text: "Bates: 10 जनवरी, और अप्लाई करना फ़्री है।", until: "2027-01-10" },
  {
    text: "Grinnell, Macalester और Oberlin: 15 जनवरी, और अप्लाई करना फ़्री है। Grinnell और Oberlin को आर्थिक सहायता का फ़ॉर्म भी उसी दिन चाहिए, और Macalester को 22 जनवरी तक। इनके अपने फ़्री फ़ॉर्म भरें, CSS Profile का इंतज़ार न करें।",
    until: "2027-01-15",
  },
  {
    text: "[Wooster](https://wooster.edu/admissions/financial-aid/international-students): 15 फ़रवरी, और अप्लाई करना फ़्री है। यह ऐसे परिवार ढूँढती है जो 40% से 50% ख़र्च उठा सकें।",
    until: "2027-02-15",
  },
  {
    text: "[Michigan State](https://admissions.msu.edu/apply/international): 1 अप्रैल, या जल्दी जवाब चाहिए तो 1 फ़रवरी।",
    until: "2027-04-01",
  },
  {
    text: "[Roanoke College](https://www.roanoke.edu/admissions/international_student_admissions/international_dates_and_deadlines): 15 अप्रैल, और अप्लाई करना फ़्री है।",
    until: "2027-04-15",
  },
  {
    text: "[University of Houston](https://www.uh.edu/undergraduate-admissions/apply/international/international-freshman/): 3 मई, और डॉक्यूमेंट 10 मई तक। फ़ीस $90 है।",
    until: "2027-05-03",
  },
  "[Iowa State](https://www.iastate.edu/admission-and-aid/admissions/international-students): कोई तय डेडलाइन नहीं, लेकिन इसे ऐसा बैंक स्टेटमेंट चाहिए जिसमें कम से कम $49,300 हों।",
];

/* ---------- वीज़ा ---------- */

export const DEPOSIT =
  "सीट पक्की करने के लिए डिपॉज़िट भरने से पहले पूछ लें कि वीज़ा नामंज़ूर होने पर वह वापस मिलेगा या नहीं।";
export const VISA_FEES: Block = {
  p: "ऑफ़र स्वीकार करने के बाद यूनिवर्सिटी जाँचती है कि आप ख़र्च उठा सकते हैं, और फिर I-20 नाम का फ़ॉर्म भेजती है। इसके बाद अमेरिकी सरकार की दो फ़ीस भरनी होती हैं: [SEVIS के लिए $350](https://www.ice.gov/sevis/i901), जो स्टूडेंट्स के रिकॉर्ड का सिस्टम है, और [वीज़ा के लिए $185](https://www.ecfr.gov/current/title-22/chapter-I/subchapter-C/part-22/section-22.1)। 2025 के एक कानून के तहत वीज़ा जारी होने पर कम से कम $250 की एक और फ़ीस है। ख़बर है कि कुछ अमेरिकी वाणिज्य दूतावासों (consulates) ने [इसे लेना शुरू कर दिया है](https://www.bu.edu/isso/2026/05/19/visa-integrity-fee/), इसलिए यह रकम तैयार रखें।",
};
export const APPLY_SOON =
  "**I-20 मिलते ही वीज़ा के लिए अप्लाई करें।** अमेरिकी विदेश विभाग ने दिसंबर 2026 में साइन हुए एक आदेश की वजह से [ज़्यादा इंतज़ार की चेतावनी दी है](https://thepienews.com/us-state-department-warns-of-longer-visa-processing-times/)।";
export const SOCIAL_MEDIA =
  "**आपका सोशल मीडिया भी देखा जाता है।** आवेदकों से उन अकाउंट्स की जानकारी माँगी जाती है जो उन्होंने पिछले पाँच साल में इस्तेमाल किए हैं, और [उन्हें पब्लिक करने को कहा जाता है](https://iss.washington.edu/screening-and-vetting-for-visa-applicants/)।";
export const FOUR_YEARS =
  "**आप कहीं पढ़ सकते हैं कि स्टूडेंट्स सिर्फ़ चार साल रह सकते हैं।** वह नियम कभी लागू नहीं हुआ। अमेरिका की एक अदालत ने [नवंबर 2026 में उसे रद्द कर दिया](https://www.nafsa.org/legal-defense-DS), और अमेरिकी सरकार अब भी अपील कर सकती है। इसलिए सफ़र से पहले अपनी यूनिवर्सिटी से पूछ लें।";

/* ---------- मदद ---------- */

export const AGENTS: readonly Block[] = [
  {
    p: "एजेंटों से सावधान रहें। [अमेरिकी सरकार कहती है](https://studyinthestates.dhs.gov/students/get-started/what-is-a-commission-based-recruiter) कि स्टूडेंट वीज़ा के लिए एजेंट की ज़रूरत नहीं है। ऐसे किसी भी व्यक्ति से दूर रहें जो:",
  },
  {
    list: [
      "कहे कि वह आपका एडमिशन करवा सकता है। एडमिशन के फ़ैसले पर किसी एजेंट का असर नहीं होता।",
      "आपका एसे लिखने या आपके लिए कोई डॉक्यूमेंट बनाने की पेशकश करे। एक नकली काग़ज़ की वजह से यह वीज़ा भी हाथ से जा सकता है और आगे के वीज़ा भी।",
      "आपका I-20 अपने पास रखना चाहे, या यूनिवर्सिटी को आपके ईमेल एड्रेस की जगह अपना एड्रेस दे।",
    ],
  },
];
export const CHECK_THE_COLLEGE: Block = {
  p: "किसी कॉलेज को पैसे भेजने से पहले दो बातें जाँच लें: कि उसे [मान्यता (accreditation) मिली हुई है](https://ope.ed.gov/dapip/), और कि उसे [अंतरराष्ट्रीय स्टूडेंट्स को एडमिशन देने की इजाज़त है](https://studyinthestates.dhs.gov/school-search)।",
};
export const CLOSING: readonly Block[] = [
  {
    p: "यह सब एक साथ करना ज़रूरी नहीं है, और अकेले करना भी ज़रूरी नहीं है। अगर यहाँ कुछ साफ़ नहीं है या पुराना हो गया है, तो [हमें बताएँ](/contact), ताकि हम उसे ठीक कर सकें।",
  },
  { test: "फ़्री प्रैक्टिस टेस्ट दें" },
];
export const FREE_TEST_BUTTON: Block = { test: "फ़्री प्रैक्टिस टेस्ट दें" };
