// The words of a guide's page around the guide itself, and how each language writes its numbers and dates.
import type { Lang } from "../countries/types";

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
};

export const GUIDE_PAGE: Record<Lang, typeof EN> = { en: EN, fr: FR };

/** French keeps a space before : ; ? ! % $ and inside « », and between thousands. A line must never break
 *  there, so each one is made a space that cannot break. */
export const keepTogether = (text: string) =>
  text
    .replace(/ (?=[:;?!%$»])/g, "\u00a0")
    .replace(/« /g, "«\u00a0")
    .replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u00a0");
