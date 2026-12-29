// @vitest-environment jsdom
// My SAT's checklist (part D-5): every SAT date still ahead with a tick box, the nearest ticked one
// marked Next. Each tick saves the whole list; on its own test day the next date stays ticked and
// fixed. A failed save puts the ticks back.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const m = vi.hoisted(() => ({
  read: vi.fn(),
  save: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs", () => ({ useClerk: () => ({}), useUser: () => ({ user: null }) }));
vi.mock("@/lib/portal/settings-actions", () => ({
  actionSaveName: vi.fn(),
  actionSyncPhoto: vi.fn(),
}));
vi.mock("@/lib/portal/sat-dates-actions", () => ({
  actionSatDates: m.read,
  actionSaveSatDates: m.save,
}));
vi.mock("./portalData", () => {
  // the same student at every redraw, as in the app: a new one each time read the old dates over the saved ones
  const student = { satDates: ["2026-12-05", "2027-03-06", "2027-05-01"] };
  return { usePortalData: () => student };
});
vi.mock("./SettingsScores", () => ({ ScoreReports: () => null }));
vi.mock("./shellBits", () => ({ Me: () => null }));
vi.mock("./settingsStore", async (real) => ({
  ...(await real<typeof import("./settingsStore")>()),
  useSettings: () => ({ testDate: "2026-12-05", extraTime: 1 }),
  setSetting: vi.fn(),
}));

import { Sat } from "./SettingsYou";

const box = (name: string) => screen.getByRole("checkbox", { name: new RegExp(name) });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  m.read.mockReset();
  m.save.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("My SAT's dates", () => {
  it("ticks the chosen dates, marks the nearest Next, and saves the whole list", async () => {
    vi.setSystemTime(new Date("2026-12-01T18:00:00Z"));
    m.read.mockResolvedValue({ ok: true, chosen: ["2027-05-01"], next: "2027-05-01" });
    m.save.mockResolvedValue({
      ok: true,
      chosen: ["2027-03-06", "2027-05-01"],
      next: "2027-03-06",
    });
    render(<Sat />);
    await waitFor(() => expect((box("May 1, 2027") as HTMLInputElement).checked).toBe(true));
    expect((box("March 6, 2027") as HTMLInputElement).checked).toBe(false);
    fireEvent.click(box("March 6, 2027"));
    await waitFor(() =>
      expect(m.save).toHaveBeenCalledWith({ dates: ["2027-05-01", "2027-03-06"] })
    );
    await waitFor(() =>
      expect(screen.getByText("Next").closest("label")).toBe(box("March 6").closest("label"))
    );
  });

  it("keeps the test day's date ticked and fixed, and leaves it out of what is sent", async () => {
    vi.setSystemTime(new Date("2026-12-05T18:00:00Z")); // Dec 5, noon CST: the saved SAT's own day
    m.read.mockResolvedValue({ ok: true, chosen: ["2026-12-05"], next: "2026-12-05" });
    m.save.mockResolvedValue({
      ok: true,
      chosen: ["2026-12-05", "2027-03-06"],
      next: "2026-12-05",
    });
    render(<Sat />);
    await waitFor(() => expect(box("December 5, 2026")).toBeDisabled());
    fireEvent.click(box("March 6, 2027"));
    await waitFor(() => expect(m.save).toHaveBeenCalledWith({ dates: ["2027-03-06"] }));
  });

  it("says how long Pro stays open when it does not follow the new date yet", async () => {
    vi.setSystemTime(new Date("2026-12-01T18:00:00Z"));
    const pro = "Your new date is saved. Pro stays open until March 6. Karman can keep it going.";
    m.read.mockResolvedValue({ ok: true, chosen: [], next: null, pro: null });
    m.save.mockResolvedValue({ ok: true, chosen: ["2027-05-01"], next: "2027-05-01", pro });
    render(<Sat />);
    await waitFor(() => expect(m.read).toHaveBeenCalled());
    expect(screen.queryByText(pro)).toBeNull();
    fireEvent.click(box("May 1, 2027"));
    expect(await screen.findByText(pro)).toBeTruthy();
  });

  it("puts the ticks back when the save fails, and says why", async () => {
    vi.setSystemTime(new Date("2026-12-01T18:00:00Z"));
    m.read.mockResolvedValue({ ok: true, chosen: [], next: null });
    m.save.mockResolvedValue({ ok: false, error: "That date has passed. Pick another." });
    render(<Sat />);
    await waitFor(() => expect(m.read).toHaveBeenCalled());
    fireEvent.click(box("March 6, 2027"));
    expect(await screen.findByText("That date has passed. Pick another.")).toBeTruthy();
    expect((box("March 6, 2027") as HTMLInputElement).checked).toBe(false);
  });
});
