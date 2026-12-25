// What an admissions guide is made of (/sat-prep/<country>/us-universities): an article for one country's
// students, written for them and not filled in from a template. A link in a sentence is written [words](url).
// Research, sources and what could not be confirmed: docs/search/guides/.

export type Block =
  /** `until`: what is only true until a day leaves the page the day after, here and below. */
  | { p: string; until?: string }
  | { list: readonly (string | { text: string; until: string })[] }
  /** Short answers under their own small headings. */
  | { points: readonly (readonly [heading: string, text: string])[] }
  | { calendar: readonly (readonly [when: string, what: string])[] }
  /** The table of universities, and what its columns are (chances.ts). */
  | { chances: string }
  /** The way into the free test, where the SAT is what the reader has just read about. */
  | { test: string };

export type GuideSection = {
  id: string;
  title: string;
  until?: string;
  blocks: readonly Block[];
};

/** A guide in one language. */
export type GuideWords = {
  /** The country's page (countries/). */
  slug: string;
  /** The day its facts were last read again, YYYY-MM-DD. */
  updated: string;
  /** For a search result: at most 60 and 170 characters. */
  title: string;
  description: string;
  headline: string;
  lede: string;
  /** What the country page says to bring a reader here. */
  door: string;
  /** The link back to that page, where "SAT prep in <country>" will not do. */
  back?: string;
  sections: readonly GuideSection[];
};

/** The English guide: every country has one. */
export type Guide = GuideWords & {
  /** What it holds, in half a sentence (llms.txt). */
  holds: string;
};
