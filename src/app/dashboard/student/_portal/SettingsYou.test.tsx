// @vitest-environment jsdom
// My SAT on the saved date's own test day: the date stays picked, and tapping it again saves nothing
// (the server would answer that the date has passed). Tapping another date still saves it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const m = vi.hoisted(() => ({
  save: vi.fn(async (input: { testDate: string | null }) => ({
    ok: true as const,
    testType: "sat",
    testDate: input.testDate,
    summary: "",
  })),
}));

vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs", () => ({ useClerk: () => ({}), useUser: () => ({ user: null }) }));
vi.mock("@/lib/portal/settings-actions", () => ({
  actionSaveName: vi.fn(),
  actionSaveTest: m.save,
  actionSyncPhoto: vi.fn(),
}));
vi.mock("./portalData", () => ({
  usePortalData: () => ({ satDates: ["2026-12-05", "2027-03-06", "2027-05-01"] }),
}));
vi.mock("./SettingsScores", () => ({ ScoreReports: () => null }));
vi.mock("./shellBits", () => ({ Me: () => null }));
vi.mock("./settingsStore", async (real) => ({
  ...(await real<typeof import("./settingsStore")>()),
  useSettings: () => ({ testDate: "2026-12-05", extraTime: 1 }),
  setSetting: vi.fn(),
}));

import { Sat } from "./SettingsYou";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T18:00:00Z")); // Dec 5, noon CST: the saved SAT's own day
  m.save.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("My SAT on the test day", () => {
  it("shows the saved date picked, and tapping it again sends nothing and says nothing", () => {
    render(<Sat />);
    const today = screen.getByRole("radio", { name: "December 5, 2026" });
    expect(today).toHaveAttribute("aria-checked", "true");
    fireEvent.click(today);
    expect(m.save).not.toHaveBeenCalled();
    expect(screen.queryByText(/passed|saved/i)).toBeNull();
  });

  it("tapping another date still saves it", () => {
    render(<Sat />);
    fireEvent.click(screen.getByRole("radio", { name: "March 6, 2027" }));
    expect(m.save).toHaveBeenCalledWith({ testType: "sat", testDate: "2027-03-06" });
  });
});
