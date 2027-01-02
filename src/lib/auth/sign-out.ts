/** Sign out in one press, from every Sign out button (founder, 2026-12-20: "it took me two attempts").
 *  Clerk ends the session first. Then the browser loads the home page afresh, instead of Clerk's in-page
 *  move, which keeps the old screen's state alive while the session ends.
 *
 *  Somebody at a shared computer presses it and walks away. So it holds: the page is covered while it lasts
 *  (SigningOut.tsx); without a connection it waits for one and says so; and the session is noted on the device, so
 *  whatever page opens next, with Back or in a new tab, shows nothing and ends it (whose.ts, ClerkAll.tsx). */
import { LEAVING, PRIVATE } from "./cleared";

interface SignsOut {
  signOut: (afterSignOut: () => void) => Promise<unknown>;
  session?: { id: string } | null;
}

/** Where everyone lands after signing out, unless a button goes somewhere of its own: the home page. */
export const AFTER_SIGN_OUT = "/";
/** A page just opened while the last person's sign-out was still under way finishes it. Somebody who came for a portal,
 *  or for the sign-in page (the server sends the one still signed in on to theirs), is the next person: sign in comes
 *  next, not the home page. Back and a reload are the last one's own. */
export function afterTheirs(): string {
  const { pathname, search } = window.location;
  if (pathname.startsWith("/auth/")) return pathname + search;
  const how = performance.getEntriesByType?.("navigation")[0] as
    | PerformanceNavigationTiming
    | undefined;
  return how?.type === "navigate" && PRIVATE.test(pathname) ? "/auth/sign-in" : AFTER_SIGN_OUT;
}
/** How often a slow sign-out looks whether the next person is signed in already. */
const LOOK_MS = 500;
/** Asked again after this long without an answer. */
const AGAIN_MS = 10_000;

const note = (session: string | null) => {
  try {
    if (session) localStorage.setItem(LEAVING, session);
    else localStorage.removeItem(LEAVING);
  } catch {
    // storage refused: this page still signs out, and no other finishes it
  }
};
/** What Clerk leaves for the server after a minute away, to sign the visitor in again with. Sent along after the
 *  sign-out it opened the account once more: the page just left came back, and was loaded again and again. */
const forgetWayBack = () => {
  const gone = "__clerk_handshake=; Path=/; Max-Age=0";
  document.cookie = gone;
  document.cookie = `${gone}; Domain=${location.hostname}`;
};
/** Whether Sign out was pressed for this session and has not ended it. */
export const isLeaving = (session: string | null | undefined): boolean => {
  try {
    return !!session && localStorage.getItem(LEAVING) === session;
  } catch {
    return false;
  }
};

/** The session that was left has ended: nothing is waiting any more. A page covered meanwhile was drawn for the one who
 *  left, and is loaded afresh (whose.ts) before anything of it shows. */
export function signedOutNow(account: string | null) {
  note(null);
  const root = document.documentElement;
  if (root.dataset.leaving === undefined) return;
  window.karmanWhose?.(account);
  delete root.dataset.leaving;
}

let stop: (() => void) | null = null;
/** The sign-out is given up: the page is there again. */
export function stayHere() {
  stop?.();
  stop = null;
  note(null);
  window.karmanLeaves = false;
  delete document.documentElement.dataset.leaving;
}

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
  stop?.();
  // the page goes where the button says; without this it may load itself again first (whose.ts)
  window.karmanLeaves = true;
  // pressed on a page that has only just opened, Clerk does not know the session yet: its cookie does
  const leaving = clerk.session?.id ?? window.karmanSession?.()?.sid ?? null;
  note(leaving);
  const root = document.documentElement;
  const cover = () =>
    void (root.dataset.leaving = navigator.onLine ? (root.dataset.leaving ?? "") : "offline");
  cover();
  let over = false;
  return new Promise((done) => {
    const end = () => {
      over = true;
      clearInterval(again);
      clearInterval(next);
      removeEventListener("online", back);
      removeEventListener("offline", cover);
      done();
    };
    // the note stays: cut off by Back, Clerk answers as if it had ended. The next page that knows better takes
    // it away (signedOutNow)
    const leave = () => {
      if (over) return;
      end();
      forgetWayBack();
      forgetChat();
      // the page may put its chats away once more before it goes
      window.addEventListener?.("pagehide", forgetChat);
      window.location.assign(to);
    };
    const ask = () =>
      clerk.signOut(leave).then(
        () => over || end(),
        () => {
          // no connection: asked again when there is one
          if (over || !navigator.onLine) return;
          // ended by another tab meanwhile: this page was drawn for the one who left
          if (!failed || window.karmanSession?.() === null) return leave();
          end();
          stayHere();
          failed();
        }
      );
    const back = () => {
      root.dataset.leaving = "";
      void ask();
    };
    // somebody else is signed in by now: asking again would sign them out
    const next = setInterval(() => {
      const now = window.karmanSession?.()?.sid;
      if (leaving && now && now !== leaving) leave();
    }, LOOK_MS);
    const again = setInterval(() => void (navigator.onLine && ask()), AGAIN_MS);
    addEventListener("online", back);
    addEventListener("offline", cover);
    stop = end;
    void ask();
  });
}
