import type { Classes } from "@/lib/study-plan/classes";

/** The student's details for the quiz flows: first name and email. */
export type ShellUser = {
  name: string | null;
  email: string | null;
  /** On the Free plan with its free trial still to come: the level check's result offers it. */
  free?: boolean;
  /** What the account already knows about them, for the level check's result (load-user.ts). */
  told?: Told;
};

/** The goal, the SAT date (YYYY-MM-DD), and the hours, days and classes the study plan is built from. */
export type Told = {
  goal: number | null;
  satDate: string | null;
  hours: number | null;
  days: number[] | null;
  classes: Classes | null;
};
