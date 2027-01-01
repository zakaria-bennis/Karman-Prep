/** Sign out in one press, from every Sign out button (founder, 2026-12-20: "it took me two attempts").
 *  Clerk ends the session first. Then the browser loads the home page afresh, instead of Clerk's in-page
 *  move, which keeps the old screen's state alive while the session ends. That state is the likely cause
 *  of the second attempt, from reading the code: it was not reproduced. A full page load starts from the
 *  cookies alone, which Clerk has already cleared. */
type SignsOut = { signOut: (afterSignOut: () => void) => Promise<unknown> };

/** Where everyone lands after signing out, unless a button goes somewhere of its own: the home page. */
export const AFTER_SIGN_OUT = "/";

export function signOutFully(
  clerk: SignsOut,
  to: string = AFTER_SIGN_OUT,
  /** What to do if Clerk fails. Left out, the page still loads, and it shows what the cookies say. */
  failed?: () => void
): Promise<void> {
  // the page goes where the button says; without this it may load itself again first (whose.ts)
  window.karmanLeaves = true;
  const leave = () => window.location.assign(to);
  return clerk.signOut(leave).then(
    () => undefined,
    () => {
      if (!failed) return leave();
      window.karmanLeaves = false;
      failed();
    }
  );
}
