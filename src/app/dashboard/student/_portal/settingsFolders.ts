// The Settings folders: their names and their three sets (Settings.tsx). The shell's heading reads them
// too, to name the open folder before the screen is known (Heading.tsx), without loading Settings.
import { COHORT_SCHOLARSHIP } from "@/lib/marketing/offer";
import type { PortalData } from "@/lib/portal/data";
import type { Plan } from "./plans";
import type { FolderKey } from "./SettingsPanes";

export const NAMES: Record<FolderKey, string> = {
  profile: "Profile",
  people: "Parent, tutor and class",
  sat: "My SAT",
  scholarship: COHORT_SCHOLARSHIP.name,
  guarantee: "Guarantee",
  look: "Display",
  quiz: "Quizzes and calculator",
  notify: "Notifications",
  plan: "Plan and billing",
  calendars: "Calendar sync",
};

/* The folders in three sets, so a student looks in the right place first: who they are, how the
   portal looks, and the account itself. */
export function setsFor(
  plan: Plan,
  scholarship: boolean,
  guarantee = false
): { name: string; keys: FolderKey[] }[] {
  return [
    {
      name: "You",
      keys: [
        "profile",
        "people",
        "sat",
        ...(guarantee ? ["guarantee" as const] : []),
        ...(scholarship ? ["scholarship" as const] : []),
      ],
    },
    {
      name: "Preferences",
      // a plan with no sessions has nothing to be reminded of (founder, 2026-12-30)
      keys: ["look", "quiz", ...(plan === "practice" ? [] : ["notify" as const])],
    },
    {
      name: "Account",
      keys: ["plan", ...(plan === "practice" ? [] : ["calendars" as const])],
    },
  ];
}

/** Whether the Scholarship folder shows: only for a class the scholarship is for, and after that class's
 *  plan ends too, since the claim comes after the SAT (visibility only, no closing day yet; scholarship/offered.ts). */
export const hasScholarship = (real: PortalData | null, plan: Plan) =>
  real ? real.scholarship === true : plan === "cohort";

/** Whether the Guarantee folder holds the advertisement (GuaranteeAds.tsx) and not a checklist: a
 *  Free student, or one on Pro from their school, whom no guarantee covers. A student whose Pro comes from an
 *  outside tutor is not sold one (founder, 2026-12-31), and has no Guarantee folder. */
export const sellsGuarantee = (real: PortalData | null) =>
  real !== null &&
  // a Pro plan waiting for its payment is not sold again: Plan and billing has the way to pay
  !real.proOverdue &&
  !real.proFromTutor &&
  real.proGuarantee?.covered !== true &&
  (real.planId === "free" || real.planId === "practice");

/** Whether the Guarantee folder shows: a student the Pro guarantee covers (pro-guarantee/store.ts),
 *  and a student on Free, or on Pro from their school, who is shown what a guarantee would do; on the design
 *  page, the Free and Pro menu. */
export const hasGuarantee = (real: PortalData | null, plan: Plan) =>
  real ? real.proGuarantee?.covered === true || sellsGuarantee(real) : plan === "practice";

/** The folder ?folder= opens first, if this student has it. */
export function askedFolder(
  folder: string | null | undefined,
  plan: Plan,
  scholarship: boolean,
  guarantee = false
): FolderKey | null {
  const keys: string[] = setsFor(plan, scholarship, guarantee).flatMap((set) => set.keys);
  return folder && keys.includes(folder) ? (folder as FolderKey) : null;
}
