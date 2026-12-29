// @vitest-environment jsdom
// The score box and the list beside it always speak of the same score, and anything that is not one is answered.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));

import { COLLEGE_SCORES as W } from "@/lib/marketing/search/college-scores";
import CollegeList from "./CollegeList";

beforeAll(() => {
  window.matchMedia = ((q: string) => ({ matches: true, media: q })) as typeof window.matchMedia;
});
beforeEach(() => {
  window.localStorage.clear();
  render(<CollegeList />);
});
afterEach(cleanup);

const box = () => screen.getByRole("textbox", { name: W.yours }) as HTMLInputElement;
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const inList = () => document.querySelector(".spc-mark td")?.textContent;
const said = () => document.getElementById(box().getAttribute("aria-describedby")!)?.textContent;

describe("the college score box", () => {
  it("puts a score to the nearest ten in the box itself, and says why", () => {
    for (const [typed, used] of [
      ["1405", "1410"],
      ["1404", "1400"],
    ]) {
      type(typed);
      expect(box().value).toBe(used);
      expect(inList()).toBe(used);
      expect(said()).toContain(W.wrong);
    }
    type("1300");
    expect(said()).not.toContain(W.wrong);
  });

  it("answers what is not a score, and goes back to the one the list uses", () => {
    type("1300");
    for (const typed of ["399", "12", ""]) {
      type(typed);
      fireEvent.blur(box());
      expect(box().value, typed).toBe("1300");
      expect(inList()).toBe("1300");
      expect(said(), typed).toContain(W.wrong);
    }
  });

  it("says it at once of a number that can no longer become one, and nothing while one is being typed", () => {
    type("399");
    expect(said()).toBe(W.wrong);
    expect(box().getAttribute("aria-invalid")).toBe("true");
    for (const typed of ["", "1", "12", "128"]) {
      type(typed);
      expect(said(), typed).not.toContain(W.wrong);
    }
  });
});
