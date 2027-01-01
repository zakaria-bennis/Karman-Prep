// @vitest-environment jsdom
// What one account typed is never there for the next person on the same computer.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { whoseBootScript } from "./whose";

let cookie = "";
const signedIn = (id: string) => {
  const body = btoa(JSON.stringify({ sub: id, sid: `sess_${id}` })).replace(/=+$/, "");
  cookie = `theme=dark; __client_uat_Ab1=1767000000; __session_Ab1=head.${body}.sign`;
};
const signedOut = () => (cookie = "__client_uat_Ab1=0");
/** A page is loaded: the script runs in its head. */
const load = () => new Function(whoseBootScript())();
const type = () => {
  sessionStorage.setItem("karman-contact", '{"name":"Ana"}');
  sessionStorage.setItem("karman:finder", '{"satDate":"2027-05-01"}');
  localStorage.setItem("karman:known", '{"role":"parent"}');
};
const left = () =>
  ["karman-contact", "karman:finder"]
    .map((k) => sessionStorage.getItem(k))
    .concat(localStorage.getItem("karman:known"))
    .filter(Boolean).length;

/** What each load listens to, taken away after its test: a real page is gone by then. */
let listening: [EventTarget, string, EventListener][] = [];
beforeEach(() => {
  for (const on of [window, document]) {
    const listen = on.addEventListener.bind(on) as (type: string, heard: EventListener) => void;
    vi.spyOn(on, "addEventListener").mockImplementation(((type: string, heard: EventListener) => {
      listening.push([on, type, heard]);
      listen(type, heard);
    }) as never);
  }
  sessionStorage.clear();
  localStorage.clear();
  vi.spyOn(document, "cookie", "get").mockImplementation(() => cookie);
});
afterEach(() => {
  vi.useRealTimers();
  listening.forEach(([on, type, heard]) => on.removeEventListener(type, heard));
  listening = [];
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.karmanLeaves = undefined;
  document.documentElement.removeAttribute("style");
  delete document.documentElement.dataset.leaving;
});

it("goes when the account signs out, and when another one signs in", () => {
  for (const next of [signedOut, () => signedIn("user_b")]) {
    signedIn("user_a");
    load();
    type();
    next();
    load();
    expect(left()).toBe(0);
  }
});

it("goes in the page that is open, as Clerk says the session is over", () => {
  signedIn("user_a");
  load();
  type();
  window.karmanWhose?.(null);
  expect(left()).toBe(0);
});

it("stays for the same account, and for the account made after typing", () => {
  signedOut();
  load();
  type();
  load();
  expect(left()).toBe(3);
  signedIn("user_a");
  load();
  load();
  expect(left()).toBe(3);
});

it("keeps what belongs to no one: light or dark, and an account's own answers under its id", () => {
  signedIn("user_a");
  load();
  localStorage.setItem("karman-site-theme", "dark");
  localStorage.setItem("karman:finder:for:user_a", "{}");
  signedOut();
  load();
  expect(localStorage.getItem("karman-site-theme")).toBe("dark");
  expect(localStorage.getItem("karman:finder:for:user_a")).toBe("{}");
});

it("touches nothing when it cannot be told who is signed in", () => {
  signedIn("user_a");
  load();
  type();
  cookie = "__client_uat=1767000000";
  load();
  expect(left()).toBe(3);
});

/** The page as the browser opened it, and how often it was asked for again as a new visit. */
const opened = (type: "navigate" | "back_forward") => {
  const replace = vi.fn();
  vi.stubGlobal("location", { replace, pathname: "/contact", search: "" });
  vi.spyOn(performance, "getEntriesByType").mockReturnValue([{ type }] as never);
  signedIn("user_a");
  load();
  replace.mockClear();
  return replace;
};
const said = () =>
  window.dispatchEvent(new StorageEvent("storage", { key: "karman:whose", newValue: null }));

