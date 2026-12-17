// The bar for telling a tutor (founder, 2026-12-16: "a reasonable expectation of cheating before we
// tell the tutor"). In one sentence, as in docs/integrity/signals.md:
//
//   A tutor is told only when two different kinds of evidence, each one an honest student would
//   show less than once in a thousand months, appear across at least two sets or days, and at
//   least one of them is leaving the page; or when leaving the page is so strong that chance is
//   out of the question (under one in a million) and repeats in three sets on three different
//   days. Speed, the hard and easy split and "better alone than watched" never decide it together:
//   a student who knows the questions already shows all three. Matching a classmate, a rise on
//   hard questions, a second device and copying only ever support.
//
// Pure. Innocent causes are taken out before any kind is counted: questions met before, hints,
// time trials, answers during a live session, answers with no browser stopwatch (a dropped
// connection), and, for a student with extra time set, the comparison with timed work.
import {
  DIRECT,
  FAMILY,
  RULES,
  away,
  captured,
  classmate,
  devices,
  fast,
  firstMeetings,
  gap,
  rise,
  split,
  steady,
  switched,
  type Answer,
  type ClassmateMiss,
  type Finding,
  type Kind,
} from "./signals";

/** May stand alone when repeated across three sets on three days. Never speed (founder,
 *  2026-12-17), never the classmate check (review, 2026-12-17). */
const STRONG: ReadonlySet<Kind> = new Set<Kind>(["away", "switch"]);
const ALONE = { sets: 3, days: 3 };

export interface Report {
  /** True only when the bar above is met. */
  flagged: boolean;
  /** At most three lines for the card, strongest first. */
  lines: string[];
  /** Every finding, main kinds first, for "See the questions". */
  findings: Finding[];
  /** The newest answer behind a counted finding: a dismissal holds until something newer. */
  latest: number;
}

const counts = (f: Finding) =>
  FAMILY[f.kind] !== null && (f.chance === null || f.chance <= RULES.chance);
const strength = (f: Finding) => (f.chance === null ? 1e-4 : f.chance);

export function verdict(findings: readonly Finding[]): Report {
  const main = findings.filter(counts).sort((a, b) => strength(a) - strength(b));
  const families = new Set(main.map((f) => FAMILY[f.kind]));
  const sets = new Set(main.flatMap((f) => f.sets));
  const days = new Set(main.flatMap((f) => f.days));
  const direct = [...families].some((x) => x !== null && DIRECT.has(x));
  const twoKinds = families.size >= 2 && direct && (sets.size >= 2 || days.size >= 2);
  const alone = main.some(
    (f) =>
      STRONG.has(f.kind) &&
      (f.chance === null || f.chance <= RULES.aloneChance) &&
      f.sets.length >= ALONE.sets &&
      f.days.length >= ALONE.days
  );
  const flagged = twoKinds || alone;
  if (!flagged) return { flagged: false, lines: [], findings: [], latest: 0 };
  const support = findings.filter((f) => FAMILY[f.kind] === null);
  const shown = [...main, ...support];
  return {
    flagged,
    lines: shown.slice(0, 3).map((f) => f.line),
    findings: shown,
    latest: Math.max(...main.map((f) => f.latest)),
  };
}

export interface Context {
  /** The student has extra time set (Settings), so timed work is not a fair comparison. */
  extraTime: boolean;
}

/** Every kind for one student. `answers` is everything read (the last 60 days); only answers from
 *  the last 30 can be evidence. */
export function findAll(
  answers: readonly Answer[],
  misses: readonly ClassmateMiss[],
  nowMs: number,
  ctx: Context
): Finding[] {
  const since = nowMs - RULES.showDays * 86_400_000;
  const first = firstMeetings(answers);
  const usable = answers.filter((a) => !a.excused && first.has(a));
  const recent = usable.filter((a) => a.setAt >= since);
  const alone = recent.filter((a) => a.where === "alone");
  if (alone.length === 0) return [];
  const watched = recent.filter((a) => a.where !== "alone");
  return [
    fast(alone),
    steady(alone),
    away(alone),
    switched(alone),
    split(alone),
    ctx.extraTime ? null : gap(alone, watched),
    classmate(
      recent.filter((a) => a.where !== "session"),
      misses
    ),
    devices(alone),
    captured(alone),
    rise(
      usable.filter((a) => a.where === "alone"),
      alone
    ),
  ].filter((f): f is Finding => f !== null);
}

export function readReport(
  answers: readonly Answer[],
  misses: readonly ClassmateMiss[],
  nowMs: number,
  ctx: Context
): Report {
  return verdict(findAll(answers, misses, nowMs, ctx));
}
