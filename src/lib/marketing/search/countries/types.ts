// What a country page is made of (/sat-prep/<country>). Every fact was read on the source's own page on the
// day in `checked`; the research, with each source and how sure it is, is in docs/search/. A fact that could
// only be found second-hand is left out, or the page says to ask. Nothing on these pages sells a plan: they
// lead to the plan-finder and the free practice test (selling abroad waits for the founder's lawyer,
// 2026-12-24).

export type Lang = "en" | "fr";

export type Link = readonly [label: string, url: string];

/** A university and its own published rule about the SAT. */
export type University = {
  name: string;
  rule: string;
  /** The university's own page that says so. */
  url: string;
  /** The total the rule asks for, when it names one: the checker measures a score against it. */
  needs?: number;
  /** The total is not the whole rule (a score in each section, an English test), so reaching it is not
   *  "You're there". */
  more?: true;
  /** What is only true until a day, such as this year's deadline: off the page the day after. */
  now?: { text: string; until: string };
};

export type CountryPage = {
  /** Title and description for a search result: at most 60 and 170 characters. */
  title: string;
  description: string;
  headline: string;
  lede: string;
  /** The universities the checker measures a score against, those at home first. */
  use: {
    text: string;
    list: readonly University[];
    /** What could not be settled, or must be asked. */
    ask?: string;
  };
  /** From the school system a student is in to the SAT: what they know, what is new. */
  school: { headline: string; items: readonly (readonly [string, string])[] };
  /** Taking it here: what College Board's pages do not put together for one country. */
  taking: {
    headline: string;
    centers: string;
    cities: readonly string[];
    id: string;
    /** Anything about the dates that is only true here, such as a date with no center. */
    dates?: string;
  };
  questions: readonly (readonly [string, string])[];
  help: { text: string; link: Link };
};

export type Country = {
  slug: string;
  /** "Egypt", as a heading and a list print it. */
  name: string;
  /** The country's own clock, for deadlines. */
  zone: string;
  /** The city that clock is named for on the page. */
  city: string;
  /** The same in French, with its article: d'Alger. */
  cityFr?: string;
  checked: string;
  /** Test days with no center here on the day we checked. */
  without?: readonly string[];
  en: CountryPage;
  /** The same page in French, where people search in French. */
  fr?: CountryPage;
};
