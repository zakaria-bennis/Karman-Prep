/** Sign out in one press, from every Sign out button (founder, 2026-12-20: "it took me two attempts").
 *  Clerk ends the session first. Then the browser loads the home page afresh, instead of Clerk's in-page
 *  move, which keeps the old screen's state alive while the session ends. That state is the likely cause
 *  of the second attempt, from reading the code: it was not reproduced. A full page load starts from the
 *  cookies alone, which Clerk has already cleared. */
type SignsOut = { signOut: (afterSignOut: () => void) => Promise<unknown> };

/** Where everyone lands after signing out, unless a button goes somewhere of its own: the home page. */
export const AFTER_SIGN_OUT = "/";

/** What Chat keeps in this tab (the student portal's chatUnsent.ts and chatOpen.ts): the next person here finds
 *  nobody's words. */
function forgetChat() {
  try {
    for (const key of Object.keys(sessionStorage))
      if (/^kp[:-]chat-/.test(key)) sessionStorage.removeItem(key);
  } catch {
    // storage blocked: nothing was kept
  }
}

export function signOutFully(
  clerk: SignsOut,
  to: string = AFTER_SIGN_OUT,
  /** What to do if Clerk fails. Left out, the page still loads, and it shows what the cookies say. */
  failed?: () => void
): Promise<void> {
  const leave = () => {
    forgetChat();
    // the page may put its chats away once more before it goes
    window.addEventListener?.("pagehide", forgetChat);
    window.location.assign(to);
  };
  return clerk.signOut(leave).then(
    () => undefined,
    () => (failed ?? leave)()
  );
}
