// What a student left open on the skills page, for as long as the tab is open: a subject's domain, and a domain's
// folders. Coming back from a lesson finds the page as it was; a fresh arrival finds only the first folder open.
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

/** The skill whose page was opened from the folders, once its way back is pressed: they open where it is. */
let back: { section: string; skill: string } | null = null;
export const comeBack = (section: string, skill: string) => void (back = { section, skill });
export const cameBack = () => back;
export const settled = () => void (back = null);
