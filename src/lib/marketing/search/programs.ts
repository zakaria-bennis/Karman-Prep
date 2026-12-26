// SAT scores by program: what each program reports about the students it admits, or the score it asks for.
// Every number was read on the university's own page on December 24, 2026; how each one is defined, and what
// was left out, is in docs/search/programs.md. A range is the middle half of a class and never a cutoff; a
// minimum is a rule. The two are drawn differently and never averaged together.
export type Field = "computing" | "engineering" | "business" | "science" | "nursing" | "aid";
export const FIELDS: readonly Field[] = [
  "computing",
  "engineering",
  "business",
  "science",
  "nursing",
  "aid",
];

export type Program = {
  /** The university, as people say it. */
  at: string;
  /** The college or course inside it. */
  name: string;
  /** Where it is, when it isn't in the United States. */
  land?: "lebanon" | "italy" | "saudi" | "hongkong";
  /** The middle half of the class, lowest and highest. */
  range?: readonly [number, number];
  /** Or the total it asks for. */
  least?: number;
  /** Or the lowest total it took last time. */
  cut?: number;
  /** Or the average of the class. */
  average?: number;
  /** What else the rule asks, in words every country page shares (countries/words.ts). */
  also?: "aub" | "bocconi" | "kfupm" | "ap3";
  /** The same, for a program only one country's page lists. */
  note?: string;
  /** Whose page the link opens, when it isn't the university's own. */
  source?: string;
  url: string;
};

const ILLINOIS = "https://www.admissions.illinois.edu/class-profile/";
const PURDUE = "https://admissions.purdue.edu/become-student/class-profile/";
const RUTGERS =
  "https://admissions.rutgers.edu/sites/default/files/2026-08/2026%20Admissions%20Profile.pdf";
const MINNESOTA =
  "https://admissions.tc.umn.edu/academic-profile-fall-2026-admitted-freshman-applicants-college";
const PITT = "https://admissions.pitt.edu/first-year-student/class-profile/";
const MIAMI =
  "https://miamioh.edu/admission-aid/apply/first-year-students/admitted-student-statistics.html";
const AUB = "https://www.aub.edu.lb/Registrar/catalogue2026-27/ug/Pages/admissions.aspx";
const HKU =
  "https://admissions.hku.hk/sites/default/files/2026-09/HKU-International-Admissions-Information-2027.pdf";
const KFUPM = "https://apply.kfupm.edu.sa/undergraduate-sat-admission/";
const BOCCONI =
  "https://www.unibocconi.it/en/applying-bocconi/bachelor-and-law-programs/application-and-admissions/sat-and-act";

export const PROGRAMS: Record<Field, readonly Program[]> = {
  computing: [
    { at: "Illinois", name: "Information Sciences", range: [1440, 1530], url: ILLINOIS },
    { at: "Purdue", name: "Computer Science", range: [1420, 1530], url: PURDUE },
    { at: "Pittsburgh", name: "Computing and Information", range: [1320, 1470], url: PITT },
    {
      at: "Hong Kong (HKU)",
      name: "Computing and Data Science",
      land: "hongkong",
      least: 1400,
      also: "ap3",
      url: HKU,
    },
    {
      at: "King Fahd (KFUPM)",
      name: "SAT admission",
      land: "saudi",
      least: 1350,
      also: "kfupm",
      url: KFUPM,
    },
  ],
  engineering: [
    { at: "Illinois", name: "Grainger Engineering", range: [1490, 1550], url: ILLINOIS },
    { at: "Rutgers", name: "Engineering", range: [1400, 1520], url: RUTGERS },
    { at: "Purdue", name: "Engineering", range: [1390, 1520], url: PURDUE },
    { at: "Minnesota", name: "Science and Engineering", range: [1390, 1510], url: MINNESOTA },
    { at: "Pittsburgh", name: "Swanson Engineering", range: [1340, 1470], url: PITT },
    {
      at: "American University of Beirut",
      name: "Engineering",
      land: "lebanon",
      least: 1350,
      also: "aub",
      url: AUB,
    },
    {
      at: "King Fahd (KFUPM)",
      name: "SAT admission",
      land: "saudi",
      least: 1350,
      also: "kfupm",
      url: KFUPM,
    },
  ],
  business: [
    { at: "Illinois", name: "Gies Business", range: [1440, 1520], url: ILLINOIS },
    { at: "Rutgers", name: "Business", range: [1390, 1510], url: RUTGERS },
    { at: "Minnesota", name: "Carlson Business", range: [1350, 1470], url: MINNESOTA },
    { at: "Pittsburgh", name: "Business", range: [1290, 1390], url: PITT },
    { at: "Miami (Ohio)", name: "Farmer Business", range: [1250, 1390], url: MIAMI },
    { at: "Purdue", name: "Daniels Business", range: [1230, 1410], url: PURDUE },
    {
      at: "American University of Beirut",
      name: "Business",
      land: "lebanon",
      least: 1270,
      also: "aub",
      url: AUB,
    },
    {
      at: "Bocconi",
      name: "Economics and business",
      land: "italy",
      least: 1040,
      also: "bocconi",
      url: BOCCONI,
    },
  ],
  science: [
    { at: "Illinois", name: "Liberal Arts and Sciences", range: [1440, 1540], url: ILLINOIS },
    { at: "Minnesota", name: "Biological Sciences", range: [1360, 1490], url: MINNESOTA },
    {
      at: "Rutgers",
      name: "Environmental and Biological Sciences",
      range: [1360, 1500],
      url: RUTGERS,
    },
    { at: "Purdue", name: "Science", range: [1340, 1500], url: PURDUE },
    {
      at: "Hong Kong (HKU)",
      name: "Science",
      land: "hongkong",
      least: 1400,
      also: "ap3",
      url: HKU,
    },
    {
      at: "American University of Beirut",
      name: "Biology",
      land: "lebanon",
      least: 1350,
      also: "aub",
      url: AUB,
    },
  ],
  nursing: [
    { at: "Rutgers", name: "Pharmacy", range: [1410, 1520], url: RUTGERS },
    { at: "Minnesota", name: "Nursing", range: [1340, 1450], url: MINNESOTA },
    { at: "Rutgers", name: "Nursing", range: [1320, 1450], url: RUTGERS },
    { at: "Pittsburgh", name: "Nursing", range: [1310, 1420], url: PITT },
    { at: "Miami (Ohio)", name: "Nursing", range: [1260, 1360], url: MIAMI },
    { at: "Purdue", name: "Nursing", range: [1200, 1320], url: PURDUE },
    {
      at: "American University of Beirut",
      name: "Nursing",
      land: "lebanon",
      least: 1170,
      also: "aub",
      url: AUB,
    },
  ],
  // the middle half of the students who started in Fall 2025 (Brown: of those it admitted)
  aid: [
    {
      at: "Princeton",
      name: "Every major",
      range: [1490, 1560],
      url: "https://ir.princeton.edu/sites/g/files/toruqf2041/files/documents/CDS_2526_Princeton_v2.pdf",
    },
    {
      at: "Yale",
      name: "Every major",
      range: [1480, 1560],
      url: "https://oir.yale.edu/sites/default/files/yale_cds_2025-26_md_20260616.pdf",
    },
    {
      at: "Brown",
      name: "Every major",
      range: [1470, 1550],
      url: "https://admission.brown.edu/explore/brown-admission-numbers",
    },
    {
      at: "Amherst",
      name: "Every major",
      range: [1470, 1540],
      url: "https://www.amherst.edu/system/files/C.%20First-Time%20First-Year%20Admission%202025-26_0.pdf",
    },
    {
      at: "Bowdoin",
      name: "Every major",
      range: [1470, 1540],
      url: "https://www.bowdoin.edu/ir/pdf/bowdoin-cds_2025-2026.pdf",
    },
    {
      at: "Dartmouth",
      name: "Every major",
      range: [1440, 1550],
      url: "https://www.dartmouth.edu/oir/pdfs/cds_2025-26.pdf",
    },
  ],
};

