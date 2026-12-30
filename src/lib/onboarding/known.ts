// What a visitor has already told us, kept in their browser so no later form asks it again (founder,
// 2026-11-25: "they're not filling out the same thing twice"). The sign-up questions write it; the cohort
// reservation and the registration after it read it and leave out the steps it answers.
import { classesSchema, type Classes } from "@/lib/study-plan/classes";

export type KnownRole = "student" | "parent";
export interface Known {
  role?: KnownRole;
  /** The SAT they are taking, YYYY-MM-DD, or "" when they said they are not sure. */
  satDate?: string;
  /** Their latest score, as typed ("1180"). */
  score?: string;
  /** They have not taken an SAT yet. */
  noScore?: boolean;
  goal?: string;
  /** Hours a week they can give the SAT, as picked (2, 5, 8 or 12). */
  hours?: number;
  /** Their math and English classes (lib/study-plan/classes.ts). */
  classes?: Classes;
}

/** The classes kept in this browser, when they are ones we still offer. */
export function knownClasses(known: Known): Classes | null {
  const read = classesSchema.safeParse(known.classes);
  return read.success ? read.data : null;
}

const KEY = "karman:known";

export function readKnown(): Known {
  try {
    const kept = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Known;
    return kept && typeof kept === "object" ? kept : {};
  } catch {
    // a private window may refuse storage: nothing is known, so every question is asked
    return {};
  }
}

/** Adds to what is known. An empty answer never wipes a real one, except the SAT date's: "" is an answer there,
 *  "not sure yet". */
export function keepKnown(patch: Known): void {
  try {
    const next: Known = { ...readKnown() };
    for (const [key, value] of Object.entries(patch) as [keyof Known, never][])
      if (value !== undefined && value !== null && (value !== "" || key === "satDate"))
        next[key] = value;
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // see above
  }
}
