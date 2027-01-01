// @vitest-environment jsdom
// The free-call form keeps what is typed and picked over a reload, in this tab only, until it is sent; and a name
// typed on an iPhone keeps its apostrophe.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const send = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
vi.mock("@/app/(site)/lead-actions", () => ({ submitLead: send }));
vi.mock("./FoxCheer", () => ({ default: () => null, Confetti: () => null }));

import CallForm from "./CallForm";
import { callWords } from "./call-words";

const words = callWords();
const open = () => render(<CallForm w={words} today="2026-12-11" />);
const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const times = () => within(screen.getByRole("radiogroup", { name: words.pickTime }));
const picked = () =>
  times()
    .getAllByRole("radio")
    .findIndex((r) => r.ariaChecked === "true");

beforeAll(() => {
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

  it("says how long the call takes and whose clock the times are on", () => {
    open();
    const zone = new Intl.DateTimeFormat("en-US", { timeZoneName: "longGeneric" })
      .formatToParts()
      .find((p) => p.type === "timeZoneName")!.value;
    expect(screen.getByText(/^The call takes 20 minutes\. Times are in/)).toHaveTextContent(zone);
  });

  it("names the day of a time that falls on the next one where the visitor is", () => {
    vi.stubEnv("TZ", "Asia/Tokyo");
    open();
    // 9 am Central is midnight or 11 pm in Tokyo, so an afternoon there is the next morning
    expect(
      screen.getAllByRole("radio", { name: /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) / }).length
    ).toBeGreaterThan(0);
    vi.stubEnv("TZ", "America/Chicago");
    cleanup();
    open();
    expect(
      screen.queryAllByRole("radio", { name: /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d+(:\d+)? [ap]m/ })
    ).toEqual([]);
    vi.unstubAllEnvs();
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
    const press = () => act(async () => void fireEvent.submit(document.querySelector("form.cf")!));
    send.mockResolvedValueOnce({ ok: false, error: "server" });
    await press();
    expect(sessionStorage.getItem("karman-call")).toContain("maya@example.com");
    send.mockResolvedValueOnce({ ok: false, error: "many" });
    await press();
    expect(screen.getByRole("alert").textContent).toMatch(/Try again tomorrow/);
    send.mockResolvedValueOnce({ ok: true });
    await press();
    expect(send).toHaveBeenLastCalledWith("call", expect.objectContaining({ name: "Maya O'Neil" }));
    expect(sessionStorage.getItem("karman-call")).toBeNull();
  });

  it("sends once however fast it is pressed", async () => {
    open();
    fill();
    send.mockResolvedValue({ ok: true });
    await act(async () => {
      const form = document.querySelector("form.cf")!;
      for (let i = 0; i < 20; i++)
        form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(send).toHaveBeenCalledOnce();
  });
});
