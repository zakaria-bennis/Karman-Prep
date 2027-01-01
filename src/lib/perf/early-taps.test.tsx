// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { act } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EarlyTaps } from "@/components/portal-kit/EarlyTaps";
import { EARLY_TAPS_BOOT, LATE_MS, LATE_WORDS, WAIT_MS } from "./early-taps";

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
const pressed = vi.fn();
const Page = () => (
  <div className="kp-shell">
    <EarlyTaps />
    <button type="button" onClick={() => pressed("start")}>
      Start
    </button>
    <button type="button" onClick={() => pressed("skills")}>
      Skills
    </button>
    <a href="#there">There</a>
  </div>
);
/** The server's page, with the script that travels with it run as a browser would. */
const arrive = () => {
  document.body.innerHTML = `<main>${renderToString(<Page />)}</main>`;
  // a script set through innerHTML does not run by itself
  expect(document.querySelector("script")!.textContent).toBe(EARLY_TAPS_BOOT);
  window.eval(EARLY_TAPS_BOOT);
  return document.querySelector("main")!;
};
const button = (name: string) =>
  [...document.querySelectorAll("button")].find((b) => b.textContent === name)!;

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  window.__kpTaps?.live();
  delete window.__kpAwake; // the next test is a new page
  vi.useRealTimers();
  pressed.mockClear();
});

it("keeps a tap made before the code has come, shows it at once, and answers it once", async () => {
  const main = arrive();
  button("Start").click();
  expect(button("Start")).toHaveAttribute("aria-busy", "true");
  expect(pressed).not.toHaveBeenCalled();
  await act(async () => void hydrateRoot(main, <Page />));
  expect(pressed.mock.calls).toEqual([["start"]]);
  expect(button("Start")).not.toHaveAttribute("aria-busy");
  // from then on a press is a press
  act(() => button("Skills").click());
  expect(pressed.mock.calls).toEqual([["start"], ["skills"]]);
});

it("counts only the last tap", async () => {
  const main = arrive();
  button("Start").click();
  button("Skills").click();
  expect(button("Start")).not.toHaveAttribute("aria-busy");
  await act(async () => void hydrateRoot(main, <Page />));
  expect(pressed.mock.calls).toEqual([["skills"]]);
});

it("never starts once the page is awake: the server's drawing can come after the page drew itself", async () => {
  const root = document.createElement("main");
  document.body.replaceChildren(root);
  const app = createRoot(root);
  await act(async () => app.render(<Page />));
  window.eval(EARLY_TAPS_BOOT);
  expect(window.__kpTaps).toBeUndefined();
  act(() => button("Skills").click());
  expect(pressed.mock.calls).toEqual([["skills"]]);
  expect(button("Skills")).not.toHaveAttribute("aria-busy");
  act(() => app.unmount());
});

it("lets a link work by itself", () => {
  arrive();
  const link = document.querySelector("a")!;
  const e = new MouseEvent("click", { bubbles: true, cancelable: true });
  link.dispatchEvent(e);
  expect(e.defaultPrevented).toBe(false);
});

it("forgets the tap when the code never comes", () => {
  arrive();
  button("Start").click();
  vi.advanceTimersByTime(WAIT_MS);
  expect(button("Start")).not.toHaveAttribute("aria-busy");
});

it("presses again while a part of the page is still waiting for its own code", () => {
  const main = arrive();
  button("Start").click();
  let waiting = true;
  // what React does with a press on a part it has not taken over yet
  main.addEventListener("click", (e) => waiting && e.stopPropagation(), true);
  button("Start").addEventListener("click", () => pressed("heard"));
  window.__kpTaps!.live();
  vi.advanceTimersByTime(300);
  expect(pressed).not.toHaveBeenCalled();
  waiting = false;
  vi.advanceTimersByTime(1000);
  expect(pressed.mock.calls).toEqual([["heard"]]);
});

/** A page whose own part still waits for its code, with a tap on Start being made again and again. */
const retrying = () => {
  const main = arrive();
  button("Start").click();
  const part = { waiting: true };
  main.addEventListener("click", (e) => part.waiting && e.stopPropagation(), true);
  button("Start").addEventListener("click", () => pressed("start"));
  // a hand's own event cannot be made here (`isTrusted` is the browser's to set), so what listens is kept
  const heard = new Map<string, EventListener>();
  const add = vi.spyOn(window, "addEventListener");
  window.__kpTaps!.live();
  for (const [type, listener] of add.mock.calls) heard.set(type, listener as EventListener);
  add.mockRestore();
  vi.advanceTimersByTime(300);
  return { part, byHand: (type: string) => heard.get(type)!({ type, isTrusted: true } as Event) };
};

