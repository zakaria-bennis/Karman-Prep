// @vitest-environment jsdom

// Back and forward in the student portal (founder, 2026-12-20): each tab the student moves to is a step
// in the browser's history, so Back returns to the tab before instead of leaving for the website, and
// an address naming a tab the student does not have opens their home tab.
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
/* nothing slides here: a page is there as soon as it is asked for */
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));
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
/* the student's levels as the page's data has them now, when a test changes them */
const now = vi.hoisted(() => ({ set: null as unknown as (skills: object) => void }));
vi.mock("./portalData", async (load) => {
  const real = await load<typeof import("./portalData")>();
  const { useState } = await import("react");
  return {
    ...real,
    useSkills: () => {
      const usual = real.useSkills();
      const [changed, set] = useState<object | null>(null);
      now.set = set;
      return changed ?? usual;
    },
  };
});
vi.mock("./LibraryHero", () => ({
  default: ({ onPick }: { onPick: (section: string, folders: boolean) => void }) => {
    count.hero++;
    return (
      <section aria-label="hero">
        <button onClick={() => onPick("Math", true)}>Skills</button>
        <button onClick={() => onPick("Math", false)}>Full library</button>
      </section>
    );
  },
}));
vi.mock("./LibrarySkills", () => ({
  useCameBack: () => {},
  LibrarySkills: ({ section, onSkill }: { section: string; onSkill: (s: object) => void }) => (
    <section aria-label="skills">
      <button onClick={() => onSkill({ name: "Percentages", level: 0, domain: section })}>
        Percentages
      </button>
    </section>
  ),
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
    Progress: ({ stat, onStat }: { stat: string | null; onStat: (s: string) => void }) => (
      <section aria-label={stat ? `number ${stat}` : "progress"}>
        <button onClick={() => onStat("time")}>Open time</button>
      </section>
    ),
    Rewards: none,
    SkillPage: ({ skill, drawn }: { skill: { name: string; level: number }; drawn?: boolean }) => {
      if (code.coming) use(code.coming);
      return (
        <section aria-label="skill" data-drawn={drawn} data-level={skill.level}>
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
import { closeStudy, openStudy } from "./study";
import { cameBack, openedAt } from "./folders/left-open";
import { SKILLS } from "./skills72";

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

/* the real one takes a moment to hear of a step */
const router = { hears: true };
const push = window.history.pushState.bind(window.history);
beforeAll(() => {
  window.history.pushState = (...a: Parameters<History["pushState"]>) => {
    push(...a);
    if (router.hears) window.dispatchEvent(new Event("kp-push"));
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
    const top = vi.spyOn(window, "scrollTo").mockClear();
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
    // each opened at its top, though the page before had been scrolled; on Back the browser finds the old place
    expect(top).toHaveBeenCalledTimes(2);

    await back();
    expect(top).toHaveBeenCalledTimes(2);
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

  describe("a number's own page in Progress", () => {
    const region = (name: string) => screen.queryByRole("region", { name });
    const popped = () => new Promise((r) => window.addEventListener("popstate", r, { once: true }));
    const openTime = async () => {
      window.history.replaceState(null, "", "/dashboard/student?demo=0");
      render(<Portal data={null} />);
      await act(async () => void fireEvent.click(tab("Progress")));
      const steps = window.history.length;
      await act(async () => void fireEvent.click(tab("Open time")));
      expect(region("number time")).not.toBeNull();
      expect(window.history.length).toBe(steps + 1);
      return steps + 1;
    };

    it("Back closes it and stays in Progress, and forward opens it again", async () => {
      await openTime();
      await back();
      expect(region("progress")).not.toBeNull();
      expect(current()).toBe("Progress");
      await act(async () => {
        const moved = popped();
        window.history.forward();
        await moved;
      });
      expect(region("number time")).not.toBeNull();
    });

    it.each([
      ["the way back on the page", () => fireEvent.click(tab("Back to Progress"))],
      ["Escape", () => fireEvent.keyDown(window, { key: "Escape" })],
    ])("%s takes the same step back, so the next Back leaves Progress", async (_, close) => {
      const most = await openTime();
      await act(async () => {
        const moved = popped();
        close();
        await moved;
      });
      expect(region("progress")).not.toBeNull();
      expect(window.history.length).toBe(most);
      await back();
      expect(current()).not.toBe("Progress");
    });

    it("another tab, then Back, comes back to the number that was open", async () => {
      await openTime();
      await act(async () => void fireEvent.click(tab("Library")));
      expect(current()).toBe("Library");
      await back();
      expect(current()).toBe("Progress");
      expect(region("number time")).not.toBeNull();
      await back();
      expect(region("progress")).not.toBeNull();
    });
  });

  describe("in the Library", () => {
    const region = (name: string) => screen.queryByRole("region", { name });
    const at = () => window.location.search.replace("?demo=0", "");
    const open = async (address: string) => {
      window.history.replaceState(null, "", `/dashboard/student?demo=0${address}`);
      let ui!: ReturnType<typeof render>;
      await act(async () => void (ui = render(<Portal data={null} />)));
      return ui;
    };
    const click = async (name: string | RegExp) => {
      await act(async () => void fireEvent.click(screen.getByRole("button", { name })));
    };

    it("Skills is a page of its own: Back returns to the opening, and a skill to its folders", async () => {
      await open("&page=library");
      await click("Skills");
      expect(region("hero")).toBeNull();
      expect(region("skills")).not.toBeNull();
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Math skills");
      expect(at()).toBe("&page=library&subject=math&view=skills");
      const steps = window.history.length;
      await click("Percentages");
      expect(shown()).toBe("Percentages");
      expect(window.history.length).toBe(steps + 1);
      await back();
      expect(shown()).toBeUndefined();
      expect(region("skills")).not.toBeNull();
      await back();
      expect(region("hero")).not.toBeNull();
      expect(at()).toBe("&page=library");
    });

    it("the page's own way back takes the same steps as the browser's, and adds none", async () => {
      await open("&page=library");
      await click("Skills");
      await click("Percentages");
      const most = window.history.length;
      for (const [name, where] of [
        ["Back to Skills", "skills"],
        ["Back to Library", "hero"],
      ]) {
        const moved = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
        await click(name);
        await act(async () => void (await moved));
        expect(region(where)).not.toBeNull();
      }
      expect(at()).toBe("&page=library");
      expect(window.history.length).toBe(most);
    });

    it("an address opens its page at once, and its way back is there", async () => {
      const first = await open("&page=library&subject=math&view=skills");
      expect(region("skills")).not.toBeNull();
      await click("Back to Library");
      expect(region("hero")).not.toBeNull();
      expect(at()).toBe("&page=library");
      first.unmount();
      await open("&page=library&subject=math&domain=algebra");
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Algebra");
      await click("Back to Math");
      expect(region("Domains")).not.toBeNull();
      expect(at()).toBe("&page=library&subject=math");
    });

    it("Back closes the flashcards first, and forward opens them again", async () => {
      await open("&page=library");
      await click("Full library");
      const math = at();
      await act(async () => openStudy("flashcards", "Math"));
      const title = () => screen.getByRole("heading", { level: 1 });
      expect(title()).toHaveTextContent("Flashcards");
      await back();
      expect(title()).toHaveTextContent("Math");
      expect(at()).toBe(math);
      await act(async () => {
        window.history.forward();
        await new Promise((r) => window.addEventListener("popstate", r, { once: true }));
      });
      expect(title()).toHaveTextContent("Flashcards");
      // the page's own way back is the same step
      const moved = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
      await act(async () => closeStudy());
      await act(async () => void (await moved));
      expect(title()).toHaveTextContent("Math");
      // and another tab leaves them behind
      await act(async () => openStudy("flashcards", "Math"));
      await click("Progress");
      expect(title()).toHaveTextContent("Progress");
      expect(current()).toBe("Progress");
    });

    it("a tab forgets the skill left open, so the way back never lands on it", async () => {
      await open("&page=library&subject=math&domain=algebra");
      const algebra = SKILLS.Math.find((d) => d.name === "Algebra")!;
      openedAt("Math", algebra, algebra.skills[0].name);
      expect(cameBack()).toBe(algebra.skills[0].name);
      await click("Progress");
      expect(cameBack()).toBeNull();
    });

    it("a skill's page shows the level a set has just raised it to", async () => {
      await open("&page=library&subject=math&view=skills&skill=m-circles");
      const page = () => screen.getByRole("region", { name: "skill" });
      const before = Number(page().dataset.level);
      const after = (before + 1) % 5;
      await act(async () =>
        now.set({
          ...SKILLS,
          Math: SKILLS.Math.map((d) => ({
            ...d,
            skills: d.skills.map((s) =>
              s.name === page().textContent ? { ...s, level: after } : s
            ),
          })),
        })
      );
      expect(page().dataset.level).toBe(String(after));
    });

    it("Library in the menu goes back to the opening", async () => {
      await open("&page=library&subject=math");
      expect(region("hero")).toBeNull();
      await click("Library");
      expect(region("hero")).not.toBeNull();
    });
  });

  it("follows a Back that came before the router had heard of the tab", async () => {
    window.history.replaceState(null, "", "/dashboard/student?demo=0");
    const page = render(<Portal data={null} />);
    const home = current()!;
    router.hears = false;
    await act(async () => fireEvent.click(tab("Progress")));
    await waitFor(() => expect(window.location.search).toContain("page=progress"));
    await back();
    router.hears = true;
    await waitFor(() => expect(current()).toBe(home));
    page.unmount();
  });
});
