// The shape of a state's page (/sat-scores/<state>): an article (founder, 2026-12-27: "it should read like a blog
// post, just informing students and giving some good information"). What each state fills in is its own: the
// questions a student there asks, the numbers, the picture behind it and its universities' logos. Drawn by
// components/site/states/StateArticle.tsx. In a sentence, **bold** and [words](address) work (search/Guide.tsx).
import { upcomingSatDates } from "@/lib/dates/upcoming-sat-dates";
import type { Link } from "../countries/types";
import type { StateFacts } from "./types";

export type School = {
  name: string;
  /** Its logo in public/site/schools, with a night version beside it. Without one its name stands alone. */
  logo?: string;
};
export type ScoreTable = {
  /** What the table is, for someone who hears it. */
  about: string;
  /** The first names the universities' own column. */
  columns: readonly string[];
  /** The column that matters most, counted from the first number (0). */
  key: number;
  rows: readonly { school: School; cells: readonly string[] }[];
};
export type StateBlock =
  | { p: string }
  /** The small print under a table: who it counts, and which year. */
  | { fine: string }
  | { list: readonly string[] }
  | { table: ScoreTable }
  /** The next SAT dates, as one sentence. Always the site's own list, so none is ever in the past. */
  | { nextDates: number }
  /** The button to the free practice test. */
  | { test: string };

export type StateArticle = StateFacts & {
  title: string;
  description: string;
  headline: string;
  /** The first paragraph, set larger. */
  lead: string;
  opening: readonly StateBlock[];
  sections: readonly { id: string; title: string; blocks: readonly StateBlock[] }[];
  /** Whose pages the numbers come from, each as it is said in "The numbers come from ...". */
  sources: readonly Link[];
  /** The day it was written, and the day it last changed: YYYY-MM-DD. */
  written: string;
  updated: string;
};

/** "a, b and c" */
export const joined = (items: readonly string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/** "The next SAT dates are March 6, May 1 and June 5, 2027." The year is said once, after its last date. */
export function nextDatesLine(count: number, now: Date | number): string {
  const days = upcomingSatDates([], now).slice(0, count);
  if (!days.length) return "";
  const said = days.map((day, i) => {
    const year = day.slice(0, 4);
    const name = new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    });
    return days[i + 1]?.startsWith(year) ? name : `${name}, ${year}`;
  });
  return said.length === 1
    ? `The next SAT date is ${said[0]}.`
    : `The next SAT dates are ${joined(said)}.`;
}
