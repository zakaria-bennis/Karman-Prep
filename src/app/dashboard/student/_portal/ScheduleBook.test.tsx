// @vitest-environment jsdom
// Booking with a tutor who has no booking calendar: the student reads why, and Karman is told.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

vi.mock("./portalData", () => ({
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
    expect(screen.getByText("Daniel’s calendar isn’t open yet.")).toBeInTheDocument();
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

  it("asks again at a press when the tutor's calendar did not open", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const ask = vi.fn(async (): Promise<object> => ({ ok: false, status: 502 }));
    vi.stubGlobal("fetch", ask);
    schedule.load({ account, tutor, satDay: null });
    show();
    const again = await screen.findByRole("button", { name: "Try again" });
    ask.mockResolvedValue({
      ok: true,
      json: async () => ({ slots: [{ start: "2027-03-15T20:00:00Z" }] }),
    });
    fireEvent.click(again);
    expect(await screen.findByRole("button", { name: /March 15, 1 open/ })).toBeEnabled();
  });

  it("calls a tutor with no name on file your tutor, whole", () => {
    schedule.load({
      account,
      tutor: { name: "your tutor", clerkId: "t", eventTypeId: null },
      satDay: null,
    });
    show();
    expect(screen.getByRole("button", { name: "Message your tutor" })).toBeInTheDocument();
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
    expect(screen.getByPlaceholderText("Note for Elena")).toBeInTheDocument();
  });

  /** A tutor open March 15 and 30 and April 5, and the sessions a student already has. */
  const open = async (sessions: object[] = [], ready = /March 15, 1 open/) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          slots: ["2027-03-15", "2027-03-30", "2027-04-05"].map((d) => ({
            start: `${d}T20:00:00Z`,
          })),
        }),
      }))
    );
    const held = { ...account, sessions } as never;
    schedule.load({ account: held, tutor, satDay: null });
    render(
      <Book
        account={held}
        now={Date.parse("2027-03-12T15:00:00Z")}
        moving={null}
        full={false}
        onBooked={nothing}
        onMoved={nothing}
        onBuy={nothing}
        onChat={nothing}
      />
    );
    await screen.findByRole("button", { name: ready });
  };

  it("turns the months, one past the last day that can be booked, and never before the first", async () => {
    await open();
    const next = screen.getByRole("button", { name: "Next month" });
    const back = screen.getByRole("button", { name: "Previous month" });
    expect(screen.getByText("March 2027")).toBeInTheDocument();
    expect(back).toBeDisabled();
    fireEvent.click(next);
    expect(screen.getByText("April 2027")).toBeInTheDocument();
    // the month's first open day is chosen, with its times
    expect(screen.getByRole("button", { pressed: true, name: /open/ })).toHaveAccessibleName(
      /March 30, 1 open/
    );
    fireEvent.click(next);
    expect(screen.getByText("May 2027")).toBeInTheDocument();
    expect(screen.getByText("Sessions open 4 weeks ahead")).toBeInTheDocument();
    expect(next).toBeDisabled();
    fireEvent.click(back);
    fireEvent.click(back);
    expect(screen.getByRole("button", { name: /March 15, 1 open/ })).toBeEnabled();
  });

  it("says the hour of a session already booked, on its day and beside it", async () => {
    await open([
      {
        id: "a",
        start: Date.parse("2027-03-16T21:30:00Z"),
        minutes: 60,
        focus: [],
        state: "booked",
      },
    ]);
    const day = screen.getByRole("button", { name: /March 16, nothing open, your session/ });
    expect(day.querySelector("em")?.textContent).toMatch(/^\d+:30$/);
    fireEvent.click(day);
    expect(screen.getByText("Booked")).toBeInTheDocument();
    expect(screen.queryByText(/Nothing this day/)).toBeNull();
  });

  it("asks a student one thing, in their own words, and sends it with the booking", async () => {
    await open();
    expect(screen.queryByText("Requests")).toBeNull();
    expect(screen.queryByText("Pacing")).toBeNull();
    fireEvent.change(screen.getByPlaceholderText("Anything you want Elena to go over?"), {
      target: { value: "Question 12 on my last exam" },
    });
    fireEvent.click(screen.getByRole("button", { name: /March 15, 1 open/ }));
    const times = within(screen.getByRole("list", { name: /^Times/ })).getAllByRole("button");
    fireEvent.click(times.find((b) => !b.hasAttribute("disabled"))!);
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith("/api/bookings/create", expect.anything())
    );
    const sent = vi.mocked(fetch).mock.calls.find(([to]) => to === "/api/bookings/create")!;
    const body = JSON.parse(String(sent[1]?.body));
    expect(body.note).toBe("Question 12 on my last exam");
    expect(body).not.toHaveProperty("focus");
  });
});
