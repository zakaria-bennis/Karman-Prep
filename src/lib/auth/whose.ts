// What a visitor typed is kept in the browser until it is sent, so a reload does not empty a form. On a shared
// computer that must not reach the next person: each store remembers the account it was kept under, and when that
// account has signed out, or another has signed in, what was typed goes. What was typed before anyone signed in stays
// for the account then made (the study plan's answers become its own).
// It runs in the page's head, before any form reads its store, so it is written as plain browser code.
import { CLEARED, LEAVING, OVER } from "./cleared";
import { SESSION_COOKIE } from "./open-pages";

/** In this tab: every form on the public site. */
const IN_TAB = [
  "karman:finder",
  "karman:code",
  "karman-call",
  "karman-contact",
  "karman-school-call",
  "karman-apply",
];
/** On the device. (What is kept there under an account's own id is only ever shown to that account.) */
const ON_DEVICE = ["karman:known"];
/** Pages of an account: nobody who has left goes back to one. */
const PRIVATE = /^\/(dashboard|learn|diagnostic|tutor|school|admin|billing|checkout|portal)(\/|$)/;

declare global {
  interface Window {
    /** Called with the signed-in account's id, null when nobody is, or nothing to ask the cookies. */
    karmanWhose?: (account?: string | null) => boolean | undefined;
    /** This page is signing out, and goes somewhere of its own (sign-out.ts). */
    karmanLeaves?: boolean;
    /** The session in Clerk's cookie: null when there is none, undefined when it cannot be told. */
    karmanSession?: () => { sid?: string; sub?: string } | null | undefined;
  }
}

