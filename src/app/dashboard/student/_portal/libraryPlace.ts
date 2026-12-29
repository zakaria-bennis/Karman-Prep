// Where a student is in the Library, and the address of each place there (founder, 2026-12-27: Skills and Full library
// each open a page of their own). Every one is a step in the browser's history, as the tabs are, so Back goes from a
// skill to its folder, from there to the Library, and a reload stays where it was:
//   ?page=library                                       the opening: the two halves
//   ?page=library&subject=math&view=skills              a subject's skills, in their folders
//   ?page=library&subject=math                          its full library
//   ?page=library&subject=math&domain=algebra           one domain, or one level ("not-started")
//   ...&skill=m-circles                                 a skill's page, opened from any of those
// ?skill= alone is enough for a link from elsewhere (skillLink.ts): its page leads back to its domain.
import { STANDINGS } from "@/lib/play/mastery";
import { SKILLS72 } from "@/lib/skills/ids72";
import type { OpenSkill } from "./SkillPage";
import { SECTIONS, type Domain, type Section } from "./skills72";
import { skillLinked } from "./skillLink";

export interface LibraryPlace {
  section: Section | null;
  /** The subject's skills in their folders, rather than its full library. */
  folders: boolean;
  /** A domain, or a level (one of STANDINGS). */
  domain: string | null;
  skill: OpenSkill | null;
}

export const LIBRARY: LibraryPlace = { section: null, folders: false, domain: null, skill: null };

/** What the Library writes in the address. */
export const PLACE_KEYS = ["subject", "view", "domain", "skill"] as const;

const slug = (name: string) => name.toLowerCase().replace(/[^a-z]+/g, "-");
const find = <T extends string>(names: readonly T[], asked: string | null) =>
  asked === null ? undefined : names.find((n) => slug(n) === asked);

/** The place an address names. An address nobody wrote opens the nearest place there is. */
export function placeIn(q: URLSearchParams, skills: Record<Section, Domain[]>): LibraryPlace {
  const linked = skillLinked(q.get("skill"), skills);
  const section = linked?.section ?? find(SECTIONS, q.get("subject"));
  if (!section) return LIBRARY;
  const folders = find(SECTIONS, q.get("subject")) === section && q.get("view") === "skills";
  if (folders) return { section, folders, domain: null, skill: linked?.skill ?? null };
  const names = [
    ...new Set(SKILLS72.filter((s) => s.section === section).map((s) => s.domain)),
    ...STANDINGS,
  ];
  const domain = find(names, q.get("domain")) ?? linked?.domain ?? null;
  return { section, folders, domain, skill: linked && { ...linked.skill, domain: domain! } };
}

/** The address of a place, without the page's own part: one string for one place. */
export function addressOf({ section, folders, domain, skill }: LibraryPlace): string {
  const q = new URLSearchParams();
  if (section) q.set("subject", slug(section));
  if (section && folders) q.set("view", "skills");
  if (domain && !folders) q.set("domain", slug(domain));
  const id = skill && SKILLS72.find((s) => s.name === skill.name)?.id;
  if (id) q.set("skill", id);
  return q.toString();
}
