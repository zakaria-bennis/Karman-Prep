// The picture a shared link shows, for each country page, admissions guide and state page (founder's pick of three,
// 2026-12-25: "B, real scores"): the page's name beside three scores it holds. scripts/design/share-pictures.mts
// draws them into public/site/share/. Every number is looked up in the page's own lists, and is part of the
// picture's file name: change one and share.test.ts asks for the pictures to be drawn again, under a new
// address, so the apps that keep a copy of a link's picture fetch the new one.
import { SHARE_PICTURE, type SharePicture } from "@/components/site/meta";
import { BUILT_COUNTRIES } from "./countries";
import { isGuideLang, type GuideLang, type Lang } from "./countries/languages";
import { guideAt } from "./guides";
import { CHANCES } from "./guides/chances";
import { GUIDE_PAGE } from "./guides/words";
import { BUILT_STATES } from "./states";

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

/** A row that is not a score in a list: a number the page says in a sentence, looked up there (`said` must be on
 *  the English page, or no picture is drawn). South Korea's only: no Korean university prints an SAT score. */
type Fact = { said: RegExp; score: string; as: Words; about: Words };
const FACT_CARDS: Record<string, { rows: readonly Fact[]; note: Words }> = {
  "south-korea": {
    rows: [
      {
        said: /Reading and Writing score of 510 or higher is one of the proofs of English/,
        score: "510",
        as: { en: "Utah Asia Campus", ko: "유타대 아시아캠퍼스" },
        about: { en: "Reading and Writing, as proof of English", ko: "읽기·쓰기, 영어 능력 증빙" },
      },
      {
        said: /listed 32 test centers in South Korea for March 2027/,
        score: "32",
        as: { en: "Test centers", ko: "시험장" },
        about: { en: "Listed for March 2027", ko: "2027년 3월 시험 기준" },
      },
      {
        said: /At 5 centers the SAT costs \$135/,
        score: "$135",
        as: { en: "At 5 of them", ko: "그중 5곳" },
        about: { en: "The fee, $24 more", ko: "응시료, 24달러 더" },
      },
    ],
    note: {
      en: "No Korean university prints an SAT score to get in. These are numbers a student in Korea does meet",
      ko: "한국 대학은 합격 SAT 점수를 공개하지 않아요. 한국에서 SAT를 볼 때 실제로 만나는 숫자예요",
    },
  },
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
  // Each is a floor. Torino's rule is by section, so its row says so beside the total.
  italy: {
    rows: [
      {
        at: "Politecnico di Torino",
        name: "Engineering: 700 in each section",
        as: { en: "Politecnico di Torino" },
        about: { en: "700 in each section", it: "700 in ciascuna sezione" },
      },
      {
        at: "Luiss",
        name: "On a passport from outside the EU and Schengen",
        as: { en: "Luiss" },
        about: { en: "Citizens from outside the EU", it: "Cittadini di paesi fuori dall'UE" },
      },
      {
        at: "Bocconi",
        name: "Every Bachelor and Law program",
        as: { en: "Bocconi" },
        about: { en: "Every Bachelor program", it: "Tutte le lauree triennali" },
      },
    ],
    note: {
      en: "The lowest SAT total each one considers. A floor, not the score that gets you in",
      it: "Il totale SAT più basso che ciascuna considera. Una soglia di accesso, non il punteggio con cui si entra",
    },
  },
  // Each carries its year: NEU's is for 2027, the other two had printed nothing for 2027.
  vietnam: {
    rows: [
      {
        at: "FTU",
        name: "Foreign Trade University, 2026 entry",
        as: { en: "FTU" },
        about: { en: "2026, with a language certificate", vi: "2026, kèm chứng chỉ ngoại ngữ" },
      },
      {
        at: "NEU",
        name: "National Economics University, 2027 entry",
        as: { en: "NEU" },
        about: { en: "The floor for 2027", vi: "Điểm sàn năm 2027" },
      },
      {
        at: "VNU-IS",
        name: "VNU International School, 2026 entry, one program",
        as: { en: "VNU-IS" },
        about: { en: "2026, one program", vi: "2026, một chương trình" },
      },
    ],
    note: {
      en: "The minimum SAT score to apply, in the year shown. A floor, not a cutoff",
      vi: "Mức SAT tối thiểu để nộp hồ sơ, theo năm ghi bên cạnh. Điểm sàn, không phải điểm chuẩn",
    },
  },
  // Each is for an applicant with a U.S. diploma, and counts only beside AP exams: the note says so.
  "united-kingdom": {
    rows: [
      {
        at: "Cambridge",
        name: "Sciences and Economics: 750 in Math",
        as: { en: "Cambridge" },
        about: { en: "Sciences and Economics" },
      },
      {
        at: "Imperial",
        name: "With three AP exams",
        as: { en: "Imperial" },
        about: { en: "With three AP exams" },
      },
      {
        at: "Edinburgh",
        name: "650 in Reading and Writing, 620 in Math",
        as: { en: "Edinburgh" },
        about: { en: "With two AP exams" },
      },
    ],
    note: {
      en: "The minimum SAT each one prints for applicants with a U.S. diploma. It counts only beside AP exams",
    },
  },
  // Each is a floor on the international route, and the picture says whose route it is: a Turkish citizen at a
  // high school in Turkey enters by YKS. Koç's by-college numbers are left off: its list is from 2024.
  turkey: {
    rows: [
      {
        at: "Boğaziçi",
        name: "Engineering: with 700 in Math",
        as: { en: "Boğaziçi" },
        about: { en: "Engineering, with 700 in Math", tr: "Mühendislik, Math 700 ile" },
      },
      {
        at: "METU",
        name: "Every program (2024 list)",
        as: { en: "METU", tr: "ODTÜ" },
        about: { en: "Its list of 2024", tr: "2024 listesi" },
      },
      {
        at: "Sabancı",
        name: "Every program",
        as: { en: "Sabancı" },
        about: { en: "Every program", tr: "Tüm programlar" },
      },
    ],
    note: {
      en: "The minimum SAT total on the international route, for students from abroad. A floor, not a cutoff",
      tr: "Yurt dışından öğrenci kabulünde asgari SAT toplam puanı. Bir alt sınırdır, taban puan değil",
    },
  },
  // HKU's highest and lowest numbers and the one most programs carry. Each stands beside a set of AP exams on
  // HKU's page, and is an expected lower boundary: the note says so.
  china: {
    rows: [
      {
        at: "HKU",
        name: "International Business and Global Management",
        as: { en: "HKU", zh: "香港大学" },
        about: { en: "International Business", zh: "国际商业及环球管理" },
      },
      {
        at: "HKU",
        name: "Medicine (MBBS)",
        as: { en: "HKU", zh: "香港大学" },
        about: { en: "Medicine (MBBS)", zh: "医学（MBBS）" },
      },
      {
        at: "HKU",
        name: "Arts; Architectural Studies; Nursing",
        as: { en: "HKU", zh: "香港大学" },
        about: { en: "Arts, Architecture, Nursing", zh: "文学、建筑学、护理学" },
      },
    ],
    note: {
      en: "The SAT score HKU prints beside AP exams for 2027. An expected lower boundary, not a cutoff",
      zh: "HKU 为 2027 年入学列在 AP 成绩旁的 SAT 分数。是预期下限，不是录取分数线",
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
const GUIDE_NOTE: Record<GuideLang, string> = {
  en: "Half of the first-year students who sent a score were between these numbers. Aid is for the international students who receive it",
  fr: "La moitié des étudiants de première année qui ont envoyé un score se situe entre ces deux nombres. L'aide concerne les étudiants étrangers qui en reçoivent",
  bn: "প্রথম বর্ষের যেসব শিক্ষার্থী স্কোর পাঠিয়েছে, তাদের অর্ধেকের স্কোর এই দুই সংখ্যার মধ্যে। সহায়তার হিসাব সেই আন্তর্জাতিক শিক্ষার্থীদের, যারা তা পায়",
  ur: "پہلے سال کے جن طلبہ نے اسکور بھیجا، ان میں سے آدھے کا اسکور ان دو نمبروں کے درمیان تھا۔ امداد کے اعداد ان بین الاقوامی طلبہ کے ہیں جنہیں یہ ملتی ہے",
  hi: "फ़र्स्ट ईयर के जिन स्टूडेंट्स ने स्कोर भेजा, उनमें से आधे का स्कोर इन दो नंबरों के बीच था। सहायता के आँकड़े उन अंतरराष्ट्रीय स्टूडेंट्स के हैं जिन्हें यह मिलती है",
  ar: "نصف طلاب السنة الأولى الذين أرسلوا درجاتهم حصلوا على درجة بين هذين الرقمين. وأرقام الدعم للطلاب الدوليين الذين يحصلون عليه",
};
const AID: Record<GuideLang, (dollars: string) => string> = {
  en: (d) => `Average aid: ${d} a year`,
  fr: (d) => `Aide moyenne\u00a0: ${d} par an`,
  bn: (d) => `গড় সহায়তা: বছরে ${d}`,
  ur: (d) => `اوسط امداد: سالانہ ${d}`,
  hi: (d) => `औसत सहायता: सालाना ${d}`,
  ar: (d) => `متوسط الدعم: ${d} سنويًا`,
};

export function countryCard(slug: string, lang: Lang): ShareCard | undefined {
  // a page that waits for the founder's yes has its picture ready too
  const country = BUILT_COUNTRIES.find((c) => c.slug === slug);
  const page = country?.[lang];
  const facts = FACT_CARDS[slug];
  if (country && page && facts) {
    const all = JSON.stringify(country.en);
    return {
      title: page.headline,
      note: facts.note[lang] ?? facts.note.en,
      rows: facts.rows.map((r) => {
        if (!r.said.test(all)) throw new Error(`${slug}: the page no longer says ${r.said}`);
        return { name: r.as[lang] ?? r.as.en, about: r.about[lang] ?? r.about.en, score: r.score };
      }),
    };
  }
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
  if (!guide || !names || !isGuideLang(lang)) return undefined;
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

/** What a state's page says at a glance, in the state's own words. */
export function stateCard(slug: string): ShareCard | undefined {
  const state = BUILT_STATES.find((s) => s.facts.slug === slug);
  if (!state) return undefined;
  return { title: state.headline, ...state.card };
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
