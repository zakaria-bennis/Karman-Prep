// The password rules (founder, 2026-11-13), in one place for every form that makes an account: the
// sign-up page (PasswordHelp.tsx) and the plan-finder's own account step
// (app/onboarding/_steps/AccountStep.tsx). They must match Clerk's password settings (User &
// authentication, Password): 15 characters or more. The other four are the founder's, held by the
// forms themselves, because Clerk's own composition rules are a paid feature.

/** Clerk's minimum password length (Clerk dashboard, password settings). */
export const PASSWORD_MIN_LENGTH = 15;

/** Each rule's words, and whether a password meets it. A password is only tested, never kept. */
export const PASSWORD_RULES: readonly (readonly [string, (p: string) => boolean])[] = [
  [`${PASSWORD_MIN_LENGTH} characters or more`, (p) => p.length >= PASSWORD_MIN_LENGTH],
  ["An uppercase letter", (p) => /\p{Lu}/u.test(p)],
  ["A lowercase letter", (p) => /\p{Ll}/u.test(p)],
  ["A number", (p) => /\d/.test(p)],
  ["A symbol, like $ or #", (p) => /[^\p{L}\d\s]/u.test(p)],
];

export const passwordMeetsRules = (p: string): boolean => PASSWORD_RULES.every(([, ok]) => ok(p));
