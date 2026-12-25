// The picture a shared link shows, for each country page, admissions guide and state page (founder's pick of three,
// 2026-12-25: "B, real scores"): the page's name beside three scores it holds. scripts/design/share-pictures.mts
// draws them into public/site/share/. Every number is looked up in the page's own lists, and is part of the
// picture's file name: change one and share.test.ts asks for the pictures to be drawn again, under a new
// address, so the apps that keep a copy of a link's picture fetch the new one.
import { SHARE_PICTURE, type SharePicture } from "@/components/site/meta";
import { countryAt } from "./countries";
import type { Lang } from "./countries/languages";
import { guideAt } from "./guides";
import { CHANCES } from "./guides/chances";
import { GUIDE_PAGE } from "./guides/words";
import { STATES } from "./states";

type Words = Partial<Record<Lang, string>> & { en: string };
export type ShareCard = {
  title: string;
  rows: readonly { name: string; about: string; score: string }[];
  /** What the numbers are. */
  note: string;
};

/** Raise it when the drawing itself changes. */
const DRAWING = 1;

/** `at` and `name` are the program's in the country's English list; `as` is how the picture says its name. */
type Row = { at: string; name: string; as: Words; about: Words };
const KFUPM: Row = {
  at: "King Fahd (KFUPM)",
  name: "SAT admission",
  as: { en: "King Fahd" },
  about: { en: "Saudi Arabia", fr: "Arabie saoudite", ar: "السعودية" },
};
const BOCCONI: Row = {
  at: "Bocconi",
  name: "Economics and business",
  as: { en: "Bocconi" },
  about: { en: "Business, Italy", fr: "Gestion, Italie", ar: "إدارة الأعمال، إيطاليا" },
};
/** Beirut's minimums are for early admission only: it publishes none for regular admission. */
const beirut = (name: string, fr: string, ar?: string): Row => ({
  at: "American University of Beirut",
  name,
  as: { en: "AU Beirut" },
  about: {
    en: `${name}, early admission`,
    fr: `${fr}, admission anticipée`,
    ar: ar && `${ar}، القبول المبكر`,
  },
});
const iba = (name: string, ur: string): Row => ({
  at: "IBA Karachi",
  name,
  as: { en: name, ur },
  about: { en: "IBA Karachi", ur: "IBA کراچی" },
});
const kensap = (at: string, students: number): Row => ({
  at,
  name: `${students} students from Kenya`,
  as: { en: at },
  about: { en: `${students} students from Kenya` },
});

const LEAST: Words = {
  en: "The minimum SAT score each one publishes",
  fr: "Le score minimum au SAT que chacune publie",
  hi: "हर यूनिवर्सिटी का अपना बताया हुआ न्यूनतम SAT स्कोर",
  ar: "الحد الأدنى لدرجة SAT كما تنشره كل جهة",
};

