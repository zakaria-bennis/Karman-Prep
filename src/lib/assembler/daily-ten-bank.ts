/*
 * Server only. The questions today's Daily 10 is picked from (daily-ten-run.ts), read light.
 *
 * Live, 2026-12-07: the Daily 10 asked the database for 15 questions from a 45-row window of each
 * skill it might use. About three in four of those rows were generated questions the gate drops, and
 * on the small live machine the read took 24 to 27 seconds, past the 8-second limit, so every new
 * Daily 10 failed. It now asks for 4 from a 12-row window of each skill the picker may choose
 * (skillsToLoad), about a quarter of the work. A skill whose sample holds no question the student
 * has not answered is read again, alone, as wide as before, so the light read never brings a repeat
 * the old read would have avoided.
 */
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { loadAdmittedSample, separateVariants, type AdmittedBank } from "./bank";
import type { Section } from "./forms";
import type { Answered } from "./variant-family";

/** Questions asked for each skill (from a window of three times as many). */
export const DAILY_PER_SKILL = 4;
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

/** Skills of `skillIds` with no question in `bank` that the student has not answered. */
export function spentSkills(
  bank: AdmittedBank,
  skillIds: readonly string[],
  answered: Answered
): string[] {
  const open = new Set(bank.items.filter((i) => !answered.has(i.id)).map((i) => i.skillId));
  return skillIds.filter((id) => !open.has(id));
}

/** The Daily 10's bank for `first` (skillsToLoad): a light sample of each, a skill widened alone when
 *  its sample is all answered, and every other skill when a section is still short. `from` fixes the
 *  window start (comparisons only). */
export async function loadDailyBank(
  first: readonly string[],
  access: Access,
  answered: Answered,
  from?: string
): Promise<AdmittedBank> {
  const options = { answered, from };
  const read = (ids: readonly string[], perSkill: number) =>
    loadAdmittedSample(ids, access.maxDifficulty, access.practiceSet, perSkill, options);
  let bank = await read(first, DAILY_PER_SKILL);
  const spent = spentSkills(bank, first, answered);
  if (spent.length) {
    // the wide window holds the light one: the spent skills' light rows are replaced, not repeated
    const gone = new Set(spent);
    const kept = bank.items.filter((i) => !gone.has(i.skillId));
    const keptIds = new Set(kept.map((i) => i.id));
    bank = joined(
      {
        items: kept,
        snapshots: new Map([...bank.snapshots].filter(([id]) => keptIds.has(id))),
      },
      await read(spent, DAILY_WIDE_PER_SKILL),
      answered
    );
  }
  const perSection = (section: Section) => bank.items.filter((i) => i.section === section).length;
  if (perSection("reading") < SECTION_MIN || perSection("math") < SECTION_MIN) {
    // too few in the first skills (small pools): widen to every skill
    const rest = CATALOG_SKILLS.map((skill) => skill.id).filter((id) => !first.includes(id));
    bank = joined(bank, await read(rest, DAILY_PER_SKILL), answered);
  }
  return bank;
}
