/*
 * Server only. The questions today's Daily 10 is picked from (daily-ten-run.ts), read light.
 *
 * Live, 2026-12-07: the Daily 10 asked the database for 15 questions from a 45-row window of each
 * skill it might use. About three in four of those rows were generated questions the gate drops, and
 * on the small live machine the read took 24 to 27 seconds, past the 8-second limit, so every new
 * Daily 10 failed. It now asks, for each skill the picker may choose (skillsToLoad), for one question
 * of each level the plan reaches (6 on core plans, 7 on Pro) from a window three times that size. The database ranks a
 * window's picks one per level before a second of any level (catalog_pool_rows level_rank), so the
 * sample reaches the hardest levels a strong student is aimed at (selectDailyTen targetDifficulty).
 * A skill whose sample came back with rows that are all answered is read again, alone, as wide as
 * before, so the light read never brings a repeat the old read would have avoided.
 *
 * Every read of one start shares one deadline: POOL_READ_LIMIT_MS from the first read, and never later
 * than START_AFTER_BANK_MS before the start's own limit (START_LIMIT_MS), so the reads cannot outlive
 * the start when the reads before them were slow.
 *
 * A Daily 10 is never short: when a section has fewer than DAILY_TEN_PER_SECTION skills with a
 * question, every other skill is read too, and that read failing, or a section still short after it,
 * fails the start with its usual message (Try again).
 */
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { DAILY_TEN_PER_SECTION } from "@/lib/daily-ten/select";
import { startEndsAt } from "@/lib/perf/start-timing";
import { POOL_READ_LIMIT_MS } from "@/lib/supabase/queries/catalog-pool-rows";
import { loadAdmittedSample, separateVariants, type AdmittedBank } from "./bank";
import type { Section } from "./forms";
import type { Answered } from "./variant-family";

/** Questions asked for each skill: one of each level the plan reaches (window three times that). */
export const dailyPerSkill = (maxDifficulty: number) => Math.max(1, maxDifficulty);
/** A skill whose sample is all answered: the read every skill had before 2026-12-07. */
export const DAILY_WIDE_PER_SKILL = 15;
/** Left of the start's limit after the bank's reads, for the reviews and the save. */
export const START_AFTER_BANK_MS = 1000;

/** A section's skills with at least one question: the picker takes one question a skill, so a section
 *  needs DAILY_TEN_PER_SECTION of them, however many questions each holds. */
export function skillsIn(bank: AdmittedBank, section: Section): number {
  return new Set(bank.items.filter((i) => i.section === section).map((i) => i.skillId)).size;
}

/** Thrown when the start cannot give each section its picks: the start fails, never a short ten. Its
 *  message matches no student sentence, so the student sees the one a timed-out start shows ("We could
 *  not finish that. Your saved answers are safe. Try again."), not "Try another skill": a Daily 10 has
 *  no skill to pick. */
export class ShortDailyBankError extends Error {
  constructor() {
    super("The Daily 10 is short of questions");
    this.name = "ShortDailyBankError";
  }
}

type Access = { maxDifficulty: number; practiceSet: boolean };

/** Two loads as one bank: one member of a variant family across both (variant-family.ts). */
function joined(a: AdmittedBank, b: AdmittedBank, answered: Answered): AdmittedBank {
  return separateVariants(
    { items: [...a.items, ...b.items], snapshots: new Map([...a.snapshots, ...b.snapshots]) },
    answered
  );
}

/** Skills of `skillIds` whose sample in `bank` has questions, every one answered by the student. A
 *  skill with no questions at all is not spent: a wider window of a pool that small (a Practice plan's
 *  set at a low cap) finds nothing more, and reading it on every start would cost every start. */
export function spentSkills(
  bank: AdmittedBank,
  skillIds: readonly string[],
  answered: Answered
): string[] {
  const seen = new Set(bank.items.map((i) => i.skillId));
  const open = new Set(bank.items.filter((i) => !answered.has(i.id)).map((i) => i.skillId));
  return skillIds.filter((id) => seen.has(id) && !open.has(id));
}

/** The Daily 10's bank for `first` (skillsToLoad): a light sample of each, a skill widened alone when
 *  its sample is all answered, and every other skill when a section is still short. `student` ranks
 *  the questions they never answered first inside each level of a window (catalog_pool_rows
 *  p_student), so a level's one question is a fresh one whenever the window holds one. `from` fixes
 *  the window start (comparisons only). */
export async function loadDailyBank(
  first: readonly string[],
  access: Access,
  answered: Answered,
  student?: string,
  from?: string
): Promise<AdmittedBank> {
  const ends = startEndsAt();
  const deadline = Math.min(
    Date.now() + POOL_READ_LIMIT_MS,
    ends === undefined ? Infinity : ends - START_AFTER_BANK_MS
  );
  const options = { answered, student, from, deadline };
  const read = (ids: readonly string[], perSkill: number) =>
    loadAdmittedSample(ids, access.maxDifficulty, access.practiceSet, perSkill, options);
  const perSkill = dailyPerSkill(access.maxDifficulty);
  // the light read is the bank: when it fails, the start fails with its usual message
  let bank = await read(first, perSkill);
  const spent = spentSkills(bank, first, answered);
  if (spent.length) {
    // The widened read only swaps repeats for fresh questions in skills the light read already filled,
    // so when it fails or is late it is logged and the start goes on with the light sample: no skill is
    // lost, and the section check below still guards the ten.
    const wide = await read(spent, DAILY_WIDE_PER_SKILL).catch((error) => {
      console.error("[daily 10] the widened read failed; the light sample is kept", error);
      return null;
    });
    if (wide) {
      // the wide window holds the light one: the spent skills' light rows are replaced, not repeated
      const gone = new Set(spent);
      const kept = bank.items.filter((i) => !gone.has(i.skillId));
      const keptIds = new Set(kept.map((i) => i.id));
      bank = joined(
        {
          items: kept,
          snapshots: new Map([...bank.snapshots].filter(([id]) => keptIds.has(id))),
        },
        wide,
        answered
      );
    }
  }
  const short = () =>
    skillsIn(bank, "reading") < DAILY_TEN_PER_SECTION ||
    skillsIn(bank, "math") < DAILY_TEN_PER_SECTION;
  if (short()) {
    // too few skills in the first ones (small pools): every other skill too; a failure fails the start
    const rest = CATALOG_SKILLS.map((skill) => skill.id).filter((id) => !first.includes(id));
    bank = joined(bank, await read(rest, perSkill), answered);
    if (short()) throw new ShortDailyBankError();
  }
  return bank;
}
