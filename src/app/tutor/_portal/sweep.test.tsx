// @vitest-environment jsdom
// The tutor sweep's fixes (2026-12-09): Start on Zoom when the browser blocks a new tab, one tab per
// press; the Assign sheet keeps keyboard focus and says why a fourth skill won't go in; a sheet on a
// touch screen does not raise the keyboard; Account says when it didn't load.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const calls = vi.hoisted(() => ({
  startLink: vi.fn(),
  account: vi.fn(),
}));
vi.mock("./status-actions", () => ({ actionStartLink: calls.startLink }));
vi.mock("./actions", () => ({ actionAccount: calls.account }));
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
import { AssignSheet } from "./AssignSheet";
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

const sheet = (picked: string[] = []) => (
  <AssignSheet
    open
    student={{ first: "Maya", whose: "Maya's", next: null, submit: vi.fn() }}
    picked={picked}
    onClose={() => {}}
    onDone={() => {}}
  />
);

describe("the Assign sheet", () => {
  it("keeps keyboard focus on a skill after it is pressed", async () => {
    const { SKILLS72 } = await import("@/lib/skills/ids72");
    render(sheet([SKILLS72[0].id]));
    const first = screen.getAllByRole("button", { pressed: true })[0];
    first.focus();
    fireEvent.click(first);
    expect(document.activeElement).toBe(first);
    expect(first).toHaveAttribute("aria-pressed", "false");
  });

  it("says why a fourth skill won't go in", async () => {
    const { SKILLS72 } = await import("@/lib/skills/ids72");
    render(sheet(SKILLS72.slice(0, 4).map((s) => s.id)));
    const off = screen.getAllByRole("button", { pressed: false })[0];
    fireEvent.click(off);
    expect(screen.getByRole("alert")).toHaveTextContent("3 skills at most");
    expect(off).toHaveAttribute("aria-pressed", "false");
  });

  it("does not raise the keyboard on a touch screen: focus goes to a button, not the search", async () => {
    touch(true);
    const { SKILLS72 } = await import("@/lib/skills/ids72");
    render(sheet([SKILLS72[0].id]));
    await waitFor(() => expect(document.activeElement?.tagName).toBe("BUTTON"));
  });

  it("puts focus in the search with a mouse and keyboard", async () => {
    render(sheet());
    await waitFor(() => expect(document.activeElement?.tagName).toBe("INPUT"));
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
