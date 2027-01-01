// @vitest-environment jsdom
// The welcome asks for the SAT month only when the student has no date that is still theirs: a saved
// date stays theirs through its test day (Central), and is asked again from the next Central day.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const m = vi.hoisted(() => ({ portal: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("gsap", () => ({
  default: { timeline: () => ({ fromTo: () => ({ fromTo: () => ({}) }) }) },
}));
vi.mock("./portalData", () => ({ usePortalData: () => m.portal }));
vi.mock("./HomeworkBuddy", () => ({ Buddy: () => null }));
vi.mock("./homeworkMotion", () => ({ calm: () => true }));
vi.mock("@/components/shared/confetti", () => ({ confetti: () => () => {} }));
vi.mock("./settingsStore", () => ({ setSetting: vi.fn() }));
vi.mock("@/lib/portal/settings-actions", () => ({ actionSaveTest: vi.fn() }));
vi.mock("@/lib/portal/welcome-actions", () => ({ actionWelcomed: vi.fn() }));
vi.mock("@/components/shared/Orb", () => ({ Orb: () => null }));

import Welcome from "./Welcome";

const show = (testDate: string | null) => {
  m.portal = {
    firstName: "Ava",
    planId: "pro",
    testDate,
    satDates: ["2027-05-01", "2027-06-05"],
    generatedAdmin: null,
  };
  render(<Welcome paid={false} onDone={() => {}} />);
};
const asks = () => screen.queryByRole("radiogroup", { name: "When is your SAT?" }) !== null;

describe("the welcome's SAT question", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    window.matchMedia = (() => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as never;
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("speaks to a Pro student as a pro, and names any other plan", () => {
    show("2027-05-01");
    const said = {
      pro: "You're a pro.",
      practice: "You're a pro.",
      cohort: "You're on the 9-week Cohort.",
    };
    for (const [planId, line] of Object.entries(said)) {
      cleanup();
      m.portal = { ...(m.portal as object), planId };
      render(<Welcome paid={false} onDone={() => {}} />);
      expect(screen.getByText(line)).toBeTruthy();
    }
  });

  it("does not ask on the test day itself (00:30 and 23:30 Central): the date is still theirs", () => {
    for (const iso of ["2027-03-06T06:30:00Z", "2027-03-07T05:30:00Z"]) {
      vi.setSystemTime(new Date(iso));
      show("2027-03-06");
      expect(asks()).toBe(false);
      expect(screen.getByRole("button", { name: "Let's go" })).toBeTruthy();
      cleanup();
    }
  });

  it("asks again from the next Central day, once the date has passed", () => {
    vi.setSystemTime(new Date("2027-03-07T06:30:00Z")); // Mar 7, 00:30 CST
    show("2027-03-06");
    expect(asks()).toBe(true);
    expect(screen.queryByRole("radio", { name: /March/ })).toBeNull();
    expect(screen.getByRole("radio", { name: /May/ })).toBeTruthy();
  });

  it("asks a student with no date", () => {
    vi.setSystemTime(new Date("2027-03-06T06:30:00Z"));
    show(null);
    expect(asks()).toBe(true);
  });
});
