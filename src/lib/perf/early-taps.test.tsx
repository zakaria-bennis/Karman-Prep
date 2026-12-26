// @vitest-environment jsdom
import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EarlyTaps } from "@/components/portal-kit/EarlyTaps";
import { EARLY_TAPS_BOOT, WAIT_MS } from "./early-taps";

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

it("stays small, for it travels with every portal page", () => {
  expect(EARLY_TAPS_BOOT.length).toBeLessThan(1500);
});
