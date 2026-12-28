// The languages the country pages and the guides are written in: English, and for each country but Kenya the one
// its students study in (founder, 2026-12-25). Every page opens in English, with a switch at its top.
export type Lang = "en" | "fr" | "bn" | "ur" | "hi" | "ar" | "it" | "vi" | "tr" | "zh" | "ko";
export type OtherLang = Exclude<Lang, "en">;
/** Italy, Vietnam, Turkey, China and South Korea have a page and no admissions guide, so nothing of a guide is
 *  written in Italian, Vietnamese, Turkish, Chinese or Korean. When one is, take its language out of here and the
 *  compiler names every table to fill in. */
export type GuideLang = Exclude<Lang, "it" | "vi" | "tr" | "zh" | "ko">;
export const isGuideLang = (lang: Lang): lang is GuideLang =>
  lang !== "it" && lang !== "vi" && lang !== "tr" && lang !== "zh" && lang !== "ko";

type Language = {
  /** Its own name for itself, on the switch. */
  name: string;
  english: string;
  /** What a screen reader calls the switch. */
  label: string;
  /** How it writes a date. The digits are always 0 to 9, as the SAT and every university print them. */
  locale: string;
  /** Written from right to left. */
  rtl?: true;
  /** A morning hour on a clock. Every College Board deadline ends in the morning in these countries, but in
   *  China, where it ends just after noon and the clock runs to 24. */
  morning: (time: string) => string;
  /** What stands between a day and its hour, where it isn't a comma and a space (Chinese, Korean). */
  dayThen?: string;
  /** An hour after noon, where the language does not write a clock to 24. In Korea every College Board deadline
   *  ends in the early afternoon. */
  afternoon?: (time: string) => string;
};

export const LANGUAGES: Record<Lang, Language> = {
  en: {
    name: "English",
    english: "English",
    label: "Language",
    locale: "en-US",
    morning: (t) => `${t} a.m.`,
  },
  fr: {
    name: "Français",
    english: "French",
    label: "Langue",
    locale: "fr-FR",
    morning: (t) => t.replace(":", " h "),
  },
  bn: {
    name: "বাংলা",
    english: "Bangla",
    label: "ভাষা",
    locale: "bn-BD-u-nu-latn",
    morning: (t) => `সকাল ${t}`,
  },
  ur: {
    name: "اردو",
    english: "Urdu",
    label: "زبان",
    locale: "ur-PK-u-nu-latn",
    rtl: true,
    morning: (t) => `صبح ${t} بجے`,
  },
  hi: {
    name: "हिन्दी",
    english: "Hindi",
    label: "भाषा",
    locale: "hi-IN-u-nu-latn",
    morning: (t) => `सुबह ${t} बजे`,
  },
  ar: {
    name: "العربية",
    english: "Arabic",
    label: "اللغة",
    locale: "ar-EG-u-nu-latn",
    rtl: true,
    morning: (t) => `${t} صباحًا`,
  },
  it: {
    name: "Italiano",
    english: "Italian",
    label: "Lingua",
    locale: "it-IT",
    morning: (t) => `ore ${t}`,
  },
  vi: {
    name: "Tiếng Việt",
    english: "Vietnamese",
    label: "Ngôn ngữ",
    locale: "vi-VN",
    morning: (t) => `${t} sáng`,
  },
  tr: {
    name: "Türkçe",
    english: "Turkish",
    label: "Dil",
    locale: "tr-TR",
    // "saat 07.59": two digits and a point, as Turkish writes a clock
    morning: (t) => `saat ${t.padStart(5, "0").replace(":", ".")}`,
  },
  // Simplified Chinese, as the mainland writes it. Hong Kong and Macau read traditional characters: that would
  // be another page (docs/search/china.md).
  zh: {
    name: "简体中文",
    english: "Chinese",
    label: "语言",
    locale: "zh-CN",
    morning: (t) => `上午 ${t}`,
    dayThen: " ",
  },
  ko: {
    name: "한국어",
    english: "Korean",
    label: "언어",
    locale: "ko-KR",
    // "2월 20일 오후 1:59": no comma between the day and the hour
    morning: (t) => `오전 ${t}`,
    afternoon: (t) => `오후 ${t}`,
    dayThen: " ",
  },
};

export const OTHER_LANGS = (Object.keys(LANGUAGES) as Lang[]).filter(
  (l): l is OtherLang => l !== "en"
);
export const isLang = (code: string): code is Lang => Object.hasOwn(LANGUAGES, code);

/** What a part of the page says about its own language, for the browser and a screen reader. */
export const spokenIn = (lang: Lang) => ({
  lang,
  dir: LANGUAGES[lang].rtl ? ("rtl" as const) : undefined,
});

/** French keeps a space before : ; ? ! % $ and inside « », and between thousands. A line must never break
 *  there, so each one is made a space that cannot break. */
export const keepTogether = (text: string) =>
  text
    .replace(/ (?=[:;?!%$»])/g, "\u00a0")
    .replace(/« /g, "«\u00a0")
    .replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u00a0");

/** Inside a line that runs right to left, "1470–1540" turns into 1540–1470 and "$9,500" into 9,500$. Each number
 *  is closed off in its own left-to-right run. Links and names with a digit in them (I-20) are left alone. */
const NUMBERS = /\]\([^)]*\)|https?:\S+|[A-Za-z][\w@.&-]*|\$?\d(?:[\d,.:–-]*\d)?[%+]?/g;
export const numbersLeftToRight = (text: string) =>
  text.replace(NUMBERS, (run) => (/^[$\d]/.test(run) ? `\u2066${run}\u2069` : run));

const finish = (lang: Lang): ((text: string) => string) | null =>
  lang === "fr" ? keepTogether : LANGUAGES[lang].rtl ? numbersLeftToRight : null;

/** The last touch on everything written in a language, once, where the pages are listed: the words come out as
 *  they went in, with the spacing or the direction that language needs. Addresses and days are not words. */
export function finished<T>(lang: Lang, value: T): T {
  const touch = finish(lang);
  if (!touch) return value;
  const go = (v: unknown, key?: string): unknown => {
    if (typeof v === "string") {
      const plain = /^(https?:|\/|\d{4}-\d\d-\d\d$)/.test(v);
      // a tab or a search result shows these as they are, with no room for a mark of direction
      const outside = lang !== "fr" && (key === "title" || key === "description");
      return plain || outside ? v : touch(v);
    }
    if (typeof v === "function") return (...a: unknown[]) => go(v(...a));
    if (Array.isArray(v)) return v.map((x) => go(x));
    if (v && typeof v === "object")
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, go(x, k)]));
    return v;
  };
  return go(value) as T;
}
