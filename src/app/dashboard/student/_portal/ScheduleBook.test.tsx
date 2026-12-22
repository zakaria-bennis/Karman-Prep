// @vitest-environment jsdom
// Booking with a tutor who has no booking calendar: the student reads why, and Karman is told.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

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
const show = () =>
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
});
