// @vitest-environment jsdom
// Pressed through on 2026-12-23: Tab stays inside the parent's message sheet and focus goes back when it
// closes; the booking sheet has a way out for a screen reader; and a seat's link that could not be copied
// is shown, so the parent is never left with a button that did nothing.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sampleView } from "@/app/dev/parent/samples";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("../actions", () => ({
  sendMessageAction: vi.fn(),
  markReadAction: vi.fn(),
  openSeatBillingAction: vi.fn(),
  seatReceiptsAction: async () => ({
    ok: true,
    receipts: [{ id: "ch_1", at: "2027-01-01T18:00:00Z", cents: 99500, url: "https://x.y/r" }],
  }),
}));
vi.mock("@/app/dashboard/parent/invite-actions", () => ({ makeStudentInviteAction: vi.fn() }));
vi.mock("next/font/local", () => ({
  default: () => ({ className: "", variable: "", style: { fontFamily: "" } }),
}));

import { BookSheet } from "./BookSheet";
import { Ctx, type BookingAsk, type MessageAsk, type ParentPortal } from "./context";
import { SeatLink } from "./LinkFirst";
import { Sheet } from "./Sheet";

const data = sampleView("private", undefined);
const value: ParentPortal = {
  data,
  child: data.child,
  rail: true,
  still: true,
  dark: true,
  setDark: () => {},
  go: () => {},
  ask: () => {},
  say: () => {},
  refresh: () => {},
};

afterEach(() => vi.unstubAllGlobals());

describe("the parent's message sheet", () => {
  it("keeps Tab inside, both ways, and gives focus back when it closes", () => {
    const page = (ask: MessageAsk | null) => (
      <Ctx.Provider value={value}>
        <button type="button">Write</button>
        <Sheet ask={ask} onClose={() => {}} />
      </Ctx.Provider>
    );
    const { rerender } = render(page(null));
    const opener = screen.getByRole("button", { name: "Write" });
    opener.focus();
    rerender(page({ kind: "message" }));
    const words = screen.getByRole("textbox");
    const cancel = screen.getByRole("button", { name: "Close" });
    // with nothing written Send is off, so Close is the last
    cancel.focus();
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(words);
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(cancel);
    rerender(page(null));
    expect(document.activeElement).toBe(opener);
  });

  it("keeps unsent words for the same ask, and never shows them under another", () => {
    const page = (ask: MessageAsk | null) => (
      <Ctx.Provider value={value}>
        <Sheet ask={ask} onClose={() => {}} />
      </Ctx.Provider>
    );
    const words = () => screen.getByRole<HTMLTextAreaElement>("textbox");
    const { rerender } = render(page({ kind: "miss_class", sessionId: "a" }));
    fireEvent.change(words(), { target: { value: "Fridays after five" } });
    rerender(page(null));
    rerender(page({ kind: "miss_class", sessionId: "a" }));
    expect(words().value).toBe("Fridays after five");
    rerender(page(null));
    rerender(page({ kind: "message" }));
    expect(words().value).toBe("");
  });

  it("never shows words about one child under another", () => {
    const page = (id: string, ask: MessageAsk | null) => (
      <Ctx.Provider value={{ ...value, child: { ...data.child!, id } }}>
        <Sheet ask={ask} onClose={() => {}} />
      </Ctx.Provider>
    );
    const words = () => screen.getByRole<HTMLTextAreaElement>("textbox");
    const { rerender } = render(page("nora", { kind: "message" }));
    fireEvent.change(words(), { target: { value: "About Nora" } });
    rerender(page("nora", null));
    rerender(page("theo", null));
    rerender(page("theo", { kind: "message" }));
    expect(words().value).toBe("");
  });
});

