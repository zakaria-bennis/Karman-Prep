// @vitest-environment jsdom
// Too few coins: what the button offers, and that it never offers what would not start.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const { play, refresh, startAtHome } = vi.hoisted(() => ({
  play: vi.fn(),
  refresh: vi.fn(),
  startAtHome: vi.fn(),
}));
let data: unknown = null;
let closed: (finished: boolean) => void = () => {};
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: refresh }) }));
vi.mock("./portalData", () => ({
  usePortalData: () => data,
  useSkills: () => ({
    Math: [{ skills: [{ level: 3 }] }],
    "Reading and Writing": [{ skills: [{ level: 0 }] }],
  }),
}));
vi.mock("./play/usePlay", () => ({
  usePlay: (_: unknown, onClosed: typeof closed) => {
    closed = onClosed;
    return { layer: null, play };
  },
}));
vi.mock("./nextTask", async (actual) => ({
  ...(await actual<typeof import("./nextTask")>()),
  startAtHome,
}));
import { EarnCoins } from "./EarnCoins";

const student = (
  dailyDone: boolean,
  challengeDone: boolean,
  questionsLeft: number | null = null
) => ({
  planId: "free",
  access: { questionsLeft },
  today: { dailyDone, challengeDone },
  homework: { work: [] },
});
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("too few coins", () => {
  it("starts the Daily 10, and counts the coins again once it is finished", () => {
    data = student(false, false);
    render(<EarnCoins />);
    expect(screen.getByRole("button").textContent).toBe("You're broke, go study");
    press("You're broke, go study. Starts your Daily 10.");
    expect(play).toHaveBeenCalledWith({ kind: "daily" });
    act(() => closed(false));
    expect(refresh).not.toHaveBeenCalled();
    act(() => closed(true));
    expect(refresh).toHaveBeenCalled();
  });

  it("goes on to what today still has, then to Endless mode in the subject with more to learn", () => {
    data = student(true, false);
    const { rerender } = render(<EarnCoins />);
    press("You're broke, go study. Starts your Challenge.");
    expect(startAtHome).toHaveBeenCalledWith("challenge");
    data = student(true, true);
    rerender(<EarnCoins />);
    press("You're broke, go study. Starts Endless mode.");
    expect(play).toHaveBeenCalledWith({
      kind: "endless",
      scope: { kind: "section", section: "Reading and Writing" },
    });
  });

  it("offers nothing that asks for a question once Free's are used up", () => {
    data = student(false, false, 0);
    const { rerender } = render(<EarnCoins />);
    expect(screen.getByRole("button", { name: /Starts your Challenge/ })).toBeTruthy();
    data = student(false, true, 0);
    rerender(<EarnCoins />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
