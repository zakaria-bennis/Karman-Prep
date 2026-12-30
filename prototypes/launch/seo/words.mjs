// The proposed words. Every price and number is read from src/lib/marketing/offer.ts.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../src/lib");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "offer-"));
fs.copyFileSync(path.join(SRC, "skills/ids72.ts"), path.join(tmp, "ids72.ts"));
fs.writeFileSync(
  path.join(tmp, "offer.ts"),
  fs
    .readFileSync(path.join(SRC, "marketing/offer.ts"), "utf8")
    .replace("@/lib/skills/ids72", "./ids72.ts")
);
const o = await import(pathToFileURL(path.join(tmp, "offer.ts")).href);
const { MARCH_PROGRAM: MP, PRO_PLAN: PRO } = o;
const [ten, twenty] = o.PRIVATE_PACKAGES;
const $ = o.formatPrice;
const prices = `Live SAT classes are ${$(MP.price)} for nine weeks. Private tutoring is ${o.pricePerHour(twenty)} to ${o.pricePerHour(ten)} an hour. Self-study is ${$(PRO.monthly)} a month, or ${$(PRO.year)} for a year.`;
if (MP.weeks !== 9 || o.PRO_GUARANTEE.freeProMonths !== 1) throw new Error("reword: the offer changed");

/** `line`: the new words on the page. `replaces`: the sentence that goes, if there is one.
 *  `title` and `text`: the new Google result, left out where today's is already right. */
export const PAGES = [
  {
    path: "/program",
    search: "small online SAT class",
    line: `An online SAT class of up to ${MP.paidSeats} students: ${MP.totalClasses} live classes over nine weeks, for ${$(MP.price)}.`,
  },
  {
    path: "/pricing",
    search: "how much does SAT prep cost",
    line: `Live SAT classes are ${$(MP.price)}, private tutoring starts at ${o.pricePerHour(twenty)} an hour, and self-study is ${$(PRO.monthly)} a month.`,
    title: "SAT prep cost: classes and tutoring | Karman Prep",
    text: prices,
  },
  {
    path: "/guarantee",
    search: "SAT prep with a score guarantee",
    line: "If you do the required work in the Cohort or Private and your score falls short, you get half or all of your money back. On Pro, you get one free month.",
    replaces: true,
    title: "SAT prep with a score guarantee: every rule | Karman Prep",
    text: `Up to +${o.guaranteeMax("private")} points, depending on your plan and starting SAT score. See the work it takes and what you get back if your score falls short.`,
  },
  {
    path: "/for-tutors",
    search: "software for SAT tutors",
    line: "Karman is software for SAT tutors. It follows every student's practice, plans the next lesson and writes the update to their parents. You teach and press send.",
    replaces: true,
  },
];
