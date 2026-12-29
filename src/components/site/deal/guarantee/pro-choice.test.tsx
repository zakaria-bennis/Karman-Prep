// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PRO_GUARANTEE as PG } from "@/lib/marketing/offer";
import { PRO_FREE } from "@/lib/pro-guarantee/words";
import GuaranteeSections from "../GuaranteeSections";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let box: HTMLElement;
beforeEach(() => {
  // what jsdom has none of, for the pictures lower down the page
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  box = document.createElement("div");
  document.body.append(box);
  root = createRoot(box);
  act(() => root.render(<GuaranteeSections />));
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

const said = (at: string) => box.querySelector(at)!.textContent!;

it("follows the plan pressed over the lists: the Cohort's classes, Private's sessions", () => {
  const press = (name: string) => {
    const b = [...box.querySelectorAll<HTMLButtonElement>("#sides .gq-switch button")];
    act(() => b.find((x) => x.textContent === name)!.click());
  };
  expect(said("#sides")).toContain("One-on-one sessions");
  press("Cohort");
  expect(said("#sides")).toMatch(/live classes/i);
  expect(said("#claim")).toMatch(/up to a week late/);
  press("Private");
  expect(said("#sides")).not.toMatch(/live class|cohort classes/i);
  expect(said("#claim")).not.toMatch(/up to a week late/);
});

it("says money back for private tutoring, and never once Pro is pressed", () => {
  expect(said("h1")).toContain("money back");
  expect(said("#sides")).toContain("One-on-one sessions");
  const pro = [...box.querySelectorAll<HTMLButtonElement>("thead button")].at(-1)!;
  act(() => pro.click());
  expect(said("h1")).toContain(PRO_FREE);
  expect(said("h1")).toContain(`+${PG.bands[0].gain} points`);
  expect(said("#top")).not.toContain("money back");
  expect(said("#sides")).toContain(`${PG.dailyTenDays} of those days`);
  expect(said("#sides")).toContain(`${PG.fullExams} full-length exams`);
  // apart from the button that names it, nothing on Pro's lists is the Cohort's
  expect(said("#sides").replace(said("#sides .gq-switch"), "")).not.toMatch(/live class|cohort/i);
});
