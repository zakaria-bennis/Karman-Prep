// The Settings folders: their names and their three sets (Settings.tsx). The shell's heading reads them
// too, to name the open folder before the screen is known (Heading.tsx), without loading Settings.
import type { PortalData } from "@/lib/portal/data";
import { isPromisePlan } from "@/lib/parent/promise";
import { giverOf } from "@/lib/portal/locks";
import type { Plan } from "./plans";
import type { FolderKey } from "./SettingsPanes";

export const NAMES: Record<FolderKey, string> = {
  profile: "Profile",
  people: "Parent, tutor and class",
  sat: "My SAT",
  scholarship: "Scholarship",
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
  cohort: boolean,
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
        ...(cohort ? ["scholarship" as const] : []),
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

/** Whether the Scholarship folder shows: it stays after the Cohort plan ends for a student who bought
 *  it, since the claim comes after the SAT (visibility only, no closing day yet; plans/claim-window.ts). */
export const hasCohort = (real: PortalData | null, plan: Plan) =>
  real ? real.planId === "cohort" || real.heldCohort === true : plan === "cohort";

/** Whether the Cohort's or Private's guarantee is theirs: on the plan, or its claim is still open after it
 *  (plans/claim-window.ts), or was sent in time, until a Pro guarantee of their own takes the folder. It then
 *  holds SettingsProgramGuarantee.tsx. */
export const hasProgramGuarantee = (real: PortalData | null, plan: Plan) =>
  real
    ? isPromisePlan(real.planId) ||
      !!real.claimPlan ||
      (real.guaranteeStays === true && real.proGuarantee?.covered !== true)
    : plan !== "practice";

/** Whether the Guarantee folder holds the advertisement (GuaranteeAds.tsx) and not a checklist: a
 *  Free student whom no guarantee covers. A student in a school's class (founder, 2026-12-30), or whose Pro comes
 *  from an outside tutor (founder, 2026-12-31), is not sold one, and has no Guarantee folder. */
export const sellsGuarantee = (real: PortalData | null) =>
  real !== null &&
  !real.claimPlan &&
  !real.guaranteeStays &&
  // a Pro plan waiting for its payment is not sold again: Plan and billing has the way to pay
  !real.proOverdue &&
  !giverOf(real) &&
  real.proGuarantee?.covered !== true &&
  (real.planId === "free" || real.planId === "practice");

/** Whether the Guarantee folder shows: a student on the Cohort or Private, one the Pro guarantee covers
 *  (pro-guarantee/store.ts), and a student on Free, who is shown what a guarantee would do; on the design page, the
 *  Free and Pro menu. */
export const hasGuarantee = (real: PortalData | null, plan: Plan) =>
  hasProgramGuarantee(real, plan) ||
  (real ? real.proGuarantee?.covered === true || sellsGuarantee(real) : plan === "practice");

/** The folder ?folder= opens first, if this student has it. */
export function askedFolder(
  folder: string | null | undefined,
  plan: Plan,
  cohort: boolean,
  guarantee = false
): FolderKey | null {
  const keys: string[] = setsFor(plan, cohort, guarantee).flatMap((set) => set.keys);
  return folder && keys.includes(folder) ? (folder as FolderKey) : null;
}
