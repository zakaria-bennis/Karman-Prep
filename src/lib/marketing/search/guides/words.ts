// The words of a guide's page around the guide itself, and how each language writes its numbers and dates.
import { finished, LANGUAGES, type GuideLang, type Lang } from "../countries/languages";

const number = (locale: string) => (n: number) => n.toLocaleString(locale);
/** From the date's own parts: no time zone can move it. */
const day = (locale: string) => (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { dateStyle: "long", timeZone: "UTC" });

const enNumber = number("en-US");
/** The narrow space French numbers come with closes up in our letters, so it is a full one. */
const frNumber = (n: number) => number("fr-FR")(n).replace(/\s/g, "\u00a0");

const EN = {
  parts: "In this guide",
  columns: [
    "University",
    "International students admitted",
    "SAT",
    "Aid to international students, a year",
  ],
  aid: "Aid",
  /** A rate and an SAT range, printed as chances.ts writes them. */
  rate: (rate: string) => rate,
  sat: (range: string) => range,
  of: (some: number, all: number) => `${enNumber(some)} of ${enNumber(all)}`,
  dollars: (n: number) => `$${enNumber(n)}`,
  average: "on average",
  students: (n: number) => `for ${enNumber(n)} students`,
  written: (iso: string) => `Written by Karman Prep. Last updated ${day("en-US")(iso)}.`,
  /** The founder read the English guides and gave the name (2026-12-25), so the others say which one was checked. */
  checked: (name: string) => `Checked by ${name}, founder.`,
};

const FR: typeof EN = {
  parts: "Dans ce guide",
  columns: [
    "Université",
    "Étudiants étrangers admis",
    "SAT",
    "Aide aux étudiants étrangers, par an",
  ],
  aid: "Aide",
  rate: (rate) => rate.replace(".", ",").replace("%", "\u00a0%"),
  sat: (range) => range.replace("Reading", "Lecture").replace("Math", "maths"),
  of: (some, all) => `${frNumber(some)} sur ${frNumber(all)}`,
  dollars: (n) => `${frNumber(n)}\u00a0$`,
  average: "en moyenne",
  students: (n) => `pour ${frNumber(n)} étudiants`,
  written: (iso) => `Écrit par Karman Prep. Dernière mise à jour : ${day("fr-FR")(iso)}.`,
  checked: (name) => `Version anglaise vérifiée par ${name}, fondateur.`,
};

/** The four below print numbers as English does, digits and commas. */
const inWords = (lang: Lang, iso: string) => day(LANGUAGES[lang].locale)(iso);
/** The SAT's two sections keep their English names, as the test prints them. */
const alike = { rate: EN.rate, sat: EN.sat, dollars: EN.dollars };

const BN: typeof EN = {
  ...alike,
  parts: "এই গাইডে যা আছে",
  columns: [
    "বিশ্ববিদ্যালয়",
    "আন্তর্জাতিক শিক্ষার্থী ভর্তির হার",
    "SAT",
    "আন্তর্জাতিক শিক্ষার্থীদের আর্থিক সহায়তা, বছরে",
  ],
  aid: "আর্থিক সহায়তা",
  of: (some, all) => `${enNumber(all)} জনে ${enNumber(some)} জন`,
  average: "গড়ে",
  students: (n) => `${enNumber(n)} জন শিক্ষার্থী পেয়েছে`,
  written: (iso) => `লিখেছে Karman Prep। সর্বশেষ হালনাগাদ: ${inWords("bn", iso)}।`,
  checked: (name) => `ইংরেজি সংস্করণ যাচাই: ${name}, প্রতিষ্ঠাতা।`,
};

const UR: typeof EN = {
  ...alike,
  parts: "اس گائیڈ میں",
  columns: [
    "یونیورسٹی",
    "بین الاقوامی طلبہ کو داخلہ",
    "SAT",
    "بین الاقوامی طلبہ کے لیے مالی امداد، سالانہ",
  ],
  aid: "مالی امداد",
  of: (some, all) => `${enNumber(all)} میں سے ${enNumber(some)}`,
  average: "اوسطاً",
  students: (n) => `${enNumber(n)} طلبہ کے لیے`,
  written: (iso) => `تحریر: Karman Prep۔ آخری بار اپ ڈیٹ: ${inWords("ur", iso)}۔`,
  checked: (name) => `انگریزی ورژن کی جانچ: ${name}، بانی۔`,
};

const HI: typeof EN = {
  ...alike,
  parts: "इस गाइड में",
  columns: [
    "यूनिवर्सिटी",
    "अंतरराष्ट्रीय स्टूडेंट्स को एडमिशन",
    "SAT",
    "अंतरराष्ट्रीय स्टूडेंट्स को आर्थिक सहायता, सालाना",
  ],
  aid: "आर्थिक सहायता",
  of: (some, all) => `${enNumber(all)} में से ${enNumber(some)}`,
  average: "औसतन",
  students: (n) => `${enNumber(n)} स्टूडेंट्स को`,
  written: (iso) => `लेखक: Karman Prep। आख़िरी अपडेट: ${inWords("hi", iso)}।`,
  checked: (name) => `अंग्रेज़ी वर्शन की जाँच: ${name}, संस्थापक।`,
};

const AR: typeof EN = {
  ...alike,
  parts: "في هذا الدليل",
  columns: ["الجامعة", "نسبة قبول الطلاب الدوليين", "SAT", "الدعم المالي للطلاب الدوليين سنويًا"],
  aid: "الدعم المالي",
  of: (some, all) => `${enNumber(some)} من ${enNumber(all)}`,
  average: "في المتوسط",
  students: (n) => `عدد المستفيدين: ${enNumber(n)}`,
  written: (iso) => `إعداد: Karman Prep. آخر تحديث: ${inWords("ar", iso)}.`,
  checked: (name) => `راجع النسخة الإنجليزية: ${name}، المؤسس.`,
};

const WRITTEN: Record<GuideLang, typeof EN> = { en: EN, fr: FR, bn: BN, ur: UR, hi: HI, ar: AR };
export const GUIDE_PAGE = Object.fromEntries(
  Object.entries(WRITTEN).map(([lang, words]) => [lang, finished(lang as Lang, words)])
) as typeof WRITTEN;
