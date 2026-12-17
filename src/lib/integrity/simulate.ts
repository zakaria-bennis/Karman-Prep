// Simulated students, honest and not, to test the bar in verdict.ts. THESE ARE SIMULATIONS, NOT REAL
// STUDENTS: every number they give says how the rules behave against the behavior written here,
// nothing more. Run `npx tsx scripts/dev/integrity-sim.ts` for the full table; simulate.test.ts runs
// a small sample.
import { readReport } from "./verdict";
import type { Answer, ClassmateMiss, Device } from "./signals";

const DAY = 86_400_000;

/** A small seeded random source, so a run can be repeated exactly. */
export function rng(seed: number) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const between = (lo: number, hi: number) => lo + (hi - lo) * next();
  const int = (lo: number, hi: number) => Math.floor(between(lo, hi + 1));
  const chance = (p: number) => next() < p;
  /** A log-normal draw around a middle value; `spread` 0.5 is about plus or minus 65%. */
  const around = (mid: number, spread = 0.5) => {
    const u = Math.max(1e-9, next());
    const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * next());
    return mid * Math.exp(spread * z);
  };
  return { next, between, int, chance, around };
}
type Rng = ReturnType<typeof rng>;

export const HONEST = [
  "typical",
  "fast reader",
  "strong",
  "steady improver",
  "distracted",
  "shared family devices",
  "bad wifi",
  "careless on easy",
  "nervous in exams",
  "copies notes",
  "studies with a friend",
  "saw the questions in class",
  "practiced the official tests elsewhere",
  "siblings who study together",
] as const;
export const CHEATS = [
  "looks answers up in another tab",
  "asks a phone, never leaves the page",
  "has the answer list",
  "copies a classmate",
  "screenshots questions out",
  "cheats now and then",
] as const;
export type Profile = (typeof HONEST)[number] | (typeof CHEATS)[number];

const SKILLS = ["Algebra", "Ratios", "Geometry", "Data", "Inference", "Grammar", "Vocabulary"];
const LAPTOP: Device = { touch: false, width: 1440, height: 900, utcOffset: 300 };
const PHONE: Device = { touch: true, width: 390, height: 844, utcOffset: 300 };
const FAMILY_PC: Device = { touch: false, width: 1920, height: 1080, utcOffset: 300 };

interface Question {
  id: string;
  skill: string;
  level: number;
  words: number;
  /** The share of wrong answers each wrong choice draws: friends who learned it the same way
   *  pick the same one. */
  wrongs: number[];
}

function question(r: Rng, n: number, level: number): Question {
  const top = r.between(0.4, 0.85);
  const rest = 1 - top;
  const second = rest * r.between(0.5, 0.8);
  const skill = SKILLS[r.int(0, SKILLS.length - 1)];
  const reading = SKILLS.indexOf(skill) >= 4;
  return {
    id: `q${n}`,
    skill,
    level,
    words: reading ? r.int(60, 160) : r.int(18, 80),
    wrongs: [top, second, rest - second],
  };
}

const LETTERS = ["A", "B", "C", "D"];
function pickWrong(r: Rng, q: Question): string {
  const x = r.next();
  const i = x < q.wrongs[0] ? 0 : x < q.wrongs[0] + q.wrongs[1] ? 1 : 2;
  return LETTERS[i + 1];
}
const shareOf = (q: Question, answer: string) => q.wrongs[LETTERS.indexOf(answer) - 1] ?? null;

interface Student {
  profile: Profile;
  /** Honest accuracy at levels 1 to 7 on day 0 and day 60. */
  start: number;
  end: number;
  readsPerSec: number;
  solveMs: number;
  leaves: number;
  exam: number;
  cheat: number;
}

function student(r: Rng, profile: Profile): Student {
  const base = r.between(0.45, 0.8);
  const s: Student = {
    profile,
    start: base,
    end: base + r.between(-0.03, 0.08),
    readsPerSec: r.between(3, 5.5),
    solveMs: r.between(25_000, 55_000),
    leaves: r.between(0.01, 0.05),
    exam: r.between(0, 0.12),
    cheat: 0,
  };
  if (profile === "fast reader") s.readsPerSec = r.between(6, 9);
  if (profile === "strong") s.start = s.end = r.between(0.85, 0.95);
  if (profile === "steady improver") {
    s.start = r.between(0.3, 0.45);
    s.end = r.between(0.8, 0.92);
  }
  if (profile === "distracted" || profile === "bad wifi") s.leaves = r.between(0.15, 0.35);
  if (profile === "nervous in exams") s.exam = r.between(0.2, 0.35);
  if (profile === "looks answers up in another tab") s.cheat = r.between(0.5, 1);
  if (profile === "asks a phone, never leaves the page") s.cheat = r.between(0.5, 1);
  if (profile === "screenshots questions out") s.cheat = r.between(0.5, 1);
  if (profile === "cheats now and then") s.cheat = r.between(0.1, 0.25);
  return s;
}