const COUNTRY_CARDS: Record<string, { rows: readonly Row[]; note: Words }> = {
  india: {
    rows: [
      {
        at: "BML Munjal",
        name: "Law, for full tuition",
        as: { en: "BML Munjal" },
        about: { en: "Law, for full tuition", hi: "लॉ, पूरी ट्यूशन फ़ीस की स्कॉलरशिप" },
      },
      {
        at: "Krea",
        name: "Without its own test",
        as: { en: "Krea" },
        about: { en: "Without its own test", hi: "यूनिवर्सिटी के अपने टेस्ट के बिना" },
      },
      {
        at: "O.P. Jindal",
        name: "BBA, B.Com. and finance",
        as: { en: "O.P. Jindal" },
        about: { en: "BBA, B.Com. and finance", hi: "BBA, B.Com. और फ़ाइनेंस" },
      },
    ],
    note: LEAST,
  },
  pakistan: {
    rows: [
      iba("BBA", "بی بی اے"),
      iba("Economics", "اکنامکس"),
      iba("Computer Science", "کمپیوٹر سائنس"),
    ],
    note: {
      en: "The lowest SAT total it took for direct admission, first round, Fall 2026",
      ur: "وہ سب سے کم SAT ٹوٹل جس پر خزاں 2026 کے پہلے راؤنڈ میں براہِ راست داخلہ ملا",
    },
  },
  bangladesh: {
    rows: [
      {
        at: "United International (UIU)",
        name: "Straight to the interview",
        as: { en: "UIU" },
        about: { en: "Straight to the interview", bn: "সরাসরি ইন্টারভিউ" },
      },
      {
        at: "Independent (IUB)",
        name: "Without the admission test",
        as: { en: "IUB" },
        about: { en: "Without the admission test", bn: "ভর্তি পরীক্ষা ছাড়া" },
      },
    ],
    note: {
      en: "The SAT total each one names for skipping its admission test",
      bn: "ভর্তি পরীক্ষা বাদ দিতে মোট যত SAT স্কোর লাগবে",
    },
  },
  egypt: {
    rows: [
      {
        at: "Onsi Sawiris Scholarship",
        name: "Full cost at Harvard, Stanford, Chicago, Penn or MIT",
        as: { en: "Onsi Sawiris", ar: "أنسي ساويرس" },
        about: { en: "Full scholarship to the U.S.", ar: "منحة كاملة في أمريكا" },
      },
      KFUPM,
      {
        at: "American University in Cairo",
        name: "With the American Diploma",
        as: { en: "AUC" },
        about: { en: "With the American Diploma", ar: "بالدبلومة الأمريكية" },
      },
    ],
    note: LEAST,
  },
  // The three share one list on their pages, so each picture shows a different part of it.
  morocco: { rows: [KFUPM, beirut("Engineering", "Ingénierie"), BOCCONI], note: LEAST },
  algeria: { rows: [KFUPM, beirut("Business", "Gestion"), BOCCONI], note: LEAST },
  tunisia: { rows: [KFUPM, beirut("Nursing", "Soins infirmiers"), BOCCONI], note: LEAST },
  kenya: {
    rows: [kensap("MIT", 6), kensap("Harvard", 32), kensap("Yale", 20)],
    note: {
      en: "The average SAT of the students each one admitted. Counts from Kenya: KenSAP, since 2004",
    },
  },
};

/** One that is hard to get into, one in the middle, one that admits many: a guide's table has all of them. */
const GUIDE_CARDS: Record<string, readonly string[]> = {
  india: ["Cornell", "Case Western Reserve", "Texas A&M"],
  pakistan: ["Brown", "Rochester", "Knox"],
  bangladesh: ["Vassar", "Case Western Reserve", "Knox"],
  egypt: ["Cornell", "Rochester", "Michigan State"],
  morocco: ["Bowdoin", "Rochester", "Texas A&M"],
  algeria: ["Brown", "Case Western Reserve", "Knox"],
  tunisia: ["Vassar", "Rochester", "Knox"],
  kenya: ["Bowdoin", "Case Western Reserve", "Knox"],
};
const GUIDE_NOTE: Record<Lang, string> = {
  en: "Half of the first-year students who sent a score were between these numbers. Aid is for the international students who receive it",
  fr: "La moitié des étudiants de première année qui ont envoyé un score se situe entre ces deux nombres. L'aide concerne les étudiants étrangers qui en reçoivent",
  bn: "প্রথম বর্ষের যেসব শিক্ষার্থী স্কোর পাঠিয়েছে, তাদের অর্ধেকের স্কোর এই দুই সংখ্যার মধ্যে। সহায়তার হিসাব সেই আন্তর্জাতিক শিক্ষার্থীদের, যারা তা পায়",
  ur: "پہلے سال کے جن طلبہ نے اسکور بھیجا، ان میں سے آدھے کا اسکور ان دو نمبروں کے درمیان تھا۔ امداد کے اعداد ان بین الاقوامی طلبہ کے ہیں جنہیں یہ ملتی ہے",
  hi: "फ़र्स्ट ईयर के जिन स्टूडेंट्स ने स्कोर भेजा, उनमें से आधे का स्कोर इन दो नंबरों के बीच था। सहायता के आँकड़े उन अंतरराष्ट्रीय स्टूडेंट्स के हैं जिन्हें यह मिलती है",
  ar: "نصف طلاب السنة الأولى الذين أرسلوا درجاتهم حصلوا على درجة بين هذين الرقمين. وأرقام الدعم للطلاب الدوليين الذين يحصلون عليه",
};
const AID: Record<Lang, (dollars: string) => string> = {
  en: (d) => `Average aid: ${d} a year`,
  fr: (d) => `Aide moyenne\u00a0: ${d} par an`,
  bn: (d) => `গড় সহায়তা: বছরে ${d}`,
  ur: (d) => `اوسط امداد: سالانہ ${d}`,
  hi: (d) => `औसत सहायता: सालाना ${d}`,
  ar: (d) => `متوسط الدعم: ${d} سنويًا`,
};

