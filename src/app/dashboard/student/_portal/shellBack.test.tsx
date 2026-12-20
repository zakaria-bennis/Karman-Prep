// @vitest-environment jsdom

// Back and forward in the student portal (founder, 2026-12-20): each tab the student moves to is a step
// in the browser's history, so Back returns to the tab before instead of leaving for the website, and
// an address naming a tab the student does not have opens their home tab.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useSyncExternalStore, type ComponentType } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const count = vi.hoisted(() => ({ hero: 0, challenge: 0, saver: 0 }));

/* as Next does: the search params follow pushState and Back */
vi.mock("next/navigation", () => {
  const listen = (f: () => void) => {
    window.addEventListener("popstate", f);
    window.addEventListener("kp-push", f);
    return () => {
      window.removeEventListener("popstate", f);
      window.removeEventListener("kp-push", f);
    };
  };
  return {
    useSearchParams: () =>
      new URLSearchParams(useSyncExternalStore(listen, () => window.location.search)),
    usePathname: () => "/dashboard/student",
    useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, prefetch: () => {} }),
  };
});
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

const push = window.history.pushState.bind(window.history);
beforeAll(() => {
  window.history.pushState = (...a: Parameters<History["pushState"]>) => {
    push(...a);
    window.dispatchEvent(new Event("kp-push"));
  };
});

const tab = (name: string) => screen.getByRole("button", { name });
const current = () =>
  screen
    .getByRole("navigation", { name: "Portal" })
    .querySelector('[aria-current="page"]')
    ?.getAttribute("aria-label");
const back = async () => {
  await act(async () => {
    window.history.back();
    await new Promise((r) => window.addEventListener("popstate", r, { once: true }));
  });
};

describe("Back in the student portal", () => {
  it("returns to the tab before, and leaves the portal only from the first", async () => {
    window.history.replaceState(null, "", "/dashboard/student?demo=0");
    const start = window.history.length;
    render(<Portal data={null} />);
    const home = current();
    expect(home).toBeTruthy();
    // opening adds no step of its own
    expect(window.history.length).toBe(start);

    const others = [
      ...screen.getByRole("navigation", { name: "Portal" }).querySelectorAll("li button"),
    ]
      .map((b) => b.getAttribute("aria-label"))
      .filter((n): n is string => !!n && n !== home && n !== "More");
    const [a, b] = others;
    await act(async () => void fireEvent.click(tab(a)));
    expect(current()).toBe(a);
    expect(new URL(window.location.href).searchParams.get("demo")).toBe("0");
    await act(async () => void fireEvent.click(tab(b)));
    expect(current()).toBe(b);
    expect(window.history.length).toBe(start + 2);

    await back();
    expect(current()).toBe(a);
    await back();
    expect(current()).toBe(home);
    expect(window.location.search).toBe("?demo=0");
    // and forward again, without adding steps
    await act(async () => {
      window.history.forward();
      await new Promise((r) => window.addEventListener("popstate", r, { once: true }));
    });
    expect(current()).toBe(a);
    expect(window.history.length).toBe(start + 2);
  });

  it("an address naming a tab the student does not have opens their home tab", () => {
    window.history.replaceState(null, "", "/dashboard/student?demo=0");
    const { unmount } = render(<Portal data={null} />);
    const home = current();
    unmount();
    window.history.replaceState(null, "", "/dashboard/student?demo=0&page=%3Cscript%3E");
    render(<Portal data={null} />);
    expect(current()).toBe(home);
  });
});
