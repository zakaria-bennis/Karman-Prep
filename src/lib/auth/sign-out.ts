/** Sign out in one press, from every Sign out button (founder, 2026-12-20: "it took me two attempts").
 *  Clerk ends the session first. Then the browser loads the home page afresh, instead of Clerk's in-page
 *  move, which keeps the old screen's state alive while the session ends. That state is the likely cause
 *  of the second attempt, from reading the code: it was not reproduced. A full page load starts from the
 *  cookies alone, which Clerk has already cleared. */
type SignsOut = { signOut: (afterSignOut: () => void) => Promise<unknown> };

/** Where everyone lands after signing out: the home page. */
export const AFTER_SIGN_OUT = "/";

export function signOutFully(clerk: SignsOut, to: string = AFTER_SIGN_OUT): Promise<void> {
  const leave = () => window.location.assign(to);
  // if Clerk fails, the home page still loads, and it shows what the cookies say
  return clerk.signOut(leave).then(
    () => undefined,
    () => leave()
  );
}
