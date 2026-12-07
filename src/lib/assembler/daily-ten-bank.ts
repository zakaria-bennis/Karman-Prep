/*
 * Server only. The questions today's Daily 10 is picked from (daily-ten-run.ts), read light.
 *
 * Live, 2026-12-07: the Daily 10 asked the database for 15 questions from a 45-row window of each
 * skill it might use. About three in four of those rows were generated questions the gate drops, and
 * on the small live machine the read took 24 to 27 seconds, past the 8-second limit, so every new
 * Daily 10 failed. It now asks, for each skill the picker may choose (skillsToLoad), for one question
 * of each level the plan reaches (5 or 7) from a window three times that size. The database ranks a
 * window's picks one per level before a second of any level (catalog_pool_rows level_rank), so the
 * sample reaches the hardest levels a strong student is aimed at (selectDailyTen targetDifficulty).
 * A skill whose sample came back with rows that are all answered is read again, alone, as wide as
 * before, so the light read never brings a repeat the old read would have avoided.
 *
 * Every read of one start shares one deadline (POOL_READ_LIMIT_MS from the first read), so the reads
 * together stay under the start's own limit (START_LIMIT_MS).
 */
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { POOL_READ_LIMIT_MS } from "@/lib/supabase/queries/catalog-pool-rows";
import { loadAdmittedSample, separateVariants, type AdmittedBank } from "./bank";
import type { Section } from "./forms";
import type { Answered } from "./variant-family";

/** Questions asked for each skill: one of each level the plan reaches (window three times that). */
export const dailyPerSkill = (maxDifficulty: number) => Math.max(1, maxDifficulty);
/** A skill whose sample is all answered: the read every skill had before 2026-12-07. */
export const DAILY_WIDE_PER_SKILL = 15;
/** Fewer than this many questions in a section: every other skill is read too. */
const SECTION_MIN = 10;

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
  const options = { answered, student, from, deadline: Date.now() + POOL_READ_LIMIT_MS };
  const read = (ids: readonly string[], perSkill: number) =>
    loadAdmittedSample(ids, access.maxDifficulty, access.practiceSet, perSkill, options);
  const perSkill = dailyPerSkill(access.maxDifficulty);
  // the light read is the bank: when it fails, the start fails with its usual message
  let bank = await read(first, perSkill);
  // Every read after it only adds to a bank that already holds each first skill's full light sample,
  // so a failed or late one is logged and the start goes on with what it has. This is not the partial
  // bank loadAdmittedBank forbids (some skills of a set missing): no skill the light read brought is lost.
  const extra = async (ids: readonly string[], perSkillHere: number, label: string) => {
    try {
      return await read(ids, perSkillHere);
    } catch (error) {
      console.error(`[daily 10] the ${label} read failed; the light sample is kept`, error);
      return null;
    }
  };
  const spent = spentSkills(bank, first, answered);
  if (spent.length) {
    const wide = await extra(spent, DAILY_WIDE_PER_SKILL, "widened");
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
  const perSection = (section: Section) => bank.items.filter((i) => i.section === section).length;
  if (perSection("reading") < SECTION_MIN || perSection("math") < SECTION_MIN) {
    // too few in the first skills (small pools): widen to every skill
    const rest = CATALOG_SKILLS.map((skill) => skill.id).filter((id) => !first.includes(id));
    const more = await extra(rest, perSkill, "every-skill");
    if (more) bank = joined(bank, more, answered);
  }
  return bank;
}
