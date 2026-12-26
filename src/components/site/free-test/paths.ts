import { ROUTES } from "@/components/site/routes";

/** Where a new account from the free test page lands: the full test, or the shorter level check. */
export const FIRST_TEST = "/onboarding/first-test";
export const FREE_TEST_SIGN_UP = `${ROUTES.signUp}?redirect_url=${encodeURIComponent(FIRST_TEST)}`;

/** The way on for this visitor: the site keeps on its frame whether an account is signed in
 *  (SitePage.tsx, SIGNED_IN_BOOT). */
export const freeTestNext = () =>
  document.getElementById("ks")?.dataset.in ? FIRST_TEST : FREE_TEST_SIGN_UP;
