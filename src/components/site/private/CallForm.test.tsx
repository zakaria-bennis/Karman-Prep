// @vitest-environment jsdom
// The free-call form keeps what is typed and picked over a reload, in this tab only, until it is sent; and a name
// typed on an iPhone keeps its apostrophe.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const send = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
const taken = vi.hoisted(() => vi.fn(async (): Promise<number[]> => []));
vi.mock("@/app/(site)/call-actions", () => ({ bookFreeCall: send, takenCallTimes: taken }));
vi.mock("./FoxCheer", () => ({ default: () => null, Confetti: () => null }));

import CallForm from "./CallForm";
import { callWords } from "./call-words";

const words = callWords();
const open = () => render(<CallForm w={words} today="2026-12-11" />);
const press = () => act(async () => void fireEvent.submit(document.querySelector("form.cf")!));
const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const times = () => within(screen.getByRole("radiogroup", { name: words.pickTime }));
const picked = () =>
  times()
    .getAllByRole("radio")
    .findIndex((r) => r.ariaChecked === "true");

beforeAll(() => {
  // a visitor in Texas, wherever the test runs
  const real = Intl.DateTimeFormat.prototype.resolvedOptions;
  vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockImplementation(function (
    this: Intl.DateTimeFormat
  ) {
    return { ...real.call(this), timeZone: "America/Chicago" };
  });
  Element.prototype.scrollTo = () => {};
  Element.prototype.scrollBy = () => {};
});
beforeEach(() => {
  sessionStorage.clear();
  send.mockReset();
});
afterEach(cleanup);

function fill() {
  type(words.first, "Maya");
  type(words.last, "O\u2019Neil");
  type(words.email, "maya@example.com");
  type(words.phone, "5125550100");
  fireEvent.click(times().getAllByRole("radio")[2]);
}

describe("the free-call form", () => {
  it("turns an iPhone's apostrophe into the plain one", () => {
    open();
    type(words.last, "O\u2019Neil");
    expect(field(words.last).value).toBe("O'Neil");
  });

  it("puts everything back after a reload", () => {
    open();
    fill();
    cleanup();
    open();
    expect(field(words.first).value).toBe("Maya");
    expect(field(words.last).value).toBe("O'Neil");
    expect(field(words.email).value).toBe("maya@example.com");
    expect(field(words.phone).value).toBe("(512) 555-0100");
    expect(picked()).toBe(2);
    expect(localStorage).toHaveLength(0);
  });

  it("keeps it when the send fails, and forgets it once it is sent", async () => {
    open();
    fill();
    send.mockResolvedValueOnce({ ok: false, error: "server" });
    await press();
    expect(sessionStorage.getItem("karman-call")).toContain("maya@example.com");
    send.mockResolvedValueOnce({ ok: true, key: "KEY" });
    await press();
    expect(send).toHaveBeenLastCalledWith(expect.objectContaining({ name: "Maya O'Neil" }));
    expect(sessionStorage.getItem("karman-call")).toBeNull();
    // the time with its zone, and the way to move or cancel
    expect(screen.getByText(/^We'll call you at 10:30 am Central Time on Saturday/)).toBeTruthy();
    expect(screen.getByText(words.change).getAttribute("href")).toBe("/call?c=KEY");
  });

  it("does not offer a taken time, and takes one off that somebody else got first", async () => {
    const at = (time: string) => Date.parse(`2026-12-12T${time}:00-06:00`);
    taken.mockResolvedValueOnce([at("10:00")]);
    await act(async () => void open());
    // 10:15 would run into the call at 10:00
    expect(times().getAllByRole("radio")[0].textContent).toBe("10:30 am");
    fill();
    taken.mockResolvedValueOnce([at("10:00"), at("11:00")]);
    send.mockResolvedValueOnce({ ok: false, error: "taken" });
    await press();
    expect(screen.getByRole("alert").textContent).toBe(words.errors.taken);
    expect(times().queryByText("11 am")).toBeNull();
    expect(field(words.email).value).toBe("maya@example.com");
  });
});
