// How far a signed-in student really is toward each character (Rewards). Worked out from what the
// portal already reads (skill levels, full-length exams, the longest streak and lifetime coins) and from
// what only the challenges ask for (src/lib/portal/challenge-counts.ts). Once a challenge is met the
// character is the student's for good (founder, 2026-12-26): the server keeps it (src/lib/portal/characters-kept.ts).
import { STRONG_LEVEL } from "@/lib/play/mastery";
import type { ChallengeCounts } from "@/lib/portal/challenge-counts";
import type { PortalData } from "@/lib/portal/data";
import { CHARACTERS, type Character } from "./rewardsData";
import { buildSkills, type Domain, type Section } from "./skills72";
import type { Exam } from "./progressData";

export type Facts = {
  skills: Record<Section, Domain[]>;
  exams: readonly Exam[];
  bestStreak: number;
  lifetimeCoins: number;
  counts: ChallengeCounts;
};

const proficient = (domains: Domain[]) =>
  domains.reduce((n, d) => n + d.skills.filter((s) => s.level >= STRONG_LEVEL).length, 0);

/** The character with the student's own progress. */
export function withProgress(c: Character, f: Facts): Character {
  const all = [...f.skills["Reading and Writing"], ...f.skills.Math];
  const first = f.exams[0]?.score;
  // the highest since: a goal once reached is not taken back by a lower exam after it
  const top = Math.max(...f.exams.map((e) => e.score));
  const best = all
    .map((d) => ({
      n: d.skills.filter((s) => s.level >= STRONG_LEVEL).length,
      of: d.skills.length,
    }))
    .sort((a, b) => b.n / b.of - a.n / a.of)[0];
  const done: Record<string, number> = {
    Karman: 1,
    Juniper: proficient(f.skills["Reading and Writing"]),
    Thistle: proficient(f.skills.Math),
    Bruno: f.bestStreak,
    Hazel: f.lifetimeCoins,
    Clover: f.counts.trials,
    Maple: f.counts.dailyRow,
    Pebble: f.counts.endlessRow,
    Sable: f.counts.perfect,
    Cinder: f.counts.lookedBack,
    Barley: f.counts.heldTop,
    Reed: f.exams.length,
    Willow: first !== undefined ? top - first : 0,
    Flint: f.exams.length,
  };
  if (c.name === "Rowan" && best) return { ...c, done: Math.min(best.n, best.of), of: best.of };
  // every skill there is, however many that is
  if (c.name === "Saffron") {
    const of = all.reduce((n, d) => n + d.skills.length, 0);
    return { ...c, done: proficient(all), of };
  }
  return { ...c, done: Math.min(done[c.name] ?? 0, c.of) };
}

/** What the characters are worked out from, as the portal has read it. */
export type CrewData = Pick<
  PortalData,
  "skills" | "student" | "bestStreak" | "rewards" | "challenges"
>;

const progressOf = (data: CrewData) => {
  const facts: Facts = {
    skills: buildSkills(data.skills),
    exams: data.student.exams,
    bestStreak: data.bestStreak,
    lifetimeCoins: data.rewards.lifetime,
    counts: data.challenges,
  };
  return CHARACTERS.map((c) => withProgress(c, facts));
};
export const isUnlocked = (c: Character) => c.done >= c.of;

/** The characters whose challenge is met right now, by their faces. Karman is everyone's and is not among them. */
export const metNow = (data: CrewData): string[] =>
  progressOf(data)
    .filter((c) => c.face !== "fox" && isUnlocked(c))
    .map((c) => c.face);

/** All 16 with a signed-in student's own progress. One unlocked before stays unlocked, and so does the one they have
 *  now, whatever has happened to its challenge since. The page and the server's check (switch-character.ts) both ask
 *  here. */
export const crewOf = (data: CrewData, now: string) =>
  progressOf(data).map((c) =>
    c.face === now || data.rewards.unlocked.includes(c.face) ? { ...c, done: c.of } : c
  );
