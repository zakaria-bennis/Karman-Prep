// @vitest-environment jsdom
// The Library's three ways in (founder, 2026-12-23): Start begins the study plan's set, the sign opens the
// subject's skills, and the scene opens its whole library. The scene itself is not drawn here.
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
vi.mock("./heroes/splitSky", () => ({ build: vi.fn() }));

const { default: LibraryHero } = await import("./LibraryHero");
const { PortalDataProvider } = await import("./portalData");
const { libraryHome } = await import("./libraryHome");
const { act } = await import("react");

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
beforeEach(() => vi.clearAllMocks());

it("starts the study plan's set in one press, as hard as the plan wants it", () => {
  show();
  expect(screen.getByText(/From your study plan, \d+ min/)).toBeInTheDocument();
  expect(screen.getByText(/Needs practice, \d+ min/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Start Percentages" }));
  expect(play).toHaveBeenCalledWith(
    { kind: "set", skillId: planned.id, skill: "Percentages", aim: "easier" },
    expect.anything()
  );
});

it("opens a subject's skills from its sign, each with its own Start, and comes back", () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: /^Math/ }));
  const list = within(screen.getByRole("heading", { name: "Math" }).parentElement!);
  fireEvent.click(list.getByRole("button", { name: /^Geometry/ }));
  fireEvent.click(list.getByRole("button", { name: "Start Circle theorems" }));
  expect(play.mock.calls[0][0]).toMatchObject({ kind: "set", skill: "Circle theorems" });
  fireEvent.click(list.getByRole("button", { name: "Circle theorems" }));
  expect(openSkill).toHaveBeenCalledWith(
    "Math",
    expect.objectContaining({ domain: "Geometry and Trigonometry" })
  );
  // the skill offered at the top is the one marked in its domain
  expect(list.getAllByText("Start here")).toHaveLength(1);
  // Library in the menu goes back to the two halves
  act(() => libraryHome());
  expect(screen.queryByRole("heading", { name: "Math" })).toBeNull();
});

it("opens the whole library from the scene, and from a subject's skills", () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: "Open the Reading and Writing library" }));
  expect(pick).toHaveBeenLastCalledWith("Reading and Writing");
  fireEvent.click(screen.getByRole("button", { name: /^Math/ }));
  fireEvent.click(screen.getByRole("button", { name: "All practice" }));
  expect(pick).toHaveBeenLastCalledWith("Math");
});
