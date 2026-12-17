// The Settings folders: their names and their three sets (Settings.tsx). The shell's heading reads them
// too, to name the open folder before the screen is known (Heading.tsx), without loading Settings.
import type { PortalData } from "@/lib/portal/data";
import type { Plan } from "./plans";
import type { FolderKey } from "./SettingsPanes";

export const NAMES: Record<FolderKey, string> = {
  profile: "Profile",
  people: "Parent, tutor and class",
  sat: "My SAT",
  scholarship: "Scholarship",
  look: "Display",
  quiz: "Quizzes and calculator",
  notify: "Notifications",
  plan: "Plan and billing",
  calendars: "Calendar sync",
};

/* The folders in three sets, so a student looks in the right place first: who they are, how the
   portal looks, and the account itself. */
export function setsFor(plan: Plan, cohort: boolean): { name: string; keys: FolderKey[] }[] {
  return [
    {
      name: "You",
      keys: ["profile", "people", "sat", ...(cohort ? ["scholarship" as const] : [])],
    },
    { name: "Preferences", keys: ["look", "quiz", "notify"] },
    {
      name: "Account",
      keys: ["plan", ...(plan === "practice" ? [] : ["calendars" as const])],
    },
  ];
}

/** Whether the Scholarship folder shows: it stays after the Cohort plan ends for a student who bought
 *  it, since the claim comes after the SAT (visibility only, no closing day yet; plans/claim-window.ts). */
export const hasCohort = (real: PortalData | null, plan: Plan) =>
  real ? real.planId === "cohort" || real.heldCohort === true : plan === "cohort";

/** The folder ?folder= opens first, if this student has it. */
export function askedFolder(
  folder: string | null | undefined,
  plan: Plan,
  cohort: boolean
): FolderKey | null {
  const keys: string[] = setsFor(plan, cohort).flatMap((set) => set.keys);
  return folder && keys.includes(folder) ? (folder as FolderKey) : null;
}
