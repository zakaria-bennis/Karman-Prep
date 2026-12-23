// @vitest-environment jsdom
// Booking with a tutor who has no booking calendar: the student reads why, and Karman is told.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";

vi.mock("./portalData", () => ({
  usePortalData: () => null,
  useSkills: () => [],
  useToday: () => new Date("2027-03-12T00:00:00"),
}));
vi.mock("./ScheduleCheer", () => ({ default: () => null }));

import Book from "./ScheduleBook";
import { schedule } from "./scheduleStore";

const account = {
  pack: "private-10" as const,
  bought: 10,
  bonusMinutes: 0,
  latePass: true,
  moves: [],
  sessions: [],
};
const nothing = () => {};
const show = (child?: string) =>
  render(
    <Book
      account={account}
      now={Date.parse("2027-03-12T15:00:00Z")}
      moving={null}
      full={false}
      onBooked={nothing}
      onMoved={nothing}
      onBuy={nothing}
      onChat={nothing}
      child={child}
    />
  );

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true }))
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the booking screen", () => {
  it("tells Karman when the tutor has no booking calendar", () => {
    schedule.load({
      account,
      tutor: { name: "Daniel Whitaker", clerkId: "t", eventTypeId: null },
      satDay: null,
    });
    expect(fetch).not.toHaveBeenCalled();
    show();
    expect(screen.getByText("Daniel is setting up their calendar.")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("/api/bookings/setup-needed", { method: "POST" });
  });

  const tutor = { name: "Elena Whitaker", clerkId: "t", eventTypeId: 7 };

  it("draws the tutor's open times when they arrive, without waiting for the clock", async () => {
    let answer = (_: unknown) => {};
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise((done) => (answer = done)))
    );
    schedule.load({ account, tutor, satDay: null });
    show();
    expect(screen.getByText("Opening Elena\u2019s calendar")).toBeInTheDocument();
    expect(screen.queryByText("Nothing open")).toBeNull();
    answer({ ok: true, json: async () => ({ slots: [{ start: "2027-03-15T20:15:00Z" }] }) });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /March 15, 1 open/ })).toBeEnabled()
    );
  });

  it("never says the tutor has no time when their calendar could not be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, status: 502 }))
    );
    schedule.load({ account, tutor, satDay: null });
    show();
    expect(await screen.findByText(/calendar didn\u2019t open/)).toBeInTheDocument();
    expect(screen.queryByText(/no open times/)).toBeNull();
  });

  it("asks for a parent's own student, and leaves what to work on to them and the tutor", async () => {
    const ask = vi.fn(async (_: string) => ({
      ok: true,
      json: async () => ({ slots: [{ start: "2027-03-15T20:00:00Z" }] }),
    }));
    vi.stubGlobal("fetch", ask);
    schedule.load({ account, tutor, satDay: null }, "child-id");
    show("Theo");
    await screen.findByRole("button", { name: /March 15, 1 open/ });
    expect(ask.mock.calls[0][0]).toContain("student=child-id");
    expect(screen.queryByText("Work on")).toBeNull();
    expect(screen.getByPlaceholderText("Note for Elena")).toBeInTheDocument();
  });
});
