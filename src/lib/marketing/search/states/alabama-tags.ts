// Alabama's public universities print, for residents, what each score pays a year with each GPA: a price list.
// Two of them read the total of one test day and two add the best sections from every day, so a student has two
// scores here, and each university reads one of them. A tag is one university's price for this student.
// Every step is the university's own, for students starting in 2027 (docs/search/states/alabama.md).

/** The least a student has: "3.5" is 3.5 up to 3.74. */
export type Gpa = 3 | 3.5 | 3.75 | 4;
export const GPAS: readonly Gpa[] = [3, 3.5, 3.75, 4];

/** Which score a university reads: the total of one test day, or the best sections from all of them. */
export type Counts = "day" | "best";
/** `day` is the best total from one test day; `best` the superscore, never under it. */
export type Student = { day: number; best: number; gpa: Gpa };
export const student = (day: number, best: number, gpa: Gpa): Student => ({
  day,
  best: Math.max(day, best),
  gpa,
});

/** What a step pays a year: dollars, the year's tuition where the university prints no figure, or tuition and
 *  more besides. */
export type Pays = number | "tuition" | "more";
export type Step = { from: number; name: string; pays: Pays };
export type University = {
  name: string;
  /** Its name where there is little room. */
  short: string;
  url: string;
  counts: Counts;
  /** For each GPA, lowest score first: the steps of its list, each one paying more than the one before. */
  steps: Readonly<Record<Gpa, readonly Step[]>>;
};

const step = (from: number, name: string, pays: Pays): Step => ({ from, name, pays });
/* ---- the University of Alabama: each step is $1,000 more, and a 3.5 lifts a student one whole step ---- */
const UA_NAMES = [
  "UA Recognition",
  "Crimson Achievement",
  "UA Legends",
  "Capstone",
  "Collegiate",
  "Foundation in Excellence",
] as const;
const UA_SCORES = [1160, 1200, 1230, 1260, 1300, 1330, 1360] as const;
const UA_FIRST = 4000;
const uaSteps = (lift: 0 | 1) =>
  UA_NAMES.map((name, i) => step(UA_SCORES[i + 1 - lift], name, UA_FIRST + i * 1000));
const UA_HIGH = [...uaSteps(1), step(1360, "Presidential", "tuition")];

/* ---- UAB ---- */
const UAB_NAMES = ["Blazer", "Green & Gold", "Provost"] as const;
const UAB_PAYS = [4000, 5000, 8000] as const;
const UAB_SCORES = [1100, 1160, 1260, 1360] as const;
const uabSteps = (lift: 0 | 1) =>
  UAB_NAMES.map((name, i) => step(UAB_SCORES[i + 1 - lift], name, UAB_PAYS[i]));
const UAB_HIGH = [...uabSteps(1), step(1360, "Presidential", 12000)];

/* ---- Auburn: its chart is in ACT scores; these are the SAT scores its own table of equivalents gives ---- */
const AUBURN = [
  step(1230, "Fearless and True", 3000),
  step(1300, "Spirit of Auburn University", 5000),
  step(1360, "Spirit of Auburn Founders", 9500),
  step(1450, "Spirit of Auburn Presidential", 12000),
];
/** Resident tuition and student services fees, as Auburn prints them for 2027-28. */
export const AUBURN_TOP = 13874;

/* ---- UAH: a grid, GPA down the side and score across the top ---- */
export const UAH_SCORES = [1060, 1160, 1260, 1330, 1390] as const;
const UAH_NAMES: Readonly<Record<number, string>> = {
  2000: "Juno 1",
  3000: "Titan III",
  4000: "Titan III",
  5000: "Jupiter C",
  6000: "Jupiter C",
  7000: "Atlas D",
  8500: "Atlas D",
};
/** A year at each of UAH_SCORES; 0 where the grid has no award. */
export const UAH_GRID: Readonly<Record<Gpa, readonly Pays[]>> = {
  3: [0, 2000, 2000, 3000, 4000],
  3.5: [2000, 3000, 4000, 5000, 7000],
  3.75: [5000, 5000, 6000, 7000, 8500],
  4: [6000, 6000, 7000, 8500, "tuition"],
};
/** What UAH prints for a GPA with no score sent. */
export const UAH_NO_SCORE: Readonly<Record<Gpa, number>> = { 3: 0, 3.5: 2000, 3.75: 4000, 4: 5000 };
/** Only the scores at which the grid pays more than at the score before. */
function uahSteps(gpa: Gpa): Step[] {
  const out: Step[] = [];
  UAH_GRID[gpa].forEach((pays, i) => {
    if (pays === 0 || pays === out.at(-1)?.pays) return;
    out.push(step(UAH_SCORES[i], typeof pays === "number" ? UAH_NAMES[pays] : "Saturn V", pays));
  });
  return out;
}

