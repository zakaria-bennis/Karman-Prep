// @vitest-environment jsdom

// How often the page under the student portal's menu is drawn again by things that only touch the menu
// (launch checklist, "Unnecessary React re-renders removed on the heavy screens", 2026-12-10). Moving the
// pointer down the desktop rail, letting it open and close, and opening the account menu change nothing on
// the page, so the page's pieces must not be drawn again for them. Counted with stand-in wrappers around
// the Library's first screen (its hero, the day's challenge and the streak saver), on the design page's
// stand-in student.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Profiler, type ComponentType } from "react";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const count = vi.hoisted(() => ({ hero: 0, challenge: 0, saver: 0, commits: 0 }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("demo=0"),
  usePathname: () => "/dashboard/student",
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, prefetch: () => {} }),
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
vi.mock("./LibraryHero", () => ({
  default: () => {
    count.hero++;
    return <section aria-label="hero" />;
  },
}));
vi.mock("./HomeworkChallenge", async (load) => ({
  ...(await load<object>()),
  LibraryChallenge: () => {
    count.challenge++;
    return null;
  },
}));
vi.mock("./StreakSaverAsk", () => ({
  StreakSaverAsk: () => {
    count.saver++;
    return null;
  },
}));
vi.mock("./lazyTabs", () => {
  const none: ComponentType = () => null;
  return {
    Chat: none,
    Schedule: none,
    MistakeLog: none,
    Settings: none,
    Progress: none,
    Rewards: none,
    preloadTabs: () => {},
  };
});

import Portal from "./Shell";

const RAIL = "(min-width: 960px) and (hover: hover)";
const realMatchMedia = window.matchMedia;

beforeAll(() => {
  // a desktop with a mouse: the rail, not the phone's bar
  window.matchMedia = ((query: string) => ({
    matches: query === RAIL,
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
});

afterAll(() => {
  window.matchMedia = realMatchMedia;
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  count.hero = count.challenge = count.saver = count.commits = 0;
});

function draw() {
  render(
    <Profiler id="portal" onRender={() => count.commits++}>
      <Portal data={null} />
    </Profiler>
  );
}

/** Page draws since the last reset: the most any one of the three pieces was drawn. */
const pageDraws = () => Math.max(count.hero, count.challenge, count.saver);
const reset = () => (count.hero = count.challenge = count.saver = count.commits = 0);

describe("the student portal's menu leaves the page alone", () => {
  it("the pointer moving down the rail draws the page no more", () => {
    draw();
    expect(screen.getByRole("navigation", { name: "Portal" })).toBeTruthy();
    reset();
    const items = screen.getByRole("navigation", { name: "Portal" }).querySelectorAll("li button");
    expect(items.length).toBeGreaterThanOrEqual(4);
    for (const b of items) act(() => void fireEvent.pointerEnter(b));
    for (const b of [...items].reverse()) act(() => void fireEvent.pointerEnter(b));
    console.info(
      `rail sweep (${items.length * 2} rows): page drawn ${pageDraws()} times, ${count.commits} commits`
    );
    expect(pageDraws()).toBe(0);
  });

  it("the rail opening and closing draws the page no more", () => {
    draw();
    reset();
    const nav = screen.getByRole("navigation", { name: "Portal" });
    for (let i = 0; i < 3; i++) {
      act(() => void fireEvent.pointerEnter(nav));
      act(() => void vi.advanceTimersByTime(200));
      act(() => void fireEvent.pointerLeave(nav));
      act(() => void vi.advanceTimersByTime(200));
    }
    console.info(
      `rail open and close x3: page drawn ${pageDraws()} times, ${count.commits} commits`
    );
    expect(pageDraws()).toBe(0);
  });

  it("opening and closing the account menu draws the page no more", () => {
    draw();
    reset();
    const who = screen.getByRole("button", { name: /account$/ });
    for (let i = 0; i < 3; i++) {
      act(() => void fireEvent.click(who));
      act(() => void fireEvent.click(who));
    }
    console.info(`account menu x3: page drawn ${pageDraws()} times, ${count.commits} commits`);
    expect(pageDraws()).toBe(0);
  });

  it("a press on another tab still changes the page", () => {
    draw();
    expect(screen.getByRole("region", { name: "hero" })).toBeTruthy();
    act(() => void fireEvent.click(screen.getByRole("button", { name: "Progress" })));
    expect(screen.queryByRole("region", { name: "hero" })).toBeNull();
    act(() => void fireEvent.click(screen.getByRole("button", { name: "Library" })));
    expect(screen.getByRole("region", { name: "hero" })).toBeTruthy();
  });
});

// An admin viewing as a student sees the student's light or dark, but keeps their own in this browser:
// the portal's useMode stores nothing then (portal-mode.ts, keepMode).
describe("the portal's light or dark, kept in this browser", () => {
  beforeEach(() => localStorage.clear());
  it("is kept for the student's own portal", () => {
    render(<Portal data={null} />);
    expect(localStorage.getItem("karman-portal-mode")).toBe("dark");
    // dark is only how it opened: nobody chose it, so the website stays as it was
    expect(localStorage.getItem("karman-site-theme")).toBeNull();
  });
  it("is not kept while an admin views as the student: the admin's own stays", () => {
    localStorage.setItem("karman-portal-mode", "light");
    localStorage.setItem("karman-site-theme", "light");
    render(<Portal data={null} viewingAs />);
    expect(document.documentElement.getAttribute("data-kp-mode")).toBe("dark");
    expect(localStorage.getItem("karman-portal-mode")).toBe("light");
    expect(localStorage.getItem("karman-site-theme")).toBe("light");
  });
});
