// @vitest-environment jsdom
// A number with nothing real behind it yet (sweep W20, 2026-12-09): its panes are stand-ins, hidden
// from a signed-in student, so its trend takes the whole page and there is no pager of one button.
// A number with real panes, and the design page's stand-ins, are as before. Made-up data only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const m = vi.hoisted(() => ({ portal: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("./portalData", () => ({
  usePortalData: () => m.portal,
  useStudent: () => null,
  useToday: () => new Date(new Date().setHours(0, 0, 0, 0)),
}));
vi.mock("./ProgressSpans", () => ({ Spans: () => null }));
vi.mock("./ProgressGraph", async (actual) => ({
  ...(await actual<typeof import("./ProgressGraph")>()),
  Graph: () => <div data-testid="graph" />,
}));
vi.mock("./ProgressDetails", async (actual) => ({
  ...(await actual<typeof import("./ProgressDetails")>()),
  default: () => <div data-testid="panes" />,
}));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));

import ProgressStat from "./ProgressStat";
import { STUDENTS, activity, type Student } from "./progressData";
import type { StatKey } from "./progressStats";

const student = STUDENTS.weeks3 as Student;
const logs = activity(student);
const draw = (stat: StatKey) =>
  render(
    <ProgressStat
      rail={false}
      student={student}
      logs={logs}
      stat={stat}
      extraTime={1}
      onSkill={() => {}}
    />
  );
const page = () => document.querySelector("[data-single]") as HTMLElement;

beforeEach(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as never;
});
afterEach(() => cleanup());

describe("a number's page for a signed-in student", () => {
  it.each(["questions", "pace"] as StatKey[])(
    "%s: the trend alone across the page, with no pager",
    (stat) => {
      m.portal = {};
      draw(stat);
      expect(page().hasAttribute("data-lone")).toBe(true);
      expect(screen.queryByRole("group", { name: "Page" })).toBeNull();
      expect(screen.getByTestId("graph")).toBeTruthy();
      expect(screen.queryByTestId("panes")).toBeNull();
    }
  );

  it("a number with real panes keeps its pager and panes", () => {
    m.portal = {};
    draw("time");
    expect(page().hasAttribute("data-lone")).toBe(false);
    expect(screen.getByRole("group", { name: "Page" })).toBeTruthy();
  });
});

describe("the design page", () => {
  it("keeps the stand-in panes and the pager on Questions answered", () => {
    m.portal = null;
    draw("questions");
    expect(page().hasAttribute("data-lone")).toBe(false);
    expect(screen.getByRole("group", { name: "Page" })).toBeTruthy();
  });
});
