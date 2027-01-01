// @vitest-environment jsdom
// What one account typed is never there for the next person on the same computer.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { whoseBootScript } from "./whose";

let cookie = "";
const signedIn = (id: string) => {
  const body = btoa(JSON.stringify({ sub: id })).replace(/=+$/, "");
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

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  vi.spyOn(document, "cookie", "get").mockImplementation(() => cookie);
});
afterEach(() => vi.restoreAllMocks());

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

it("a page that is signing out never loads itself again: its button says where it goes", () => {
  const reload = vi.fn();
  vi.stubGlobal("location", { reload });
  for (const [leaves, times] of [
    [true, 0],
    [false, 1],
  ] as const) {
    signedIn("user_a");
    load();
    type();
    window.karmanLeaves = leaves;
    signedOut();
    reload.mockClear();
    window.dispatchEvent(new StorageEvent("storage", { key: "karman:whose" }));
    expect(reload).toHaveBeenCalledTimes(times);
    // every load above listens too, in this one window: only the last one still had an account
  }
  vi.unstubAllGlobals();
});
