// @vitest-environment jsdom
// Pressed through on 2026-12-23: Tab stays inside the parent's message sheet and focus goes back when it
// closes; the booking sheet has a way out for a screen reader; and a seat's link that could not be copied
// is shown, so the parent is never left with a button that did nothing.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sampleView } from "@/app/dev/parent/samples";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("../actions", () => ({ sendMessageAction: vi.fn(), markReadAction: vi.fn() }));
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
    const cancel = screen.getByRole("button", { name: "Cancel" });
    // with nothing written Send is off, so Cancel is the last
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
});

describe("the parent's booking sheet", () => {
  it("can be closed by a screen reader, and Tab never stops on that Close", () => {
    const onClose = vi.fn();
    const page = (ask: BookingAsk | null) => (
      <Ctx.Provider value={{ ...value, child: data.child && { ...data.child, booking: null } }}>
        <BookSheet ask={ask} onClose={onClose} />
      </Ctx.Provider>
    );
    render(page({ kind: "book" }));
    const close = screen.getByRole("button", { name: "Close" });
    const write = screen.getByRole("button", { name: "Write a message" });
    expect(close.tabIndex).toBe(-1);
    // the only Tab stop goes round to itself, both ways
    write.focus();
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(write);
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(write);
    fireEvent.click(close);
    expect(onClose).toHaveBeenCalledTimes(1);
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
        <BookSheet ask={{ kind: "cancel", sessionId: "s2" }} onClose={onClose} />
      </Ctx.Provider>
    );
    fireEvent.click(await screen.findByRole("button", { name: "Yes, cancel" }));
    // sent, not answered: nothing says the session can't be changed
    expect(screen.queryByText(/to change this session/)).toBeNull();
    expect(screen.getByRole("button", { name: "Yes, cancel" })).toBeDisabled();
    await act(async () => answer(Response.json({ error: "no" }, { status: 500 })));
    expect(await screen.findByRole("button", { name: "Yes, cancel" })).toBeEnabled();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Yes, cancel" }));
    await act(async () => answer(Response.json({ ok: true })));
    expect(screen.queryByText(/change this session/)).toBeNull();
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
    render(<SeatLink seat={seat} />);
    fireEvent.click(screen.getByRole("button", { name: "Send Theo their link" }));
    expect(await screen.findByDisplayValue(/\/join\/student\/abc$/)).toBeInTheDocument();
  });
});