export function countryCard(slug: string, lang: Lang): ShareCard | undefined {
  const country = countryAt(slug);
  const page = country?.[lang];
  const card = COUNTRY_CARDS[slug];
  if (!country || !page || !card) return undefined;
  return {
    title: page.headline,
    note: card.note[lang] ?? card.note.en,
    rows: card.rows.map((r) => {
      const p = country.en.home?.programs.find((x) => x.at === r.at && x.name === r.name);
      const score = p?.least ?? p?.cut ?? p?.average;
      if (!score) throw new Error(`${slug}: no score for ${r.at}, ${r.name}`);
      return {
        name: r.as[lang] ?? r.as.en,
        about: r.about[lang] ?? r.about.en,
        score: String(score),
      };
    }),
  };
}

export function guideCard(slug: string, lang: Lang): ShareCard | undefined {
  const guide = guideAt(slug, lang);
  const names = GUIDE_CARDS[slug];
  if (!guide || !names) return undefined;
  return {
    title: guide.headline,
    note: GUIDE_NOTE[lang],
    rows: names.map((at) => {
      const c = CHANCES.find((x) => x.at === at);
      if (!c) throw new Error(`${slug}: ${at} is not in the guides' table`);
      return {
        name: at,
        about: AID[lang](GUIDE_PAGE[lang].dollars(c.average)),
        score: c.sat,
      };
    }),
  };
}

/** The two scholarships' scores for the next class to graduate, and the hardest of its universities to get into. */
export function stateCard(slug: string): ShareCard | undefined {
  const state = STATES.find((s) => s.facts.slug === slug);
  if (!state) return undefined;
  const { awards, colleges } = state.facts;
  const [top] = colleges;
  return {
    title: state.headline,
    note: `Scholarship scores for the class of 2027, and the middle half of the students admitted to the ${top.name} for 2026`,
    rows: [
      ...awards.map((a) => ({
        name: a.name,
        about: `Pays ${a.share} of tuition`,
        score: String(a.needs[2027]),
      })),
      { name: top.name, about: "Admitted students", score: `${top.from}–${top.to}` },
    ],
  };
}

type ShareKind = "country" | "guide" | "state";
/** A short name for what a card says (FNV-1a), so a picture never keeps an address its words have left. */
function stamp(card: ShareCard): string {
  let h = 0x811c9dc5;
  for (const ch of JSON.stringify([DRAWING, card]))
    h = Math.imul(h ^ ch.codePointAt(0)!, 0x01000193) >>> 0;
  return h.toString(36);
}
export const shareFile = (kind: ShareKind, slug: string, lang: Lang, card: ShareCard) =>
  `${slug}${kind === "country" ? "" : `-${kind}`}-${lang}-${stamp(card)}.jpg`;

/** The picture's address, size and words for a screen reader, as pageMeta wants them. */
export function sharePicture(kind: ShareKind, slug: string, lang: Lang): SharePicture {
  const card =
    kind === "state" ? stateCard(slug) : (kind === "guide" ? guideCard : countryCard)(slug, lang);
  if (!card) return SHARE_PICTURE;
  const rows = card.rows.map((r) => `${r.name}, ${r.about}: ${r.score}`);
  return {
    ...SHARE_PICTURE,
    url: `/site/share/${shareFile(kind, slug, lang, card)}`,
    // the marks that keep a number left to right have no work to do here
    alt: `${[card.title, ...rows].join(". ")}.`.replace(/[\u2066\u2069]/g, ""),
  };
}
