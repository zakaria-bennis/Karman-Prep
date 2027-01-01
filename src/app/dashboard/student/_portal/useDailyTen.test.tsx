// @vitest-environment jsdom
// Progress's Start and the Library's: with Free's questions used up the Upgrade sheet opens, unless today's
// Daily 10 is half done, which can be finished (assembler/begun-run.ts).
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const { play, askUpgrade } = vi.hoisted(() => ({ play: vi.fn(), askUpgrade: vi.fn() }));
let data: unknown = null;
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("./portalData", () => ({ usePortalData: () => data, useStreak: () => 0 }));
vi.mock("./play/usePlay", () => ({ usePlay: () => ({ layer: null, play }) }));
vi.mock("./play/warm", () => ({ useWarm: () => null }));
vi.mock("./upgradeStore", () => ({ askUpgrade }));
vi.mock("./flame/StreakFlame", () => ({ StreakLine: () => null }));
import { Today } from "./practice";
import { useDailyTen } from "./useDailyTen";

function Progress() {
  const daily = useDailyTen();
  return <button onClick={daily.start}>{daily.word}</button>;
}
const student = (begun: object) => ({
  planId: "free",
  plan: "practice",
  access: { questionsLeft: 0 },
  today: { dailyDone: false, challengeDone: true, kept: false },
  begun,
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it.each([
  ["Progress", Progress],
  ["the Library", Today],
])("%s finishes a half done Daily 10 with no free question left", (_, Page) => {
  data = student({});
  const { unmount } = render(<Page />);
  fireEvent.click(screen.getByRole("button", { name: "Start Daily 10" }));
  expect(askUpgrade).toHaveBeenCalledWith("questions");
  expect(play).not.toHaveBeenCalled();
  unmount();
  data = student({ daily: { answered: 4, total: 10 } });
  render(<Page />);
  fireEvent.click(screen.getByRole("button", { name: /^(Start|Keep going with) Daily 10$/ }));
  expect(play).toHaveBeenCalledOnce();
});

it("is not called a start once today's is done", () => {
  data = { ...student({}), today: { dailyDone: true, challengeDone: true, kept: true } };
  render(<Progress />);
  expect(screen.getByRole("button").textContent).toBe("See today\u2019s Daily 10");
});
