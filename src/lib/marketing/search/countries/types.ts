// What a country page is made of (/sat-prep/<country>). Every fact was read on the source's own page on the
// day in `checked`; the research, with each source and how sure it is, is in docs/search/. A fact that could
// only be found second-hand is left out, or the page says to ask. Nothing on these pages sells a plan: they
// lead to the plan-finder and the free practice test (selling abroad waits for the founder's lawyer,
// 2026-12-24).

import type { Program } from "../programs";
import type { OtherLang } from "./languages";

export type { Lang, OtherLang } from "./languages";

export type Link = readonly [label: string, url: string];

/** A university, a program or a scholarship, and its own published rule. */
export type Rule = {
  name: string;
  rule: string;
  /** Its own page that says so. */
  url: string;
  /** What is only true until a day, such as this year's deadline: off the page the day after. */
  now?: { text: string; until: string };
};

export type CountryPage = {
  /** Title and description for a search result: at most 60 and 170 characters. */
  title: string;
  description: string;
  headline: string;
  lede: string;
  /** Which way in is the visitor's, where the SAT is not every student's way into the universities at home
   *  (Turkey: by YKS for a Turkish citizen schooled in Turkey, by SAT for students from abroad). It stands before
   *  the score picker, and the answer opens the list of scores that is that visitor's. */
  who?: {
    headline: string;
    /** Before anything is picked. */
    ask: string;
    choices: readonly {
      label: string;
      answer: string;
      /** The list this visitor's score is measured against: the universities at home, or the ones abroad. */
      opens: "home" | "abroad";
    }[];
    /** Whose rule it is, and the page that prints it. */
    source: { text: string; link: Link };
  };
  /** The first list in the score picker: programs at home, or the ones students from here go to. */
  home?: {
    label: string;
    /** What the numbers in this list are. */
    how: string;
    programs: readonly Program[];
  };
  /** What universities do with a score, in their own words. */
  use?: { headline: string; list: readonly Rule[]; ask?: string };
  /** Money a student from here can get, beside the two award tables every page has. Empty where no official
   *  page was found that ties money to a score (Vietnam): the page then shows the two tables alone. */
  money: readonly Rule[];
  /** From the school system a student is in to the SAT: what they know, what is new. Where the SAT is an
   *  entrance test at home (Italy, Vietnam), how a score reaches each university there: its code, how old a
   *  score may be, and which sitting counts. */
  school: { headline: string; items: readonly (readonly [string, string])[] };
  /** Taking it here: what College Board's pages do not put together for one country. */
  taking: {
    headline: string;
    /** What else a student here has on around each test day, by that day. */
    clash: Readonly<Record<string, string>>;
    /** Which date to build a year around, and why: off the page the day after `until`. */
    best: { text: string; until: string };
    centers: string;
    cities: readonly string[];
    /** Paying a fee in U.S. dollars from here. */
    pay: string;
    id: string;
  };
  questions: readonly (readonly [string, string])[];
  help: { text: string; link: Link };
  /** "Checked on December 27, 2026.", where it was not the day every other page was checked (words.ts). */
  checked?: string;
};

export type Country = {
  slug: string;
  /** "Egypt", as a heading and a list print it. */
  name: string;
  /** The country's own clock, for deadlines. */
  zone: string;
  /** The city that clock is named for on the page. */
  city: string;
  /** The same in the country's other language, as its table says it: d'Alger. */
  cityIn?: string;
  checked: string;
  /** What is behind its door on the list of countries (/sat-prep). */
  door: string;
  /** Test days with no center here on the day we checked. */
  without?: readonly string[];
  en: CountryPage;
  /** The same page in the language students there study in. */
} & Partial<Record<OtherLang, CountryPage>>;