describe("the parent's booking sheet", () => {
  it("has a Close that Tab and a screen reader reach, and keeps Tab inside", () => {
    const onClose = vi.fn();
    const page = (ask: BookingAsk | null) => (
      <Ctx.Provider value={{ ...value, child: data.child && { ...data.child, booking: null } }}>
        <BookSheet ask={ask} onClose={onClose} />
      </Ctx.Provider>
    );
    render(page({ kind: "book" }));
    const close = screen.getByRole("button", { name: "Close" });
    const write = screen.getByRole("button", { name: "Write a message" });
    write.focus();
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(write);
    fireEvent.click(close);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps the picked time on screen while a move is sent, and after it is refused", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      }
    );
    let answer = (_: Response) => {};
    const hour = 3_600_000;
    const from = Math.ceil(Date.now() / hour) * hour;
    const slots = Array.from({ length: 24 * 40 }, (_, i) => ({
      start: new Date(from + i * hour).toISOString(),
    }));
    vi.stubGlobal("fetch", (url: string) =>
      String(url).includes("/reschedule")
        ? new Promise<Response>((done) => (answer = done))
        : Promise.resolve(Response.json({ slots }))
    );
    render(
      <Ctx.Provider value={value}>
        <BookSheet ask={{ kind: "move", sessionId: "s2" }} onClose={() => {}} />
      </Ctx.Provider>
    );
    const times = await screen.findByRole("list", { name: /^Times/ });
    const time = within(times)
      .getAllByRole<HTMLButtonElement>("button")
      .find((b) => !b.disabled)!;
    fireEvent.click(time);
    fireEvent.click(screen.getByRole("button", { name: "Move session" }));
    expect(screen.queryByText(/moved once already/)).toBeNull();
    await act(async () => answer(Response.json({ error: "no" }, { status: 500 })));
    expect(time).toBeInTheDocument();
    expect(time).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Move session" })).toBeEnabled();
  });

  it("says a cancel can't be done, and never asks for the yes, while the tutor has no calendar", async () => {
    const booking = data.child!.booking!;
    const child = {
      ...data.child!,
      booking: { ...booking, tutor: booking.tutor && { ...booking.tutor, eventTypeId: null } },
    };
    const ask = vi.fn();
    render(
      <Ctx.Provider value={{ ...value, child, ask }}>
        <BookSheet ask={{ kind: "cancel", sessionId: "s1" }} onClose={() => {}} />
      </Ctx.Provider>
    );
    expect(
      await screen.findByText(/calendar isn\u2019t open yet\. Message \w+ to cancel\./)
    ).toBeVisible();
    // the message is about that session, so the tutor is told which one
    fireEvent.click(screen.getByRole("button", { name: "Write a message" }));
    expect(ask).toHaveBeenCalledWith({ kind: "miss_class", sessionId: "s1" });
    expect(screen.queryByRole("button", { name: "Yes, cancel" })).toBeNull();
  });

  it("stays as it is while a cancel is sent, and is judged again if it is refused", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let answer = (_: Response) => {};
    vi.stubGlobal("fetch", (url: string) =>
      String(url).includes("/cancel")
        ? new Promise<Response>((done) => (answer = done))
        : Promise.resolve(Response.json({}))
    );
    const onClose = vi.fn();
    render(
      <Ctx.Provider value={value}>
        <BookSheet ask={{ kind: "cancel", sessionId: "s1" }} onClose={onClose} />
      </Ctx.Provider>
    );
    fireEvent.click(await screen.findByRole("button", { name: "Yes, cancel" }));
    // it is hours away, so its one late change is used at once; not answered yet, nothing says it can't be changed
    expect(screen.queryByText(/less than 24 hours/)).toBeNull();
    expect(screen.getByRole("button", { name: "Yes, cancel" })).toBeDisabled();
    await act(async () => answer(Response.json({ error: "no" }, { status: 500 })));
    expect(await screen.findByRole("button", { name: "Yes, cancel" })).toBeEnabled();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Yes, cancel" }));
    await act(async () => answer(Response.json({ ok: true })));
    expect(screen.queryByText(/less than 24 hours/)).toBeNull();
    expect(onClose).toHaveBeenCalled();
  });
});

describe("a paid seat's link", () => {
  const seat = { name: "Theo", path: "/join/student/abc", asked: false, billingId: null };
  const refuse = (error: Error) =>
    vi.stubGlobal("navigator", {
      ...window.navigator,
      share: undefined,
      clipboard: { writeText: () => Promise.reject(error) },
    });

  it("is shown when the browser refuses to copy it", async () => {
    refuse(new DOMException("no", "NotAllowedError"));
    render(
      <Ctx.Provider value={value}>
        <SeatLink seat={seat} />
      </Ctx.Provider>
    );
    fireEvent.click(screen.getByRole("button", { name: "Send Theo their link" }));
    expect(await screen.findByDisplayValue(/\/join\/student\/abc$/)).toBeInTheDocument();
  });

  it("says what is still to come after a deposit, and never asks a connected child to connect", () => {
    const name = data.children[0].firstName;
    render(
      <Ctx.Provider value={value}>
        <SeatLink seat={{ ...seat, name, toCome: "3 payments to come.", billingId: "seat_1" }} />
      </Ctx.Provider>
    );
    expect(screen.getByText(/The deposit is paid\. 3 payments to come\./)).toBeInTheDocument();
    expect(screen.getByText(/put the seat on their account/)).toBeInTheDocument();
    expect(screen.getByText(/^To cancel the seat, email /)).toBeInTheDocument();
    expect(screen.queryByText(/connect you/)).toBeNull();
  });

  it("shows the parent who paid what was paid, with a receipt, and how to cancel", async () => {
    const draw = (billingId: string | null) =>
      render(
        <Ctx.Provider value={value}>
          <SeatLink seat={{ ...seat, billingId }} />
        </Ctx.Provider>
      );
    const { unmount } = draw("seat_1");
    expect(await screen.findByText("Paid $995")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Receipt" })).toHaveAttribute("href", "https://x.y/r");
    expect(
      screen.getByText(
        /^To cancel the seat, email [^ ]+ What you get back is on the Refunds page\.$/
      )
    ).toBeInTheDocument();
    unmount();
    // the other parent on the seat did not pay
    draw(null);
    expect(screen.queryByText(/Paid \$|To cancel/)).toBeNull();
  });
});

describe("a parent's booking whose answer was lost", () => {
  it("reads the sessions again, also when the sheet was closed meanwhile", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { schedule } = await import("@/app/dashboard/student/_portal/scheduleStore");
    let lose: () => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        url === "/api/bookings/create"
          ? new Promise((_, fail) => (lose = () => fail(new TypeError("Failed to fetch"))))
          : Promise.resolve({ ok: true, json: async () => ({ slots: [] }) })
      )
    );
    const refresh = vi.fn();
    const say = vi.fn();
    render(
      <Ctx.Provider value={{ ...value, refresh, say }}>
        <BookSheet ask={null} onClose={() => {}} />
      </Ctx.Provider>
    );
    await act(async () =>
      schedule.load(
        {
          account: {
            pack: "private-10",
            bought: 10,
            bonusMinutes: 0,
            latePass: true,
            moves: [],
            sessions: [],
          },
          tutor: { name: "Daniel Whitaker", clerkId: "t", eventTypeId: 7 },
          satDay: null,
        },
        "child-a"
      )
    );
    await act(async () => {
      const going = schedule.book({ start: Date.parse("2027-02-10T18:00:00Z") });
      lose();
      await going;
    });
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    expect(say).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/couldn't confirm.* the tutor/),
      false
    );
  });
});
