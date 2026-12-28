// What a country page is made of (/sat-prep/<country>). Every fact was read on the source's own page on the
// day in `checked`; the research, with each source and how sure it is, is in docs/search/. A fact that could
// only be found second-hand is left out, or the page says to ask. Nothing on these pages sells a plan: they
// lead to the plan-finder and the free practice test (selling abroad waits for the founder's lawyer,
// 2026-12-24).

import type { Program } from "../programs";
import type { Trip, TripPlace } from "./china-trip";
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
  /** Where the seats are, when a student has to travel to take the test (China: College Board lists no center
   *  on the mainland, so the page opens with every center in Hong Kong and Macau, date by date). The lists are
   *  the country's `trip`; these are the words around them. `{day}`, `{full}` and `{rooms}` are filled in. */
  trip?: {
    headline: string;
    text: string;
    /** What the row of test days is called. */
    pick: string;
    places: Record<TripPlace, string>;
    /** What is counted under a place's name. */
    venues: string;
    rooms: string;
    full: string;
    /** What a venue's seat mark says: all of its rooms, none, or "No seat in {full} of {rooms} rooms". */
    seats: string;
    noSeat: string;
    someSeats: string;
    /** "{rooms} rooms", beside a venue with more than one. */
    roomsAt: string;
    /** Whether a venue is on College Board's list of centers that add a fee. */
    fee: string;
    noFee: string;
    /** What that comes to in a place: every venue on the list, some, or none. */
    feeAll: string;
    feeSome: string;
    feeNone: string;
    /** "College Board's center search, read on {day}." */
    read: string;
    /** How far to trust a seat mark. */
    after: string;
    /** Why to find a score before booking, beside the way to the free practice test. */
    act: string;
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
  /** Every center a student from here travels to, by test day (China). Its words are each page's `trip`. */
  trip?: Trip;
  en: CountryPage;
  /** The same page in the language students there study in. */
} & Partial<Record<OtherLang, CountryPage>>;
