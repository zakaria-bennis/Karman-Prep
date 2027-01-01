// The sign-up questions' answers, kept until the account has them. In this tab always: they survive a refresh and the
// trip to make an account. Signed in, also on this device under that account's own name, so a closed tab opens where it
// was left; never for a visitor with no account, because the next person on a family computer would find them.
import type { Classes } from "@/lib/study-plan/classes";
import type { Independence, LearningPace, PriorPrepResult } from "@/lib/onboarding/recommend-plan";
import { KEEP, type Role, type StepName } from "./shared";

export interface Kept {
  step: number;
  role: Role | null;
  satDate: string;
  score: string;
  noScore: boolean;
  goal: string;
  hours: number | null;
  study: Independence | null;
  miss: LearningPace | null;
  prior: PriorPrepResult | null;
  classes?: Classes;
  told?: StepName[];
}

const DEVICE = `${KEEP}:for:`;
const mine = (account: string) => DEVICE + account;

export function readKept(account: string | null): Kept | null {
  const text =
    sessionStorage.getItem(KEEP) ?? (account ? localStorage.getItem(mine(account)) : null);
  return JSON.parse(text ?? "null") as Kept | null;
}

export function keep(account: string | null, answers: Kept): void {
  const text = JSON.stringify(answers);
  sessionStorage.setItem(KEEP, text);
  if (account) localStorage.setItem(mine(account), text);
}

/** The questions are done: nothing opens them again where they were left. */
export function forgetOnDevice(): void {
  for (const key of Object.keys(localStorage))
    if (key.startsWith(DEVICE)) localStorage.removeItem(key);
}

/** This tab's answers too. */
export function forgetKept(): void {
  sessionStorage.removeItem(KEEP);
  forgetOnDevice();
}
