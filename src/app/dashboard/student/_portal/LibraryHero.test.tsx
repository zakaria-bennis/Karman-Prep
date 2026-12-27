// @vitest-environment jsdom
// The Library's three ways in (founder, 2026-12-23), all on each half's sign: Start begins the study plan's set, Skills
// opens the subject's skills by domain, and Full library opens everything. The scene itself is not drawn here.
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
const { tabHome } = await import("./tabHome");
const { comeBack } = await import("./folders/left-open");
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
  show();
  expect(screen.getByText(/From your study plan, \d+ min/)).toBeInTheDocument();
  expect(screen.getByText(/Needs practice, \d+ min/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Start Percentages" }));
  expect(play).toHaveBeenCalledWith(
    { kind: "set", skillId: planned.id, skill: "Percentages", aim: "easier" },
    expect.anything()
  );
});

it("opens a subject's skills by domain, each with its own Start, and comes back", () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: "Math skills" }));
  // the way back is only on the skills page
  const back = () => screen.queryByRole("button", { name: "Back to Library" });
  const list = within(
    back()!.closest<HTMLElement>("[data-page-bar]")!.parentElement!.parentElement!
  );
  fireEvent.click(list.getByRole("button", { name: /^Geometry/ }));
  fireEvent.click(list.getByRole("button", { name: /^Circles, 2 skills/ }));
  // each skill has its card and its level beside its name
  expect(list.getByRole("button", { name: /^Circles and radians/ })).toHaveTextContent(
    "Not started"
  );
  fireEvent.click(list.getByRole("button", { name: "Start Circles and radians" }));
  expect(play.mock.calls[0][0]).toMatchObject({ kind: "set", skill: "Circles and radians" });
  fireEvent.click(list.getByRole("button", { name: /^Circles and radians/ }));
  expect(openSkill).toHaveBeenCalledWith(
    "Math",
    expect.objectContaining({ domain: "Geometry and Trigonometry" })
  );
  // Library in the menu goes back to the two halves
  act(() => tabHome("library"));
  expect(back()).toBeNull();
});

it("comes back from a skill to the folders as they were, at that skill", () => {
  const first = show();
  fireEvent.click(screen.getByRole("button", { name: "Math skills" }));
  fireEvent.click(screen.getByRole("button", { name: /^Geometry and Trigonometry/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Circles, 2 skills/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Circles and radians/ }));
  expect(openSkill.mock.calls[0][1]).toMatchObject({ inFolders: true });
  first.unmount();
  comeBack("Math", "Circles and radians");
  const second = show();
  expect(screen.getByRole("button", { name: /^Circles, 2 skills/ })).toHaveAttribute(
    "aria-expanded",
    "true"
  );
  expect(document.activeElement).toHaveTextContent("Circles and radians");
  second.unmount();
  // once only: the Library opened again starts at its two halves
  show();
  expect(screen.queryByRole("button", { name: /^Circles, 2 skills/ })).toBeNull();
});

it("opens the full library from the sign, and from a subject's skills", () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: "Full library, Reading and Writing" }));
  expect(pick).toHaveBeenLastCalledWith("Reading and Writing");
  fireEvent.click(screen.getByRole("button", { name: "Math skills" }));
  fireEvent.click(screen.getByRole("button", { name: "Full library" }));
  expect(pick).toHaveBeenLastCalledWith("Math");
});
