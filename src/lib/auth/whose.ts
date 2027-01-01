// What a visitor typed is kept in the browser until it is sent, so a reload does not empty a form. On a shared
// computer that must not reach the next person: each store remembers the account it was kept under, and when that
// account has signed out, or another has signed in, what was typed goes. What was typed before anyone signed in stays
// for the account then made (the study plan's answers become its own).
// It runs in the page's head, before any form reads its store, so it is written as plain browser code.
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

declare global {
  interface Window {
    /** Called with the signed-in account's id, null when nobody is, or nothing to ask the cookies. */
    karmanWhose?: (account?: string | null) => void;
  }
}

/** The account in Clerk's session cookie: null when nobody is signed in, undefined when it cannot be told. */
const body = `(function () {
  var KEY = "karman:whose", at;
  function asCookie() {
    try {
      if (!${SESSION_COOKIE}.test(document.cookie)) return null;
      var m = /(?:^|; )__session[^=]*=[^.;]+\\.([^.;]+)/.exec(document.cookie);
      return (m && JSON.parse(atob(m[1].replace(/-/g, "+").replace(/_/g, "/"))).sub) || undefined;
    } catch (e) {
      return undefined;
    }
  }
  function settle(store, names, who) {
    try {
      var s = window[store], was = s.getItem(KEY);
      if (was && was !== who)
        Object.keys(s).forEach(function (k) {
          if (names.some(function (n) { return k.indexOf(n) === 0; })) s.removeItem(k);
        });
      if (who) s.setItem(KEY, who);
      else if (was) s.removeItem(KEY);
    } catch (e) {}
  }
  window.karmanWhose = function (who) {
    if (who === undefined) who = asCookie();
    if (who === undefined) return;
    at = who;
    settle("sessionStorage", ${JSON.stringify(IN_TAB)}, who);
    settle("localStorage", ${JSON.stringify(ON_DEVICE)}, who);
  };
  window.karmanWhose();
  // a page opened by one account, seen again after it signed out or another came (in another tab, or with Back)
  function again() {
    var now = asCookie();
    if (at && now !== undefined && now !== at) {
      window.karmanWhose(now);
      location.reload();
    }
  }
  addEventListener("storage", function (e) { if (e.key === KEY) again(); });
  addEventListener("pageshow", function (e) { if (e.persisted) again(); });
})();`;

export const whoseBootScript = () => body;
