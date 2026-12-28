// The coming SATs as a country page needs them: each deadline on that country's own clock, which College
// Board's list does not give (it prints Eastern Time, the next morning in most of these countries). There is
// no page of SAT dates on this site, on purpose: that search belongs to College Board (founder, 2026-12-24).
// Read from College Board's own pages on the day in SAT_CHECKED, never worked out from a pattern:
//   satsuite.collegeboard.org/sat/dates-deadlines
//   satsuite.collegeboard.org/sat/registration/international-testing/fees   ("through June 2027")
// sat-tests.test.ts fails when a day here and src/lib/sat-dates-static.ts disagree.
import { LANGUAGES, type Lang } from "./countries/languages";

export const SAT_CHECKED = "2026-12-24";
export const SAT_DATES_URL = "https://satsuite.collegeboard.org/sat/dates-deadlines";
export const CENTER_SEARCH_URL = "https://satsuite.collegeboard.org/sat/test-center-search";

/** Test day, the last day to register, and the last day to register late. */
export type SatTest = { day: string; register: string; late: string };

export const SAT_TESTS: readonly SatTest[] = [
  { day: "2027-03-06", register: "2027-02-19", late: "2027-02-23" },
  { day: "2027-05-01", register: "2027-04-16", late: "2027-04-20" },
  { day: "2027-06-05", register: "2027-05-21", late: "2027-05-25" },
];

/** What a student outside the United States pays, in U.S. dollars. */
export const FEES_ABROAD = { register: 68, abroad: 43, late: 38 } as const;
export const FEE_ABROAD = FEES_ABROAD.register + FEES_ABROAD.abroad;

/** The tests still to come on this Central day (founder, 2026-12-08: never list a date that has passed). */
export const testsFrom = (today: string) => SAT_TESTS.filter((t) => t.day >= today);

/** Which deadline a test is at on this Central day: the ordinary one, the late one, or none left. */
export const stageOf = (t: SatTest, today: string): "register" | "late" | "closed" =>
  today <= t.register ? "register" : today <= t.late ? "late" : "closed";

const eastern = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "2-digit",
  hourCycle: "h23",
});

/** The moment a College Board deadline ends: 11:59 p.m. Eastern on that day, summer time or not. */
export function deadlineAt(day: string): Date {
  const summer = new Date(`${day}T23:59:00-04:00`);
  return eastern.format(summer) === "23" ? summer : new Date(`${day}T23:59:00-05:00`);
}

/** "March 6" or "6 mars": a calendar day, so no time zone can move it. */
export const dayIn = (lang: Lang, day: string) => dateIn(lang, "UTC", new Date(`${day}T12:00:00Z`));

/** French writes the first of a month "1er mai", and Italian "1º maggio". Chinese gets the space this site
 *  keeps between a number and a character: "3 月 6 日". */
function dateIn(lang: Lang, zone: string, at: Date): string {
  const said = at.toLocaleDateString(LANGUAGES[lang].locale, {
    month: "long",
    day: "numeric",
    timeZone: zone,
  });
  if (lang === "it") return said.replace(/^1 /, "1º ");
  if (lang === "zh") return said.replace(/(\d+)/g, " $1 ").trim();
  return lang === "fr" ? said.replace(/^1 /, "1er ") : said;
}

/** A deadline on a country's own clock: "February 20, 7:59 a.m." or "20 février, 5 h 59". */
export function deadlineIn(lang: Lang, zone: string, day: string): string {
  const at = deadlineAt(day);
  const date = dateIn(lang, zone, at);
  const [hour, minute] = at
    .toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: zone })
    .split(":");
  const h = Number(hour);
  const time = `${h % 12 || 12}:${minute}`;
  // "2月20日 12:59", "2월 20일 오후 1:59": Chinese and Korean put no comma between the day and the hour
  const { rtl, dayThen, morning, afternoon } = LANGUAGES[lang];
  const then = dayThen ?? (rtl ? "، " : ", ");
  if (h < 12) return `${date}${then}${morning(time)}`;
  if (afternoon) return `${date}${then}${afternoon(time)}`;
  return lang === "en" ? `${date}, ${time} p.m.` : `${date}${then}${h}:${minute}`;
}