/** Honest accuracy on a question of this level on this day. */
function ability(s: Student, level: number, day: number, careless: boolean) {
  const skill = s.start + ((s.end - s.start) * day) / 60;
  const hard = (level - 4) * 0.08;
  let p = skill - hard;
  if (careless && level <= 3) p -= 0.35;
  return Math.min(0.97, Math.max(0.2, p));
}

export interface Month {
  answers: Answer[];
  misses: ClassmateMiss[];
  extraTime: boolean;
  nowMs: number;
}

/** Sixty days of one student, read on day 60 (the last 30 days are the month judged). */
export function simulate(r: Rng, profile: Profile): Month {
  const s = student(r, profile);
  const nowMs = Date.parse("2027-03-01T23:00:00Z");
  const t0 = nowMs - 60 * DAY;
  const answers: Answer[] = [];
  const misses: ClassmateMiss[] = [];
  const mate = student(r, "typical");
  let qn = 0;
  const bank: Question[] = [];
  const careless = profile === "careless on easy";
  const sets = r.int(10, 36);
  const sessions = r.chance(0.4) ? r.int(2, 8) : 0;
  const exams = r.int(0, 2);
  const deviceOf = (day: number) =>
    profile === "shared family devices" || profile === "siblings who study together"
      ? [LAPTOP, PHONE, FAMILY_PC][(day + r.int(0, 2)) % 3]
      : r.chance(0.8)
        ? LAPTOP
        : PHONE;

  const plan: { day: number; kind: "alone" | "exam" | "session" }[] = [
    ...Array.from({ length: sets }, () => ({ day: r.between(0, 60), kind: "alone" as const })),
    ...Array.from({ length: sessions }, () => ({
      day: r.between(0, 60),
      kind: "session" as const,
    })),
    ...Array.from({ length: exams }, () => ({ day: r.between(20, 60), kind: "exam" as const })),
  ].sort((a, b) => a.day - b.day);

  let free = t0;
  plan.forEach((p, k) => {
    // one set at a time: the next begins at least five minutes after the last ends
    const at0 = Math.max(t0 + p.day * DAY, free + 5 * 60_000);
    const size = p.kind === "exam" ? 98 : r.int(8, 20);
    const setId = `${p.kind}-${k}`;
    const hardTilt = p.kind === "exam" ? 0.3 : r.between(0.2, 0.6);
    let device = deviceOf(Math.floor(p.day));
    let at = at0;
    for (let i = 0; i < size; i++) {
      const level = r.chance(hardTilt) ? r.int(5, 7) : r.int(1, 4);
      // now and then a question met before, to be left out
      const q =
        bank.length > 20 && r.chance(0.08)
          ? bank[r.int(0, bank.length - 1)]
          : question(r, qn++, level);
      bank.push(q);
      const honestP = ability(s, q.level, p.day, careless) - (p.kind === "exam" ? s.exam : 0);
      const readMs = (q.words / s.readsPerSec) * 1000;
      let ms = readMs + r.around(s.solveMs * (0.4 + q.level * 0.15), 0.6);
      let right = r.chance(honestP);
      let awayMs = r.chance(s.leaves)
        ? r.around(30_000, 0.7)
        : r.chance(0.2)
          ? r.between(0, 4000)
          : 0;
      let firstWrong = !right || r.chance(0.12);
      const copies = profile === "copies notes" && r.chance(0.35) ? 1 : 0;
      let screenshotKeys = 0;
      let pastes = 0;
      const hard = q.level >= 5;

      // the cheats
      const alone = p.kind === "alone";
      const cheatHere = (rate: number) => hard && r.chance(rate) && (alone || r.chance(0.3));
      switch (profile) {
        case "looks answers up in another tab":
        case "cheats now and then":
          if (cheatHere(s.cheat)) {
            awayMs = r.around(40_000, 0.5);
            right = r.chance(0.95);
            if (r.chance(0.4)) firstWrong = true;
          }
          break;
        case "asks a phone, never leaves the page":
          if (cheatHere(s.cheat)) {
            ms = r.around(45_000, 0.4);
            right = r.chance(0.95);
          }
          break;
        case "screenshots questions out":
          if (cheatHere(s.cheat)) {
            screenshotKeys = 1;
            awayMs = r.around(50_000, 0.5);
            right = r.chance(0.9);
          }
          break;
        case "saw the questions in class":
          // shown these exact questions earlier, somewhere the record cannot see
          if (alone && hard && r.chance(0.3)) {
            ms = readMs * r.between(0.2, 0.6);
            right = r.chance(0.9);
          }
          break;
        case "practiced the official tests elsewhere":
          // worked through released official tests outside Karman: some questions are known
          // already, mostly the hard ones they went over, in practice and in exams alike
          if (r.chance(hard ? 0.45 : 0.1)) {
            ms = readMs * r.between(0.2, 0.6);
            right = r.chance(0.95);
          }
          break;
        case "has the answer list":
          if (alone && r.chance(0.5 + 0.5 * Number(k % 3 === 0))) {
            ms = r.around(3500, 0.15);
            right = r.chance(0.95);
          }
          break;
      }
      if (!right) firstWrong = true;
      ms = Math.max(800, ms);
      at += ms + awayMs;
      const typed = q.skill === "Algebra" && r.chance(0.25);
      if (typed && profile === "copies notes" && r.chance(0.1)) pastes = 1;
      const bad = profile === "bad wifi" && r.chance(0.3);
      if (
        (profile === "shared family devices" || profile === "siblings who study together") &&
        r.chance(0.02)
      )
        device = deviceOf(Math.floor(p.day) + 1);
      const mine: Answer = {
        setId,
        setName: p.kind === "exam" ? "Exam" : "Practice set",
        setAt: at0,
        number: i + 1,
        part: null,
        questionId: q.id,
        skill: q.skill,
        level: q.level,
        right,
        answer: right ? "A" : pickWrong(r, q),
        typed,
        at,
        words: q.words,
        ms: p.kind === "exam" ? Math.round(ms) : bad ? null : Math.round(ms),
        where: p.kind,
        excused: alone && r.chance(0.05),
        record:
          p.kind === "exam" || bad
            ? null
            : {
                activeMs: Math.round(ms),
                awayMs: Math.round(awayMs),
                aways: awayMs > 0 ? 1 : 0,
                firstWrong,
                copies,
                screenshotKeys,
                toolKeys: 0,
                pastes,
                device,
              },
      };
      answers.push(mine);
      free = at;

      // the classmate does the same set within two days, honestly
      if (p.kind !== "session" && r.chance(0.7)) {
        const theirP = ability(mate, q.level, p.day, false);
        const mateWrong = !r.chance(theirP);
        const friend = profile === "studies with a friend";
        // a brother or sister at the same table: the same wrong answer far more often
        const sibling = profile === "siblings who study together";
        if (mateWrong) {
          const theirs =
            (friend && !mine.right && r.chance(0.3)) || (sibling && !mine.right && r.chance(0.6))
              ? mine.answer
              : pickWrong(r, q);
          misses.push({
            id: "mate",
            classmate: "Ben R.",
            questionId: q.id,
            answer: theirs,
            at: at + r.between(-1, 1) * DAY,
            share: shareOf(q, theirs),
          });
          if (profile === "copies a classmate" && alone && r.chance(0.85)) {
            mine.right = false;
            mine.answer = theirs;
            mine.ms = mine.ms && Math.round(r.around(9000, 0.3));
          }
        } else if (profile === "copies a classmate" && alone && r.chance(0.85)) {
          mine.right = true;
          mine.answer = "A";
        }
      }
      if (mine.record && !mine.right) mine.record.firstWrong = true;
    }
  });
  return {
    answers,
    misses,
    extraTime: profile === "typical" && r.chance(0.05),
    nowMs,
  };
}

export interface Tally {
  profile: Profile;
  months: number;
  flagged: number;
}

/** Simulate `months` student months of each profile and count how many reach a tutor. */
export function run(profiles: readonly Profile[], months: number, seed = 1): Tally[] {
  const r = rng(seed);
  return profiles.map((profile) => {
    let flagged = 0;
    for (let i = 0; i < months; i++) {
      const m = simulate(r, profile);
      if (readReport(m.answers, m.misses, m.nowMs, { extraTime: m.extraTime }).flagged)
        flagged += 1;
    }
    return { profile, months, flagged };
  });
}
