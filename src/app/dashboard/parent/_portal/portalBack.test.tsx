// @vitest-environment jsdom

// Back and forward in the parent portal (founder, 2026-12-20): each page the parent moves to is a step in
// the browser's history, so Back returns to the page before instead of leaving for the website.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
  usePathname: () => "/dashboard/parent",
  useRouter: () => ({ push, replace: () => {}, refresh: () => {}, prefetch: () => {} }),
}));
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: false, userId: null }),
  useUser: () => ({ isLoaded: true, isSignedIn: false, user: null }),
  useClerk: () => ({ signOut: async () => {} }),
}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("next/font/local", () => ({
  default: () => ({ className: "", variable: "", style: { fontFamily: "" } }),
}));
vi.mock(
  "next/font/google",
  () => new Proxy({}, { get: () => () => ({ className: "", variable: "" }) })
);
vi.mock("@/components/portal/PortalFootage", () => ({ default: () => null }));

import Portal from "./Portal";
import { sampleView } from "@/app/dev/parent/samples";

const RAIL = "(min-width: 960px) and (hover: hover)";
const PHONE = "(max-width: 699px)";
let screenIs = RAIL;
const realMatchMedia = window.matchMedia;
beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: query === screenIs,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  window.scrollTo = () => {};
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  globalThis.IntersectionObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
});
afterAll(() => {
  window.matchMedia = realMatchMedia;
});

const current = () => document.querySelector('[aria-current="page"]')?.getAttribute("aria-label");
const step = async (move: () => void) => {
  await act(async () => {
    move();
    await new Promise((r) => window.addEventListener("popstate", r, { once: true }));
  });
};

describe("Back in the parent portal", () => {
  it("returns to the page before, and forward again", async () => {
    window.history.replaceState(null, "", "/dashboard/parent");
    const start = window.history.length;
    render(<Portal data={sampleView("usual", undefined)} asked={null} />);
    const home = current();
    expect(home).toBeTruthy();
    expect(window.history.length).toBe(start);

    const names = [...document.querySelectorAll("li[data-item] button[aria-label]")]
      .map((b) => b.getAttribute("aria-label"))
      .filter((n): n is string => !!n && n !== home);
    // this sample's menu has Home and Progress
    const a = names[0];
    await act(async () => void fireEvent.click(screen.getAllByRole("button", { name: a })[0]));
    expect(current()).toBe(a);
    expect(new URL(window.location.href).searchParams.get("page")).toBe("progress");
    expect(window.history.length).toBe(start + 1);

    await step(() => window.history.back());
    expect(current()).toBe(home);
    expect(window.location.search).toBe("");
    await step(() => window.history.forward());
    expect(current()).toBe(a);
    // pressing Home again is a new step, as in any site
    await act(async () => void fireEvent.click(screen.getAllByRole("button", { name: home! })[0]));
    expect(current()).toBe(home);
    expect(window.history.length).toBe(start + 2);
    await step(() => window.history.back());
    expect(current()).toBe(a);
  });

  it("leaves a day's step to the server's own navigation, so the day arrives", async () => {
    window.history.replaceState(null, "", "/dashboard/parent?page=progress");
    const start = window.history.length;
    render(<Portal data={sampleView("usual", undefined)} asked="progress" />);
    await act(
      async () => void fireEvent.click(screen.getAllByRole("button", { name: /Open this day/ })[0])
    );
    expect(push).toHaveBeenCalledWith(expect.stringMatching(/\?page=day&day=\d{4}-\d\d-\d\d$/), {
      scroll: false,
    });
    expect(window.history.length).toBe(start);
    expect(window.location.search).toBe("?page=progress");
  });

  it.each([
    ["a desktop", RAIL],
    ["a phone", PHONE],
  ])("closes what lies over the page, and the page under it stays, on %s", async (_, its) => {
    screenIs = its;
    window.history.replaceState(null, "", "/dashboard/parent?page=progress");
    window.history.pushState(null, "", "/dashboard/parent?page=schedule");
    render(<Portal data={sampleView("private", undefined)} asked="schedule" />);
    await act(async () => void fireEvent.click(screen.getAllByRole("button", { name: "Move" })[0]));
    expect(screen.getByRole("dialog")).toBeTruthy();
    // a phone's sheet keeps its own step to itself: nothing else on the page hears of it
    await act(async () => window.history.back());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(current()).toBe("Schedule");
    expect(window.location.search).toBe("?page=schedule");
    await step(() => window.history.back());
    expect(window.location.search).toBe("?page=progress");
    cleanup();
    screenIs = RAIL;
  });
});