it.each(["pointerdown", "click", "keydown"])(
  "lets the tap go when the student does something else first (%s)",
  (type) => {
    const { part, byHand } = retrying();
    byHand(type);
    part.waiting = false;
    vi.advanceTimersByTime(WAIT_MS);
    expect(pressed).not.toHaveBeenCalled();
  }
);

it("is not put off by its own presses, or a script's", () => {
  const { part } = retrying();
  window.dispatchEvent(new Event("pointerdown"));
  part.waiting = false;
  vi.advanceTimersByTime(200);
  expect(pressed.mock.calls).toEqual([["start"]]);
});

it("never presses, later and by itself, a button that acts at once", () => {
  const main = arrive();
  button("Skills").setAttribute("data-now", "");
  button("Start").click();
  const heard = vi.fn();
  main.addEventListener("click", heard);
  button("Skills").click();
  // the tap goes its usual way, and the one kept before it is not the last one any more
  expect(heard).toHaveBeenCalledTimes(1);
  expect(button("Skills")).not.toHaveAttribute("aria-busy");
  expect(button("Start")).not.toHaveAttribute("aria-busy");
  window.__kpTaps!.live();
  vi.advanceTimersByTime(1000);
  expect(heard).toHaveBeenCalledTimes(1);
});

// The buttons that act at once and are in the page as the server sends it, by what each does.
it.each([
  ["tutor/_portal/Pay.tsx", "payOut()", "pays the tutor out"],
  ["tutor/_portal/Urgent.tsx", "onClick={onDo}", "keeps Pro open"],
  ["tutor/_portal/HomeworkList.tsx", "actionCancelHomework(", "takes homework back"],
  ["school/_portal/Nudge.tsx", "nudgeStudents(", "messages students"],
  ["dashboard/parent/_portal/Account.tsx", "cancelStudentInviteAction(", "ends an invite"],
  ["dashboard/student/_portal/Rewards.tsx", "buy(pass)", "spends coins"],
  ["dashboard/student/_portal/RewardsGlass.tsx", "press(t.id)", "spends coins"],
  ["dashboard/student/_portal/RewardsBox.tsx", "onClick={shake}", "spends coins"],
  ["dashboard/student/_portal/billing/OwnBilling.tsx", "void keep()", "starts a plan again"],
])("%s: the button that calls %s is marked, since it %s", (file, call) => {
  const code = readFileSync(`src/app/${file}`, "utf8");
  const at = code.lastIndexOf(call);
  expect(at).toBeGreaterThan(0);
  expect(code.slice(code.lastIndexOf("<button", at), at)).toContain("data-now");
});

it("admin keeps no taps: most of its buttons approve, send or refund at once", () => {
  expect(readFileSync("src/app/admin/_portal/AdminPortal.tsx", "utf8")).not.toContain("<EarlyTaps");
});

it("works on the site too, whose pages answer it once everything listens", () => {
  document.body.innerHTML = '<div class="ks"><button type="button">Menu</button></div>';
  button("Menu").addEventListener("click", () => pressed("menu"));
  window.eval(EARLY_TAPS_BOOT);
  button("Menu").click();
  expect(pressed).not.toHaveBeenCalled();
  expect(button("Menu")).toHaveAttribute("aria-busy", "true");
  window.__kpTaps!.live();
  expect(pressed.mock.calls).toEqual([["menu"]]);
  expect(readFileSync("src/components/site/SitePage.tsx", "utf8")).toContain("EARLY_TAPS_BOOT }");
  expect(readFileSync("src/components/site/ShellBehaviour.tsx", "utf8")).toContain(
    "window.__kpTaps?.live()"
  );
});

it("stays small, for it travels with every portal page", () => {
  // 1500 until it also had to notice that the page's code will never come (2026-12-28)
  expect(EARLY_TAPS_BOOT.length).toBeLessThan(3400);
});

it("says so and offers Try again when the code is slow to come, and takes that back once it has", () => {
  arrive();
  button("Start").click();
  vi.advanceTimersByTime(LATE_MS - 100);
  expect(document.querySelector("[data-kp-late]")).toBeNull();
  vi.advanceTimersByTime(200);
  expect(document.querySelector("[data-kp-late]")).toHaveTextContent(LATE_WORDS);
  expect(button("Try again")).toBeTruthy();
  window.__kpTaps!.live();
  expect(document.querySelector("[data-kp-late]")).toBeNull();
});
