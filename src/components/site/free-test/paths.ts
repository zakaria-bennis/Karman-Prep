import { ROUTES } from "@/components/site/routes";

/** The two tests a student can begin with: the full practice test, or the shorter level check. */
export const TESTS = ["full", "short"] as const;
export type Test = (typeof TESTS)[number];
export const isTest = (t: unknown): t is Test => TESTS.includes(t as Test);

/** Where a new account from the free test page lands. With a test named, that test opens; without one, the
 *  student is asked which (app/onboarding/first-test). */
export const FIRST_TEST = "/onboarding/first-test";
export const firstTest = (test?: Test) => (test ? `${FIRST_TEST}?test=${test}` : FIRST_TEST);
export const signUpFor = (test?: Test) =>
  `${ROUTES.signUp}?redirect_url=${encodeURIComponent(firstTest(test))}`;

/** Two scenes built and lit in 3D for these two (scripts/site/test-cards). The full test's has a laptop in
 *  it, so it comes by day and by night (TestPicture.tsx). */
export const TEST_PICTURE: Record<Test, string> = {
  full: "/site/free-test/desk",
  short: "/site/free-test/stopwatch.webp",
};