it("an open page is asked for again once its account is gone: what is on the screen is theirs", () => {
  const replace = opened("navigate");
  signedOut();
  window.karmanWhose?.(null);
  expect(replace).toHaveBeenCalledWith("/contact");
  // Safari shows the old page for a moment more
  expect(document.documentElement.style.visibility).toBe("hidden");
  // a form that saved itself once more on the way out: the page that comes drops it
  type();
  load();
  expect(left()).toBe(0);
});

it("has the next page say so, when something typed was on the screen", () => {
  // jsdom lays nothing out
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
  for (const [value, says] of [
    ["", null],
    ["I need help", "1"],
  ] as const) {
    sessionStorage.clear();
    document.body.innerHTML = "<textarea></textarea>";
    document.querySelector("textarea")!.value = value;
    opened("navigate");
    signedOut();
    window.karmanWhose?.(null);
    expect(sessionStorage.getItem("karman:cleared")).toBe(says);
  }
  document.body.innerHTML = "";
});

it("waits for the cookie when another tab says so first", () => {
  vi.useFakeTimers();
  const replace = opened("navigate");
  said();
  expect(replace).not.toHaveBeenCalled();
  signedOut();
  vi.advanceTimersByTime(300);
  expect(replace).toHaveBeenCalled();
});

it("a page that is signing out is never asked for again: its button says where it goes", () => {
  const replace = opened("navigate");
  window.karmanLeaves = true;
  signedOut();
  window.karmanWhose?.(null);
  said();
  expect(replace).not.toHaveBeenCalled();
});

it("Back after the account has changed opens the page as a new visit", () => {
  const replace = opened("back_forward");
  signedOut();
  load();
  expect(replace).toHaveBeenCalled();
  // and for the one who never left, Back is Back
  sessionStorage.clear();
  signedIn("user_b");
  replace.mockClear();
  load();
  expect(replace).not.toHaveBeenCalled();
});

it("a page opened before the sign-out had ended shows nothing, and what was typed is gone", () => {
  signedIn("user_a");
  load();
  type();
  localStorage.setItem("karman:leaving", "sess_user_a");
  load();
  expect(document.documentElement.dataset.leaving).toBe("now");
  expect(left()).toBe(0);
  // cut off half way: the session's own cookie is gone, and the other says it goes on
  delete document.documentElement.dataset.leaving;
  cookie = "__client_uat_Ab1=1767000000";
  load();
  expect(document.documentElement.dataset.leaving).toBe("now");
  // another session, also of the same account, is not the one that was ended
  delete document.documentElement.dataset.leaving;
  signedIn("user_b");
  load();
  expect(document.documentElement.dataset.leaving).toBeUndefined();
});

/** Another tab notes the sign-out, or takes the note away, and this one hears of it. */
const tab = (session: string | null) => {
  if (session) localStorage.setItem("karman:leaving", session);
  else localStorage.removeItem("karman:leaving");
  window.dispatchEvent(
    new StorageEvent("storage", { key: "karman:leaving", newValue: session, oldValue: null })
  );
};
const covered = () => document.documentElement.dataset.leaving;

it("a tab is covered as soon as Sign out is pressed in another, and loaded afresh once it has ended", () => {
  vi.useFakeTimers();
  const replace = opened("navigate");
  tab("sess_user_a");
  expect(covered()).toBe("");
  signedOut();
  vi.advanceTimersByTime(600);
  expect(replace).toHaveBeenCalledWith("/contact");
});

it("says so without a connection, and is loaded to end it by itself once there is one", () => {
  vi.useFakeTimers();
  const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  const replace = opened("navigate");
  tab("sess_user_a");
  vi.advanceTimersByTime(60_000);
  expect(covered()).toBe("offline");
  expect(replace).not.toHaveBeenCalled();
  // the tab it was pressed in is closed
  online.mockReturnValue(true);
  vi.advanceTimersByTime(7_000);
  expect(replace).toHaveBeenCalledTimes(1);
});

