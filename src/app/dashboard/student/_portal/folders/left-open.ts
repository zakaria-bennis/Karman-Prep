// What a student left open on the skills page, for as long as the tab is open: a subject's domain, and a domain's
// folders. Coming back from a lesson finds the page as it was; a fresh arrival finds only the first folder open.
import { inFolders } from "@/lib/skills/folders";
import type { Domain } from "../skills72";

const KEY = "karman-skills-open";

function read(): Record<string, string[]> {
  try {
    const kept: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
    return kept && typeof kept === "object" ? (kept as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

/** Null when they have not opened or closed anything there. */
export function leftOpen(place: string): string[] | null {
  const kept = read()[place];
  return Array.isArray(kept) ? kept : null;
}

export function keepOpen(place: string, open: string[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...read(), [place]: open }));
  } catch {
    // no storage: the next visit starts fresh
  }
}

/** The skill whose page was opened last: the folders it is in open at it on the way back. The Library's opening forgets
 *  it, so a fresh visit starts at the top. */
let last: string | null = null;
export const cameBack = () => last;
export const settled = () => void (last = null);

/** A skill's page opens: its folder will stand open when the student comes back. */
export function openedAt(section: string, domain: Domain, skill: string) {
  last = skill;
  const folder = inFolders(domain.name, domain.skills).find((f) =>
    f.skills.some((s) => s.name === skill)
  );
  keepOpen(section, [domain.name]);
  const open = leftOpen(domain.name) ?? [];
  if (folder && !open.includes(folder.name)) keepOpen(domain.name, [...open, folder.name]);
}
