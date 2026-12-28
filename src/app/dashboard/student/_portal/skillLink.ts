// ?skill=<one of the skills> is the address of that skill's page in the Library: the full-length exam's Reinforce links
// land here (founder, 2026-11-22 round 2), and so do a card, an email, a reload and Back. The portal opens on it: until
// 2026-12-26 the Library's front page was drawn first and the skill only once the page's code had come, seconds later
// on a slow phone, and a link from inside the portal lost the skill again.
import { skill72 } from "@/lib/skills/ids72";
import { everySkill, type Found } from "./progressBreakdowns";
import type { OpenSkill } from "./SkillPage";
import type { Domain } from "./skills72";

export type { Found };

/** The skill as its page opens it: at the student's own level, not the stand-in a found skill may carry. */
export function withLevel(
  found: Omit<Found, "skill"> & { skill: Omit<OpenSkill, "domain"> },
  skills: Record<Found["section"], Domain[]>
): OpenSkill {
  const mine = skills[found.section]
    .flatMap((d) => d.skills)
    .find((k) => k.name === found.skill.name);
  return { ...(mine ?? found.skill), domain: found.domain };
}

const find = (asked: string | null): Found | undefined => {
  const name = asked && skill72(asked)?.name;
  return name ? everySkill.find((f) => f.skill.name === name) : undefined;
};

/** Whether an address names a skill's page. */
export const namesSkill = (asked: string | null) => find(asked) !== undefined;

/** The skill an address names, or null: none, or none of the skills. */
export function skillLinked(asked: string | null, skills: Record<Found["section"], Domain[]>) {
  const found = find(asked);
  return found
    ? { section: found.section, domain: found.domain, skill: withLevel(found, skills) }
    : null;
}
