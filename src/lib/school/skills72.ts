/*
 * The school portal on the 72 skills the student portal uses (src/lib/skills/ids72.ts), in their
 * four Reading and Writing and four Math Domains. A teacher assigns one of the 72, the student
 * practices that skill set, and the roster shows each student's level on each of the 72.
 *
 * Assignments made before 2026-11-29 hold an old sub-skill or catalog skill id. Until the migration
 * 20261129200000_school_assignments_skills72.sql rewrites them, every read goes through `target72`,
 * which turns an old id into the one of the 72 the bridge files it under
 * (src/lib/portal/skill-bridge.ts). After the migration it is a no-op.
 *
 * Pure data and arithmetic.
 */
import type { SkillLevel } from "@/components/portal/skill-levels";
import { SKILL_DOMAINS } from "@/data/curriculum/skill-catalog";
import { BRIDGE, bridgedLevel, type PortalLevel } from "@/lib/portal/skill-bridge";
import { SKILLS72, isSkill72Id, skill72, type Section72 } from "@/lib/skills/ids72";

/** The prefix the student portal's skill sets store as their scope (src/lib/play/server). */
const SET72 = "set72:";

const ID_OF_NAME = new Map(SKILLS72.map((s) => [s.name, s.id]));

/**
 * Every one of the 72 a practice id stands for: one of the 72 itself (or its skill set's scope),
 * an old sub-skill (each of the 72 that reads it), or an old catalog skill (each of the 72 that
 * reads one of its sub-skills). Empty for anything else.
 */
export function skills72Of(raw: string): string[] {
  const id = raw.startsWith(SET72) ? raw.slice(SET72.length) : raw;
  if (isSkill72Id(id)) return [id];
  const out: string[] = [];
  for (const [name, subs] of Object.entries(BRIDGE)) {
    const reads = subs.some((s) => s === id || s.split("--")[0] === id);
    const skillId = ID_OF_NAME.get(name);
    if (reads && skillId && !out.includes(skillId)) out.push(skillId);
  }
  return out;
}

/** The one of the 72 an assignment's target means: itself, or where the bridge files an old id. */
export const target72 = (raw: string): string | null => skills72Of(raw)[0] ?? null;

/** Where a student starts one of the 72: its page in the portal's Library, then its skill set. */
export const skill72Href = (id: string): string =>
  `/dashboard/student?page=library&skill=${encodeURIComponent(id)}`;

export interface Domain72 {
  /** The Domain's id, as Domain quizzes store it (SKILL_DOMAINS). */
  id: string;
  label: string;
  section: Section72;
  skills: { id: string; name: string }[];
}

/** The eight Domains in the Library's order, Reading and Writing first, each with its skills. */
export const DOMAINS72: readonly Domain72[] = (() => {
  const out: Domain72[] = [];
  for (const s of SKILLS72) {
    let d = out.find((x) => x.label === s.domain);
    if (!d) {
      const id = SKILL_DOMAINS.find((x) => x.label === s.domain)?.id ?? s.domain;
      d = { id, label: s.domain, section: s.section, skills: [] };
      out.push(d);
    }
    d.skills.push({ id: s.id, name: s.name });
  }
  return out;
})();

export interface Domain72Levels extends Domain72 {
  skills: { id: string; name: string; level: PortalLevel }[];
}

/**
 * A student's level on each of the 72, by Domain, from their sub-skill levels: the same reading
 * the student's own portal makes (bridgedLevel), in its four levels (Not started, Learning,
 * Understanding, Proficient).
 */
export function levels72(
  subLevels: ReadonlyMap<string, SkillLevel>,
  /** The levels the skill set and Daily 10 rules saved, by 72-skill id: read first, as the student's
   *  own portal and the quiz read them (data audit, 2026-12-04). */
  saved: ReadonlyMap<string, number> = new Map()
): Domain72Levels[] {
  return DOMAINS72.map((d) => ({
    ...d,
    skills: d.skills.map((k) => ({
      ...k,
      level:
        (saved.get(k.id) as PortalLevel | undefined) ??
        bridgedLevel(skill72(k.id)?.name ?? "", subLevels),
    })),
  }));
}

/** Share of the way to Proficient across all 72, 0 to 100. */
export function percent72(domains: readonly Domain72Levels[]): number {
  const all = domains.flatMap((d) => d.skills.map((k) => k.level));
  if (!all.length) return 0;
  return Math.round((all.reduce<number>((a, b) => a + b, 0) / (all.length * 3)) * 100);
}

/** The roster's squares draw the five stored levels; the portal's four map onto them as the
 *  student sees them (Learning, Understanding, Proficient as the top square). */
export const squareLevel = (level: PortalLevel): SkillLevel => ([0, 2, 3, 4] as const)[level];

/** Skills at Understanding or above in one Domain, for its spoken label. */
export const strong72 = (d: Domain72Levels): number => d.skills.filter((k) => k.level >= 2).length;
