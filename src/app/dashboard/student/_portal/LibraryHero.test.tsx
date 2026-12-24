// @vitest-environment jsdom
// The Library's three ways in (founder, 2026-12-23), all on each half's sign: Start begins the study plan's set, Skill cards
// opens the subject's skill cards, and Full library opens everything. The scene itself is not drawn here.
import { fireEvent, render, screen } from "@testing-library/react";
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
vi.mock("./cards/ring", () => ({ startRing: () => Promise.reject(new Error("no 3D here")) }));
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

it("opens a subject's skill cards, each with what it needs next and its own Start, and comes back", async () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: "Math skill cards" }));
  // no 3D here: every card of the subject, by domain, with the one to do next marked
  const card = await screen.findByRole("button", { name: /^Circle theorems/ });
  expect(screen.getAllByText("Start here")).toHaveLength(1);
  expect(screen.getAllByText("Not started").length).toBeGreaterThan(30);
  fireEvent.click(card);
  expect(screen.getByText("Get 3 right in a row in one set for Bronze.")).toBeInTheDocument();
  expect(screen.getByText("5 in a row")).toBeInTheDocument();
  // nothing earned yet: nothing to share
  expect(screen.queryByRole("button", { name: /^Share/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Start Circle theorems" }));
  expect(play.mock.calls[0][0]).toMatchObject({ kind: "set", skill: "Circle theorems" });
  fireEvent.click(screen.getByRole("button", { name: "Lesson and more" }));
  expect(openSkill).toHaveBeenCalledWith(
    "Math",
    expect.objectContaining({ domain: "Geometry and Trigonometry" })
  );
  // back to the cards, over to the other subject, and Library in the menu goes back to the two halves
  fireEvent.click(screen.getByRole("button", { name: "Skill cards" }));
  fireEvent.click(screen.getByRole("button", { name: "Reading and Writing" }));
  expect(await screen.findByRole("button", { name: /^Supporting details/ })).toBeInTheDocument();
  act(() => libraryHome());
  expect(screen.queryByRole("button", { name: "Library" })).toBeNull();
});

it("opens the full library from the sign, and from a subject's cards", () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: "Full library, Reading and Writing" }));
  expect(pick).toHaveBeenLastCalledWith("Reading and Writing");
  fireEvent.click(screen.getByRole("button", { name: "Math skill cards" }));
  fireEvent.click(screen.getByRole("button", { name: "Full library" }));
  expect(pick).toHaveBeenLastCalledWith("Math");
});