it("is there again when the sign-out is given up, and is not touched by another session's", () => {
  vi.useFakeTimers();
  const replace = opened("navigate");
  tab("sess_user_b");
  expect(covered()).toBeUndefined();
  tab("sess_user_a");
  tab(null);
  expect(covered()).toBeUndefined();
  vi.advanceTimersByTime(20_000);
  expect(replace).not.toHaveBeenCalled();
});

it("a page drawn while the sign-out went on is loaded afresh after it, never just shown", () => {
  localStorage.setItem("karman:leaving", "sess_user_a");
  const replace = opened("navigate");
  expect(covered()).toBe("now");
  expect(replace).not.toHaveBeenCalled();
  signedIn("user_b");
  tab(null);
  expect(replace).toHaveBeenCalled();
});

it("what was typed before somebody signed in in another tab goes as they sign out", () => {
  const replace = vi.fn();
  vi.stubGlobal("location", { replace, pathname: "/contact", search: "" });
  signedOut();
  load();
  type();
  signedIn("user_a");
  window.dispatchEvent(new StorageEvent("storage", { key: "karman:whose", newValue: "user_a" }));
  expect(left()).toBe(3);
  expect(replace).not.toHaveBeenCalled();
  signedOut();
  said();
  expect(replace).toHaveBeenCalled();
  load();
  expect(left()).toBe(0);
});

it("a deleted account's own page goes home, once, though its cookie lives on", () => {
  signedIn("user_a");
  const replace = vi.fn();
  vi.stubGlobal("location", { replace, pathname: "/dashboard/student", search: "" });
  load();
  window.karmanWhose?.(null);
  expect(replace).toHaveBeenLastCalledWith("/");
  // the home page is not asked for again
  vi.stubGlobal("location", { replace, pathname: "/", search: "" });
  replace.mockClear();
  load();
  window.karmanWhose?.(null);
  expect(replace).not.toHaveBeenCalled();
  // and Back to the portal goes home again
  vi.stubGlobal("location", { replace, pathname: "/dashboard/student", search: "" });
  load();
  expect(replace).toHaveBeenCalledWith("/");
});

it("an invitation still drawn for the one who left is loaded again once, then left for the home page", () => {
  signedIn("user_a");
  const replace = vi.fn();
  const invitation = { replace, pathname: "/join/student/abc", search: "" };
  const opened = () => {
    vi.stubGlobal("location", invitation);
    load();
    window.karmanWhose?.("user_a");
    window.karmanWhose?.(null);
  };
  opened();
  expect(replace).toHaveBeenLastCalledWith("/join/student/abc");
  opened();
  expect(replace).toHaveBeenLastCalledWith("/");
});

it.each([
  ["by nobody", signedOut],
  ["by the next person", () => signedIn("user_b")],
])(
  "a page asked for while they were signed in, that comes once they have left, is asked for again: %s",
  (_, next) => {
    vi.useFakeTimers();
    const replace = opened("navigate");
    // the sign-out of another tab takes long: this one loads afresh before it has ended
    tab("sess_user_a");
    vi.advanceTimersByTime(7_000);
    expect(replace).toHaveBeenCalledTimes(1);
    next();
    localStorage.removeItem("karman:leaving");
    delete document.documentElement.dataset.leaving;
    load();
    expect(replace).toHaveBeenCalledTimes(2);
    load();
    expect(replace).toHaveBeenCalledTimes(2);
  }
);

it("is asked for again when the line lost the request: the page is hidden until then", () => {
  vi.useFakeTimers();
  const replace = opened("navigate");
  signedOut();
  window.karmanWhose?.(null);
  // told again and again meanwhile, it goes on waiting for the page it asked for
  window.karmanWhose?.(null);
  window.karmanWhose?.(null);
  expect(replace).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(16_000);
  expect(replace).toHaveBeenCalledTimes(2);
});
