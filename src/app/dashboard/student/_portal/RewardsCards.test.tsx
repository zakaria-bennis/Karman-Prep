// @vitest-environment jsdom
// The skill cards live in Rewards (founder, 2026-12-24): a quiet section with how many stand at each metal and the best
// ones, and one button that opens every card on the whole screen. No 3D is drawn here, so the 2D cards show.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { PortalData } from "@/lib/portal/data";
import { SKILLS72 } from "@/lib/skills/ids72";

vi.mock("server-only", () => ({}));
// the server's own work, which a browser never loads
vi.mock("@/lib/portal/reward-actions", () => ({}));
const play = vi.fn();
vi.mock("./play/usePlay", () => ({ usePlay: () => ({ layer: null, play }) }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));
vi.mock("./cards/ring", () => ({ startRing: () => Promise.reject(new Error("no 3D here")) }));
vi.mock("./RewardsBox", () => ({ default: () => null, Coin: () => null }));
vi.mock("./RewardsGlass", () => ({ default: () => null }));

const { NO_COUNTS } = await import("@/lib/portal/challenge-counts");
const { default: Rewards } = await import("./Rewards");
const { PortalDataProvider } = await import("./portalData");
const { tabHome } = await import("./tabHome");

const openSkill = vi.fn();
const show = (skills: Record<string, { level: number }>) => {
  const data = {
    skills,
    reinforce: [],
    student: { exams: [], log: [] },
    bestStreak: 0,
    rewards: {
      coins: 0,
      owned: [],
      passes: {},
      week: [],
      lifetime: 0,
      today: 0,
      bestDay: 0,
      multiplier: { now: 1, top: 1, held: 0 },
      unlocked: [],
    },
    challenges: NO_COUNTS,
  } as unknown as PortalData;
  render(
    <PortalDataProvider data={data}>
      <Rewards rail={true} onTrail={() => {}} onSkill={openSkill} />
    </PortalDataProvider>
  );
};
const section = () => within(screen.getByRole("region", { name: "Skill cards" }));
beforeEach(() => {
  vi.clearAllMocks();
  const Watch = class {
    observe() {}
    disconnect() {}
  };
  vi.stubGlobal("ResizeObserver", Watch);
  vi.stubGlobal("IntersectionObserver", Watch);
});

it("counts the cards at each metal and shows the best ones first", () => {
  show({
    Percentages: { level: 2 },
    "Circles and radians": { level: 4 },
    Probability: { level: 1 },
  });
  const counts = section().getAllByRole("list")[0];
  expect(
    within(counts)
      .getAllByRole("listitem")
      .map((li) => li.textContent)
  ).toEqual([
    "Platinum1",
    "Gold0",
    "Silver1",
    "Bronze1",
    "In progress0",
    `Not started${SKILLS72.length - 3}`,
  ]);
  const best = section().getByRole("list", { name: "Your cards, best first" });
  expect(
    within(best)
      .getAllByRole("button")
      .map((b) => b.getAttribute("aria-label"))
  ).toEqual(["Circles and radians, Platinum", "Percentages, Silver", "Probability, Bronze"]);
});

it("turns the carousel by the arrow keys, one Tab stop for all of it", () => {
  show({
    Percentages: { level: 2 },
    "Circles and radians": { level: 4 },
    Probability: { level: 1 },
  });
  const front = () => {
    const stops = within(section().getByRole("list", { name: "Your cards, best first" }))
      .getAllByRole("button")
      .filter((b) => b.tabIndex === 0);
    expect(stops).toHaveLength(1);
    return stops[0];
  };
  expect(front()).toHaveAccessibleName("Percentages, Silver");
  fireEvent.keyDown(front(), { key: "ArrowRight" });
  expect(front()).toHaveAccessibleName("Probability, Bronze");
  expect(front()).toHaveFocus();
  fireEvent.keyDown(front(), { key: "ArrowRight" });
  expect(front()).toHaveAccessibleName("Probability, Bronze");
});

it("tells a new student how the first card is earned", () => {
  show({});
  expect(
    section().getByText("Your first card: get 3 right in a row in one set for Bronze.")
  ).toBeInTheDocument();
});

it("opens every card on the whole screen, one card close, its set, its skill, and comes back", async () => {
  show({ Percentages: { level: 3 } });
  fireEvent.click(section().getByRole("button", { name: "Percentages, Gold" }));
  expect(await screen.findByText("Get 6 right in a row in one set for Platinum.")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Start Percentages" }));
  expect(play.mock.calls[0][0]).toMatchObject({ kind: "set", skill: "Percentages" });
  fireEvent.click(screen.getByRole("button", { name: "Lesson and more" }));
  expect(openSkill).toHaveBeenCalledWith(
    expect.objectContaining({ section: "Math", skill: expect.objectContaining({ level: 3 }) })
  );
  fireEvent.click(screen.getByRole("button", { name: "Back to Skill cards" }));
  fireEvent.click(screen.getByRole("button", { name: "Reading and Writing" }));
  expect(await screen.findByRole("button", { name: /^Supporting details/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Back to Rewards" }));
  // and Rewards in the menu closes them too
  fireEvent.click(section().getByRole("button", { name: "Open gallery" }));
  expect(screen.queryByRole("region", { name: "Skill cards" })).toBeNull();
  act(() => tabHome("rewards"));
  expect(section().getByRole("button", { name: "Open gallery" })).toBeInTheDocument();
});