/** The account in Clerk's session cookie: null when nobody is signed in, undefined when it cannot be told. */
const body = `(function () {
  var KEY = "karman:whose", CHANGED = "karman:whose-changed", ASKED = "karman:asked-by";
  // whose page this is: the first account seen on it
  var mine, home, following, going;
  var root = document.documentElement;
  function session() {
    try {
      if (!${SESSION_COOKIE}.test(document.cookie)) return null;
      var m = /(?:^|; )__session[^=]*=[^.;]+\\.([^.;]+)/.exec(document.cookie);
      return (m && JSON.parse(atob(m[1].replace(/-/g, "+").replace(/_/g, "/")))) || undefined;
    } catch (e) {
      return undefined;
    }
  }
  window.karmanSession = session;
  /** A page on its way to this tab was asked for under this session: by the time it comes, that may have ended. */
  function asked(sid) {
    try { if (sid) sessionStorage.setItem(ASKED, sid); } catch (e) {}
  }
  /** Whether this is the session noted under that name. */
  function noted(name, s) {
    try {
      var n = localStorage.getItem(name);
      // a sign-out cut off half way has already taken the session's own cookie, and the other says it goes on
      return !!n && (s ? s.sid === n : s === undefined && name === "${LEAVING}");
    } catch (e) { return false; }
  }
  function asCookie() {
    var s = session();
    return noted("${LEAVING}", s) || noted("${OVER}", s) ? null : s && (s.sub || undefined);
  }
  /** True when it held something typed by somebody else. */
  function settle(store, names, who) {
    var held = false;
    try {
      var s = window[store], was = s.getItem(KEY);
      if (was && was !== who)
        Object.keys(s).forEach(function (k) {
          if (names.some(function (n) { return k.indexOf(n) === 0; })) { held = true; s.removeItem(k); }
        });
      if (who) s.setItem(KEY, who);
      else if (was) s.removeItem(KEY);
    } catch (e) {}
    return held;
  }
  /** The page again, as a new visit: a reload would put back into the fields what was typed there. */
  function afresh() {
    // on its way already: asked for again, a slow line would start from nothing each time and never bring it
    if (going) return;
    going = true;
    // a form may save itself once more before it is gone: the page that comes finds whose that was, and drops it
    try { if (mine) { sessionStorage.setItem(KEY, mine); localStorage.setItem(KEY, mine); } } catch (e) {}
    // said on the page that comes (ClearedNotice.tsx), when something typed was on the screen
    try {
      if (!home && !${PRIVATE}.test(location.pathname) && [].some.call(document.querySelectorAll("input,textarea"), function (f) {
        // not the words typed into Clerk's own window to delete the account
        return f.value && !f.closest(".cl-modalBackdrop") && /^(text|email|tel|search|textarea)$/.test(f.type) && f.getClientRects().length;
      })) sessionStorage.setItem("${CLEARED}", "1");
    } catch (e) {}
    // and until it is there nothing shows: Safari draws the old page, its fields filled in again, for up to a second
    root.style.setProperty("visibility", "hidden", "important");
    asked((session() || {}).sid);
    (function go(wait) {
      // a line that loses the request would leave the page blank for good: asked for again
      setTimeout(go, wait, wait * 2);
      location.replace(home ? "/" : location.pathname + location.search);
    })(15000);
  }
  function differs(who) { return !!mine && who !== undefined && who !== mine; }
  window.karmanWhose = function (who) {
    if (who === null && !window.karmanLeaves) {
      // Clerk says it is over, and the cookie does not know yet: the server would go on drawing this page, and it
      // would be asked for again and again
      var s = session();
      if (s && s.sid) {
        // told so before, and drawn for them all the same: loaded again it would be too, so not a third time
        home = noted("${OVER}", s) || ${PRIVATE}.test(location.pathname);
        try { localStorage.setItem("${OVER}", s.sid); } catch (e) {}
      }
    }
    if (who === undefined) who = asCookie();
    if (who === undefined) return;
    var was;
    try { was = sessionStorage.getItem(KEY); if (was && was !== who) sessionStorage.setItem(CHANGED, "1"); } catch (e) {}
    settle("localStorage", ${JSON.stringify(ON_DEVICE)}, who);
    var held = settle("sessionStorage", ${JSON.stringify(IN_TAB)}, who);
    // Clerk says it on a page that is open: what is on the screen goes too, but never from the page whose own button
    // signs out, which goes somewhere of its own
    if (mine === "?" && who) mine = who;
    if (differs(who) && !window.karmanLeaves) afresh();
    mine = mine || who || undefined;
    return held;
  };
  var here = session();
  try {
    var by = sessionStorage.getItem(ASKED);
    sessionStorage.removeItem(ASKED);
    // drawn for the one who has left since, on a slow line: asked for once more, by nobody or by the next one
    if (by && here !== undefined && !(here && here.sid === by)) return afresh();
  } catch (e) {}
  if (noted("${LEAVING}", here)) {
    // Back was pressed, or the connection was lost, before the sign-out had ended: nothing shows until it has
    // (ClerkAll.tsx ends it). Should that never come, the page is there again and says who is signed in
    root.dataset.leaving = "now";
    setTimeout(function () {
      if (window.karmanLeaves) return;
      try { localStorage.removeItem("${LEAVING}"); } catch (e) {}
      delete root.dataset.leaving;
      look(0);
    }, 30000);
  } else if (noted("${OVER}", here) && ${PRIVATE}.test(location.pathname)) {
    home = true;
    return afresh();
  }
  window.karmanWhose();
  // drawn for the account that is leaving: loaded afresh once it has, never just shown
  if (root.dataset.leaving === "now") mine = (here && here.sub) || "?";
  // gone back to, in a tab where the account has changed: the browser fills the fields in again by itself, with what
  // the one before typed
  try {
    var how = performance.getEntriesByType("navigation")[0];
    if (how && how.type === "back_forward" && sessionStorage.getItem(CHANGED)) afresh();
  } catch (e) {}
  // kept whole by the browser, and shown again with Back
  addEventListener("pageshow", function (e) { if (e.persisted && differs(asCookie())) afresh(); });
  // signed out, or another account, in another tab: the cookie may follow a moment after the word of it
  var asking;
  function look(tries) {
    clearTimeout(asking);
    if (window.karmanLeaves || root.dataset.leaving !== undefined) return;
    // somebody signed in in another tab: what was typed here is theirs from now on, and goes with them
    if (!mine) window.karmanWhose();
    else if (differs(asCookie())) return afresh();
    if (tries) asking = setTimeout(look, 250, tries - 1);
  }
  // Sign out was pressed in another tab: this one is covered with it, and is loaded afresh once the session has ended.
  // That tab may be closed by now, or cut off: after a while this one is loaded all the same, and the page that comes
  // ends it
  function follow(sid) {
    var online = 0;
    following = true;
    asked(sid);
    (function wait() {
      if (!following) return;
      root.dataset.leaving = navigator.onLine ? "" : "offline";
      var s = session();
      if (s === null || (s && s.sid !== sid) || (navigator.onLine && (online += 1) > 10)) return afresh();
      setTimeout(wait, 500);
    })();
  }
  addEventListener("storage", function (e) {
    if (window.karmanLeaves) return;
    if (e.key === "${LEAVING}") {
      var s = session();
      if (e.newValue && s && s.sid === e.newValue && !following) {
        mine = mine || s.sub;
        follow(s.sid);
      } else if (!e.newValue && root.dataset.leaving !== undefined) {
        // ended, or given up
        following = false;
        if (differs(asCookie())) return afresh();
        delete root.dataset.leaving;
        look(12);
      }
    } else if (e.key === KEY && e.newValue !== mine) look(12);
  });
  // a tab the browser had put to sleep was told nothing
  document.addEventListener("visibilitychange", function () { if (!document.hidden) look(0); });
})();`;

export const whoseBootScript = () => body;