/** The score that puts someone in reach: the minimum, the last cutoff, the average, or the bottom of the range. */
export const reachOf = (p: Program): number => p.least ?? p.cut ?? p.average ?? p.range![0];

/** Points still to go. The SAT moves in tens, and an average or a rule like 1451 doesn't, so it counts to the first
 *  score the SAT can give that is high enough. */
export const pointsTo = (needs: number, score: number) => Math.ceil(needs / 10) * 10 - score;

/** What to aim for from here: the bottom of the range first, then its top; nothing once past both. */
export function nextGoal(p: Program, score: number): number | null {
  if (score < reachOf(p)) return score + pointsTo(reachOf(p), score);
  return p.range && score < p.range[1] ? p.range[1] : null;
}

/** Scholarships an international student gets for a published total, with nothing else to apply for. Dollars a
 *  year, for up to four years. */
export type Award = {
  at: string;
  url: string;
  /** What the same grades earn there with no score. */
  base: number;
  tiers: readonly (readonly [from: number, dollars: number])[];
};

/** Its table for 2026-27, for grades of 3.5 to 3.74 on the U.S. scale. It pays the higher of this and its award
 *  for grades, so the totals that pay less than grades alone (1160 to 1290) are left out. At 3.75 and above,
 *  grades alone pay so much that the score adds little, so that row of its table is not the one shown. */
export const MISSISSIPPI: Award = {
  at: "University of Mississippi",
  url: "https://olemiss.edu/global/international-students-oge/scholarships-international-students/",
  base: 9500,
  tiers: [
    [1300, 10000],
    [1360, 15000],
    [1420, 20790],
  ],
};
/** Its table for summer and fall 2027, for grades of 3.5 or more. */
export const ALABAMA: Award = {
  at: "University of Alabama",
  url: "https://afford.ua.edu/scholarships/oos-international-freshman/",
  base: 0,
  tiers: [
    [1200, 6000],
    [1260, 8000],
    [1300, 10000],
    [1330, 15000],
    [1360, 24000],
    [1420, 28000],
  ],
};
/** What a score is worth in one of those tables, and what the next step up would be. */
export function worth(award: Award, score: number) {
  const i = award.tiers.findLastIndex(([from]) => score >= from);
  return { now: i < 0 ? award.base : award.tiers[i][1], next: award.tiers[i + 1] ?? null, tier: i };
}

/** "$9,500", in every language but French: it is how these universities print it. */
export const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

/** "IBA Karachi, BBA": the program too, where one university has several in a list. */
export const whoIs = (p: Program, name: string, comma = ", ") =>
  p.cut || (p.range && p.name !== "Every major") ? `${p.at}${comma}${name}` : p.at;
