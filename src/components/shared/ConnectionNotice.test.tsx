// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  BACK_SHOWN_MS,
  OFFLINE_GRACE_MS,
  OFFLINE_SHOWN_MS,
  PROBE_TIMEOUT_MS,
  resetConnection,
} from "@/lib/connection/online";
import { ConnectionNotice } from "./ConnectionNotice";

const connection = (onLine: boolean) => {
  Object.defineProperty(window.navigator, "onLine", { configurable: true, value: onLine });
  window.dispatchEvent(new Event(onLine ? "online" : "offline"));
};
const pill = () => screen.getByRole("status", { hidden: true });

/** The small request that asks whether Karman answers: by default the network is really gone. */
const probe = vi.fn(async (..._a: unknown[]): Promise<Response> => {
  throw new TypeError("Load failed");
});
/** Karman answers: the network is there, whatever the browser's flag says. */
const answers = () => probe.mockImplementation(async () => new Response(null, { status: 200 }));

beforeEach(() => {
  vi.useFakeTimers();
  probe.mockReset().mockImplementation(async () => {
    throw new TypeError("Load failed");
  });
  vi.stubGlobal("fetch", probe);
});
afterEach(() => {
  cleanup();
  connection(true);
  resetConnection();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("says nothing while the connection is fine", async () => {
  render(<ConnectionNotice />);
  await act(() => vi.advanceTimersByTimeAsync(BACK_SHOWN_MS + 100));
  expect(pill().dataset.notice).toBe("none");
  expect(pill().textContent).toBe("");
});

it("never shows for a blip", async () => {
  render(<ConnectionNotice />);
  await act(async () => connection(false));
  await act(() => vi.advanceTimersByTimeAsync(OFFLINE_GRACE_MS - 100));
  await act(async () => connection(true));
  await act(() => vi.advanceTimersByTimeAsync(OFFLINE_GRACE_MS));
  expect(pill().dataset.notice).toBe("none");
});

it("says offline, then back online, then leaves", async () => {
  render(<ConnectionNotice />);
  await act(async () => connection(false));
  await act(() => vi.advanceTimersByTimeAsync(OFFLINE_GRACE_MS));
  expect(pill().dataset.notice).toBe("offline");
  expect(pill().textContent).toBe("You're offline");

  await act(async () => connection(true));
  expect(pill().dataset.notice).toBe("back");
  expect(pill().textContent).toBe("Back online");

  await act(() => vi.advanceTimersByTimeAsync(BACK_SHOWN_MS));
  expect(pill().dataset.notice).toBe("none");
  expect(pill().getAttribute("aria-hidden")).toBe("true");
});

it("leaves after a few seconds offline, and still says back online on return", async () => {
  render(<ConnectionNotice />);
  await act(async () => connection(false));
  await act(() => vi.advanceTimersByTimeAsync(OFFLINE_GRACE_MS + OFFLINE_SHOWN_MS));
  expect(pill().dataset.notice).toBe("none");

  await act(async () => connection(true));
  expect(pill().dataset.notice).toBe("back");
  expect(pill().textContent).toBe("Back online");
});

it("the flag alone is not enough: Karman answers, so nothing is said", async () => {
  answers();
  render(<ConnectionNotice />);
  await act(async () => connection(false));
  await act(() => vi.advanceTimersByTimeAsync(OFFLINE_GRACE_MS + OFFLINE_SHOWN_MS));
  expect(pill().dataset.notice).toBe("none");
  expect(probe).toHaveBeenCalledOnce();
});

it("an online visitor sends no extra request", async () => {
  render(<ConnectionNotice />);
  await act(() => vi.advanceTimersByTimeAsync(PROBE_TIMEOUT_MS * 3));
  await act(async () => window.dispatchEvent(new Event("online")));
  expect(probe).not.toHaveBeenCalled();
});

it("one probe per offline event, never a loop", async () => {
  // the first probe hangs: a second offline event meanwhile starts none
  probe.mockImplementation(
    (_url: unknown, init?: unknown) =>
      new Promise<Response>((_ok, fail) =>
        (init as RequestInit | undefined)?.signal?.addEventListener("abort", () =>
          fail(new DOMException("aborted", "AbortError"))
        )
      )
  );
  render(<ConnectionNotice />);
  await act(async () => connection(false));
  await act(async () => window.dispatchEvent(new Event("offline")));
  expect(probe).toHaveBeenCalledOnce();
  // unanswered in time: offline, said once
  await act(() => vi.advanceTimersByTimeAsync(PROBE_TIMEOUT_MS + OFFLINE_GRACE_MS));
  expect(pill().dataset.notice).toBe("offline");
  // more offline events once it is known start nothing, however long it lasts
  await act(async () => window.dispatchEvent(new Event("offline")));
  await act(() => vi.advanceTimersByTimeAsync(PROBE_TIMEOUT_MS * 5));
  expect(probe).toHaveBeenCalledOnce();
});

it("a page brought back from the back-forward cache looks again", async () => {
  answers();
  render(<ConnectionNotice />);
  Object.defineProperty(window.navigator, "onLine", { configurable: true, value: false });
  const back = new Event("pageshow") as PageTransitionEvent;
  Object.defineProperty(back, "persisted", { value: true });
  await act(async () => window.dispatchEvent(back));
  expect(probe).toHaveBeenCalledOnce();
});

it("starts under the top bar on a phone, upright or on its side, clear of the logo and the quiz's bar", () => {
  const { container } = render(<ConnectionNotice />);
  const phone =
    /@media \(max-width:699px\),\(max-height:500px\)\{\.kp-conn\{top:calc\([^)]*\) \+ (\d+)px\)/.exec(
      container.querySelector("style")!.textContent!
    );
  // the quiz's bar is 56px tall there, and grows by the notch as the note does
  expect(Number(phone?.[1])).toBeGreaterThan(56);
});

it("sits above the bottom menu on a phone in the portals that ask for it, and only there", () => {
  const { container } = render(<ConnectionNotice />);
  const css = container.querySelector("style")!.textContent!;
  expect(css).toMatch(
    /@media \(max-width:699px\),\(max-height:500px\)\{body:has\(\[data-notice-low\]\) \.kp-conn\{top:auto;bottom:/
  );
});
