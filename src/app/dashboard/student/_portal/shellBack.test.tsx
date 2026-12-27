// @vitest-environment jsdom

// Back and forward in the student portal (founder, 2026-12-20): each tab the student moves to is a step
// in the browser's history, so Back returns to the tab before instead of leaving for the website, and
// an address naming a tab the student does not have opens their home tab.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { use, useSyncExternalStore, type ComponentType } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const count = vi.hoisted(() => ({ hero: 0, challenge: 0, saver: 0 }));
/* a skill page's code while it is still on its way */
const code = vi.hoisted(() => ({ coming: null as Promise<void> | null }));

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
      new URLSearchParams(
        useSyncExternalStore(
          listen,
          () => window.location.search,
          () => window.location.search
        )
      ),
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
    SkillPage: ({ skill, drawn }: { skill: { name: string }; drawn?: boolean }) => {
      if (code.coming) use(code.coming);
      return (
        <section aria-label="skill" data-drawn={drawn}>
          {skill.name}
        </section>
      );
    },
    TrialOffer: none,
    Welcome: none,
    Entry: none,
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

  const SKILL = "/dashboard/student?demo=0&page=library&skill=rw-main-idea";
  const shown = () => screen.queryByRole("region", { name: "skill" })?.textContent;

  // every plan has its own menu and its own home; ?plan= is the design page's switch between them
  it.each(["practice", "cohort", "private"])(
    "a skill's address is that skill's page in the very first drawing, on the server too (%s)",
    (plan) => {
      window.history.replaceState(null, "", `${SKILL}&plan=${plan}`);
      count.hero = 0;
      expect(renderToString(<Portal data={null} />)).toMatch(
        /aria-label="skill"[^>]*>Central ideas/
      );
      render(<Portal data={null} />);
      expect(shown()).toBe("Central ideas");
      expect(current()).toBe("Library");
      expect(count.hero).toBe(0);
    }
  );

  it("the skill the server drew stays on the screen while its code is still coming", async () => {
    window.history.replaceState(null, "", SKILL);
    const box = document.body.appendChild(document.createElement("div"));
    box.innerHTML = renderToString(<Portal data={null} />);
    const drawn = box.querySelector('[aria-label="skill"]');
    let come = () => {};
    code.coming = new Promise((r) => (come = r));
    let root!: ReturnType<typeof hydrateRoot>;
    await act(async () => void (root = hydrateRoot(box, <Portal data={null} />)));
    expect(box.querySelector('[aria-label="skill"]')).toBe(drawn);
    await act(async () => {
      code.coming = null;
      come();
    });
    // the same page, now alive: never drawn anew, so nothing blinks
    expect(box.querySelector('[aria-label="skill"]')).toBe(drawn);
    expect(drawn?.isConnected).toBe(true);
    await act(async () => root.unmount());
    box.remove();
  });

  it("the skill's address alone is enough, and one that names no skill opens the page asked for", () => {
    window.history.replaceState(null, "", "/dashboard/student?demo=0&skill=rw-main-idea");
    const { unmount } = render(<Portal data={null} />);
    expect(shown()).toBe("Central ideas");
    unmount();
    window.history.replaceState(null, "", "/dashboard/student?demo=0&page=progress&skill=nothing");
    render(<Portal data={null} />);
    expect(shown()).toBeUndefined();
    expect(current()).toBe("Progress");
  });

  it("a link from another tab, and Back to it, open the skill and never the front page", async () => {
    window.history.replaceState(null, "", "/dashboard/student?demo=0&page=progress");
    render(<Portal data={null} />);
    count.hero = 0;
    await act(async () => window.history.pushState(null, "", SKILL));
    expect(shown()).toBe("Central ideas");
    await act(async () => void fireEvent.click(tab("Progress")));
    expect(shown()).toBeUndefined();
    expect(new URL(window.location.href).searchParams.get("skill")).toBeNull();
    await back();
    expect(shown()).toBe("Central ideas");
    expect(count.hero).toBe(0);
  });
});