/** The two that read one test day first, then the two that read the best sections. */
export const UNIVERSITIES: readonly University[] = [
  {
    name: "University of Alabama",
    short: "Alabama",
    url: "https://afford.ua.edu/scholarships/in-state-freshman/",
    counts: "day",
    steps: {
      3: uaSteps(0),
      3.5: UA_HIGH,
      3.75: UA_HIGH,
      4: [...UA_HIGH, step(1600, "Presidential Elite", "more")],
    },
  },
  {
    name: "University of Alabama at Birmingham",
    short: "UAB",
    url: "https://www.uab.edu/admissions/cost/scholarships/in-state-students",
    counts: "day",
    steps: { 3: uabSteps(0), 3.5: UAB_HIGH, 3.75: UAB_HIGH, 4: UAB_HIGH },
  },
  {
    name: "Auburn University",
    short: "Auburn",
    url: "https://auburn.edu/scholarship/undergraduate/firstyearstudents.php",
    counts: "best",
    steps: {
      3: [],
      3.5: AUBURN,
      3.75: AUBURN,
      4: [...AUBURN, step(1530, "Presidential Excellence", AUBURN_TOP)],
    },
  },
  {
    name: "University of Alabama in Huntsville",
    short: "UAH",
    url: "https://www.uah.edu/admissions/undergraduate/financial-aid/scholarships/freshmen/freshman-in-state-academic-scholarships",
    counts: "best",
    steps: { 3: uahSteps(3), 3.5: uahSteps(3.5), 3.75: uahSteps(3.75), 4: uahSteps(4) },
  },
];

/** The score this university reads. */
export const reads = (u: University, s: Student) => (u.counts === "day" ? s.day : s.best);

export type Tag = {
  reads: number;
  /** The step the score stands on, or none under the first. */
  step: Step | null;
  /** The step after it, and the points to it. */
  next: Step | null;
  togo: number;
  /** How far the score has come from its own step to the next, 0 to 1, for the line drawn under the price. */
  along: number;
};
/** One university's price for this student. */
export function tagOf(u: University, s: Student): Tag {
  const score = reads(u, s);
  const steps = u.steps[s.gpa];
  const at = steps.findLast((one) => score >= one.from) ?? null;
  const next = steps.find((one) => score < one.from) ?? null;
  if (!next) return { reads: score, step: at, next, togo: 0, along: 1 };
  // under the first step the line starts a hundred points before it
  const from = at ? at.from : next.from - 100;
  const along = Math.min(1, Math.max(0, (score - from) / (next.from - from)));
  return { reads: score, step: at, next, togo: next.from - score, along };
}

/** The step that is fewest points away at any of the four, and where: the first of them where two are as near. */
export function nearest(s: Student): { at: University; step: Step; togo: number } | null {
  let best: { at: University; step: Step; togo: number } | null = null;
  for (const at of UNIVERSITIES) {
    const { next, togo } = tagOf(at, s);
    if (next && (!best || togo < best.togo)) best = { at, step: next, togo };
  }
  return best;
}

/** How many dollars a step is more than the one a student stands on, or null where one of them is tuition. */
export function adds(tag: Tag): number | null {
  const [now, then] = [tag.step?.pays ?? 0, tag.next?.pays];
  return typeof now === "number" && typeof then === "number" ? then - now : null;
}
