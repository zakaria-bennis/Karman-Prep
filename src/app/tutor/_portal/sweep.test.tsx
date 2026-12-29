// @vitest-environment jsdom
// The tutor sweep's fixes (2026-12-09): Start on Zoom when the browser blocks a new tab, one tab per
// press; Account says when it didn't load. (The Assign screen's own tests are in Assign.test.tsx.)
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const calls = vi.hoisted(() => ({
  startLink: vi.fn(),
  account: vi.fn(),
}));
vi.mock("./status-actions", () => ({ actionStartLink: calls.startLink }));
vi.mock("./connection-actions", () => ({
  actionCheckConnections: vi.fn(async () => ({ ok: false })),
  actionAppleLink: vi.fn(),
}));
vi.mock("./actions", () => ({ actionAccount: calls.account }));
vi.mock("./calendar-actions", () => ({ actionDisconnectCalendar: vi.fn() }));
vi.mock("./booking-actions", () => ({ pickCalEventTypeAction: vi.fn() }));
vi.mock("./payment-actions", () => ({
  actionGetExpressDashboardLink: vi.fn(),
  actionStartOnboarding: vi.fn(),
}));
vi.mock("./AccountLinks", () => ({ AccountLinks: () => null }));
vi.mock("@/app/dashboard/student/_portal/useSignOut", () => ({
  useSignOut: () => ({ signOut: vi.fn(), leaving: false }),
}));
vi.mock("@/app/dashboard/student/_portal/Where", () => ({
  Where: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({
    kind: "staff",
    first: "Dana",
    name: "Dana Reyes",
    readOnly: false,
  }),
}));

import { StartZoom } from "./StartZoom";
import Account from "./Account";

const touch = (coarse: boolean) =>
  vi.stubGlobal(
    "matchMedia",
    (q: string) =>
      ({
        matches: coarse && q.includes("coarse"),
        media: q,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
      }) as unknown as MediaQueryList
  );

beforeEach(() => {
  vi.clearAllMocks();
  touch(false);
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => setTimeout(() => f(0), 0));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Start on Zoom", () => {
  it("opens the meeting in this tab when the browser blocks a new one", async () => {
    vi.stubGlobal("open", () => null);
    const assign = vi.fn();
    vi.spyOn(window, "location", "get").mockReturnValue({ assign } as unknown as Location);
    calls.startLink.mockResolvedValue({ ok: true, value: "https://zoom.us/j/1" });
    render(<StartZoom bookingId="b1" />);
    fireEvent.click(screen.getByRole("button", { name: "Start on Zoom" }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://zoom.us/j/1"));
  });

  it("takes one press at a time, so a double tap opens one tab", async () => {
    const win = { location: { href: "" }, close: vi.fn() };
    const open = vi.fn(() => win);
    vi.stubGlobal("open", open);
    let done: (v: unknown) => void = () => {};
    calls.startLink.mockReturnValue(new Promise((r) => (done = r)));
    render(<StartZoom bookingId="b1" />);
    const button = screen.getByRole("button", { name: "Start on Zoom" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(open).toHaveBeenCalledTimes(1);
    await act(async () => done({ ok: true, value: "https://zoom.us/j/1" }));
    expect(win.location.href).toBe("https://zoom.us/j/1");
  });
});

describe("Account when something fails", () => {
  it("says Account didn't load and tries again on a press", async () => {
    calls.account.mockResolvedValue({ ok: false, error: "x" });
    render(<Account dark onDark={() => {}} onGo={() => {}} />);
    const again = await screen.findAllByRole("button", { name: "Try again" });
    expect(again.length).toBeGreaterThan(0);
    fireEvent.click(again[0]);
    expect(calls.account).toHaveBeenCalledTimes(2);
  });
});
