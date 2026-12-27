// Texas admits by class rank first, and four public universities print the SAT score that makes admission sure
// for each rank below that. A door is a university: open when its own rule says yes to this rank and this score.
// Every rank and score is the university's own (docs/search/states/texas.md).

/** The lines the universities draw: "25" is the top 25% but not the top 10%. */
export type Rank = 5 | 10 | 25 | 30 | 50 | 75 | 100;
export type Student = { rank: Rank; score: number };

export type Door = {
  name: string;
  /** Its name where there is little room. */
  short: string;
  url: string;
  /** The top share of a class it admits without asking for a score. */
  rank: Rank;
  /** Below that: the lowest score that is sure, for each rank down to the one named. None: it prints no score. */
  steps: readonly (readonly [Rank, number])[];
  /** A grade average that opens it as well, at any rank. */
  gpa?: number;
};

/** The lowest score asked anywhere comes first. */
export const DOORS: readonly Door[] = [
  {
    name: "University of North Texas",
    short: "North Texas",
    url: "https://www.unt.edu/admissions/freshman/admission-requirements.html",
    rank: 30,
    steps: [[100, 1100]],
    gpa: 3.25,
  },
  {
    name: "Texas State University",
    short: "Texas State",
    url: "https://www.admissions.txst.edu/future-students/freshman/admission-requirements.html",
    rank: 25,
    steps: [
      [50, 1090],
      [75, 1250],
      [100, 1330],
    ],
  },
  {
    name: "Texas Tech University",
    short: "Texas Tech",
    url: "https://www.depts.ttu.edu/admissions/apply/status/first_freshmen/index.php",
    rank: 10,
    // the fourth quarter has no sure score: Texas Tech reviews each application
    steps: [
      [25, 1180],
      [50, 1240],
      [75, 1280],
    ],
  },
  {
    name: "University of Houston",
    short: "Houston",
    url: "https://uh.edu/undergraduate-admissions/apply/incoming-freshman/freshman-admissions-process",
    rank: 10,
    steps: [[100, 1250]],
    gpa: 3.5,
  },
  {
    name: "University of Texas at Dallas",
    short: "UT Dallas",
    url: "https://enroll.utdallas.edu/freshman/admission-requirements",
    rank: 10,
    steps: [],
  },
  {
    name: "Texas A&M University",
    short: "Texas A&M",
    url: "https://admissions.tamu.edu/apply/freshman",
    rank: 10,
    steps: [],
  },
  {
    name: "University of Texas at Austin",
    short: "UT Austin",
    url: "https://admissions.utexas.edu/apply/review-decision-process/",
    rank: 5,
    steps: [],
  },
];

/** What a door asks of a student with this rank: nothing more, a score, or no score is sure. */
export type Lock = { by: "rank" } | { by: "score"; score: number } | { by: "review" };
export function lockOf(door: Door, rank: Rank): Lock {
  if (rank <= door.rank) return { by: "rank" };
  const step = door.steps.find(([upTo]) => rank <= upTo);
  return step ? { by: "score", score: step[1] } : { by: "review" };
}

export function doorOf(door: Door, { rank, score }: Student) {
  const lock = lockOf(door, rank);
  const open = lock.by === "rank" || (lock.by === "score" && score >= lock.score);
  return { lock, open, togo: lock.by === "score" && !open ? lock.score - score : 0 };
}

export const openDoors = (student: Student) =>
  DOORS.filter((door) => doorOf(door, student).open).length;

/** The next score that opens one more door at the same rank. */
export function nextDoor({ rank, score }: Student): number | null {
  const asked = DOORS.map((door) => lockOf(door, rank)).flatMap((lock) =>
    lock.by === "score" && lock.score > score ? [lock.score] : []
  );
  return asked.length ? Math.min(...asked) : null;
}

/** The scores that are sure whatever the rank, lowest first: the score box has no rank to go by. */
export const AT_ANY_RANK = DOORS.flatMap((door) => {
  const last = lockOf(door, 100);
  return last.by === "score" ? [{ door, score: last.score }] : [];
}).sort((a, b) => a.score - b.score);
