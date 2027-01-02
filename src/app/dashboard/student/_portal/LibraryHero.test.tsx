// @vitest-environment jsdom
// The Library's opening (founder, 2026-12-27): on each half's sign one Start, which begins the study plan's set, and under
// it the two pages of that subject, Skills and Full library. The scene itself is not drawn here.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { PortalData } from "@/lib/portal/data";
import { SKILLS72 } from "@/lib/skills/ids72";

vi.mock("server-only", () => ({}));
const play = vi.fn();
vi.mock("./play/usePlay", () => ({ usePlay: () => ({ layer: null, play }) }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));
vi.mock("./heroes/stage", () => ({
  createStage: () => {
    throw new Error("no WebGL here");
  },
}));
vi.mock("./heroes/splitSky", () => ({ prepare: vi.fn(), build: vi.fn() }));

const { default: LibraryHero } = await import("./LibraryHero");
const { PortalDataProvider } = await import("./portalData");
const { cameBack, leftOpen } = await import("./folders/left-open");

const planned = SKILLS72.find((s) => s.name === "Percentages")!;
const data = {
  skills: {},
  reinforce: [],
  homework: {
    work: [
      {
        id: "w",
        from: 0,
        state: "todo",
        task: { type: "set", skillId: planned.id, aim: "easier" },
      },
    ],
  },
} as unknown as PortalData;
const pick = vi.fn();
const openSkill = vi.fn();
const show = () =>
  render(
    <PortalDataProvider data={data}>
      <LibraryHero onPick={pick} onSkill={openSkill} />
    </PortalDataProvider>
  );
beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
});

it("starts the study plan's set in one press, as hard as the plan wants it", () => {
  const { container } = show();
  const signs = [...container.querySelectorAll("[data-side]")].map((side) => side.textContent);
  expect(signs.some((words) => /From your study plan, \d+ min/.test(words!))).toBe(true);
  // nothing was ever answered here, so nobody can say it needs practice
  expect(signs.some((words) => /Not started, \d+ min/.test(words!))).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Start Percentages" }));
  expect(play).toHaveBeenCalledWith(
    { kind: "set", skillId: planned.id, skill: "Percentages", aim: "easier" },
    expect.anything()
  );
});

it("has one Start and the two pages on each half, and nothing laid over the scene", () => {
  const { container } = show();
  for (const side of container.querySelectorAll<HTMLElement>("[data-side]")) {
    const sign = within(side);
    expect(sign.getAllByRole("button", { name: /^Start / })).toHaveLength(1);
    expect(sign.getByRole("button", { name: / skills$/ })).toHaveTextContent("Skills");
    expect(sign.getByRole("button", { name: /^Full library, / })).toHaveTextContent("Full library");
  }
  fireEvent.click(screen.getByRole("button", { name: "Math skills" }));
  expect(pick).toHaveBeenLastCalledWith("Math", true);
  fireEvent.click(screen.getByRole("button", { name: "Full library, Reading and Writing" }));
  expect(pick).toHaveBeenLastCalledWith("Reading and Writing", false);
  expect(screen.queryByRole("button", { name: /^Algebra/ })).toBeNull();
});

it("opens the page of the skill it offers, whose folder then stands open on the way back", () => {
  show();
  // the opening itself forgets the last one
  expect(cameBack()).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^Percentages/ }));
  expect(openSkill).toHaveBeenCalledWith(
    "Math",
    expect.objectContaining({ name: "Percentages", domain: planned.domain })
  );
  expect(cameBack()).toBe("Percentages");
  expect(leftOpen("Math")).toEqual([planned.domain]);
  expect(leftOpen(planned.domain)).toHaveLength(1);
});
