// @vitest-environment jsdom
// A press in the menu opens its page at once, and the portal's data is read afresh behind it, however long the server
// takes. Never through the router: its own reads, mixed with quick moves, made it load the whole page again at an
// earlier address. The router's state is held as Next holds it (useActionQueue).
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Suspense, createContext, startTransition, useContext, useMemo } from "react";
import {
  dispatchAppRouterAction,
  useActionQueue,
} from "next/dist/client/components/use-action-queue";
import { beforeEach, expect, it, vi } from "vitest";

/** The reads under way: each answers when it is told to. */
const server = vi.hoisted(() => ({ waiting: [] as (() => void)[], asked: 0 }));
const Address = createContext("");
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => {
  const router = {
    refresh: () => startTransition(() => dispatchAppRouterAction({ type: "refresh" } as never)),
  };
  return {
    useRouter: () => router,
    useSearchParams: () => {
      const url = useContext(Address);
      return useMemo(() => new URL(url, "http://localhost").searchParams, [url]);
    },
    usePathname: () => "/tutor",
  };
});
vi.mock("@/components/portal/PortalPlace", () => ({ default: () => null }));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
vi.mock("./parent-actions", () => ({ actionChatNews: async () => null }));
vi.mock("./Today", () => ({ default: () => <h1>Today</h1> }));
vi.mock("./Students", () => ({ default: () => <h1>Students</h1> }));
vi.mock("./Schedule", () => ({ default: () => <h1>Schedule</h1> }));
vi.mock("./StudentPage", () => ({ default: () => null }));
vi.mock("./SessionMode", () => ({ default: () => null }));
vi.mock("./ClassPage", () => ({ default: () => null }));
vi.mock("./Homework", async () => {
  const { useAssignOpen } = await import("./useAssignOpen");
  return {
    default: function Homework() {
      const { asked, open } = useAssignOpen("homework", {});
      return <h1 onClick={() => open({})}>{asked ? "Write your own" : "Homework"}</h1>;
    },
  };
});
vi.mock("./OwnStatuses", () => ({ default: () => null }));
vi.mock("./Pay", () => ({ default: () => null }));
vi.mock("./Code", () => ({ default: () => null }));
vi.mock("./Account", () => ({ default: () => null }));
vi.mock("./Setup", () => ({ default: () => null }));
vi.mock("./TutorChat", () => ({ default: () => null }));
vi.mock("./Assign", () => ({ default: () => null }));
vi.mock("./settings-actions", () => ({ actionTour: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/app/dashboard/student/_portal/More", () => ({ AccountMenu: () => null }));

import type { TutorData } from "@/lib/tutor-portal/types";
import TutorPortal from "./Shell";

const data = {
  ...{ kind: "staff", readOnly: false, now: new Date().toISOString(), name: "Pat Lane" },
  ...{ first: "Pat", students: [], classes: [], sessions: [], unread: [], flags: [], families: [] },
  ...{ seats: null, setup: null, tour: "done" },
} as unknown as TutorData;

type State = { canonicalUrl: string; debugInfo: null };
type Queue = Parameters<typeof useActionQueue>[0];
/** What the router is asked for. */
const asked: string[] = [];
const queue = {
  state: { canonicalUrl: "/tutor", debugInfo: null } as State,
  dispatch(what: { type: string; url?: URL }, set: (state: State | Promise<State>) => void) {
    asked.push(what.type);
    // a read of its own is a promise the page waits on
    if (what.type !== "restore") return startTransition(() => set(new Promise(() => {})));
    set((queue.state = { canonicalUrl: what.url!.pathname + what.url!.search, debugInfo: null }));
  },
};

function Router() {
  const state = useActionQueue(queue as unknown as Queue) as unknown as State;
  return (
    <Address.Provider value={state.canonicalUrl}>
      <TutorPortal data={data} />
    </Address.Provider>
  );
}

// as Next does it: an address pushed by the page is taken by the router too
const push = window.history.pushState.bind(window.history);
window.history.pushState = (kept, unused, url) => {
  const to = new URL(url!, window.location.href);
  startTransition(() => dispatchAppRouterAction({ type: "restore", url: to } as never));
  push(kept, unused, url);
};

const press = async (name: string | RegExp) => {
  await act(async () => void fireEvent.click(screen.getAllByRole("button", { name })[0]));
};
const page = () => screen.getByRole("heading", { level: 1 }).textContent;

const answer = () => act(async () => server.waiting.splice(0).forEach((ok) => ok()));

// the whole menu is looked through by role many times, which is slow on a busy computer
vi.setConfig({ testTimeout: 20_000 });
beforeEach(() => {
  cleanup();
  Object.assign(server, { waiting: [], asked: 0 });
  asked.length = 0;
  vi.stubGlobal("fetch", (url: string) => {
    if (url !== "/api/tutor/portal") return Promise.reject(new Error(url));
    server.asked++;
    return new Promise((ok) =>
      server.waiting.push(() =>
        ok({ ok: true, json: async () => ({ ...data, now: new Date().toISOString() }) })
      )
    );
  });
  window.scrollTo = vi.fn() as never;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
});

it("opens the page while the server has still to answer, one press after another, one read at a time", async () => {
  await act(async () => {
    render(
      <Suspense>
        <Router />
      </Suspense>
    );
  });
  expect(page()).toBe("Today");
  await press("Students");
  expect(page()).toBe("Students");
  expect(server.asked).toBe(1);
  await press("Schedule");
  await press("Students");
  await press("Schedule");
  expect(page()).toBe("Schedule");
  expect(server.asked).toBe(1);
  // the first answer comes: what was asked for since is read once
  await answer();
  expect(server.asked).toBe(2);
  await answer();
  expect(page()).toBe("Schedule");
  expect(server.asked).toBe(2);
  // pressed where it already is, it is read afresh
  await press("Schedule");
  expect(server.asked).toBe(3);
  await answer();
  // the router only ever heard the addresses
  expect(new Set(asked)).toEqual(new Set(["restore"]));
});

it("opens what is pressed after Back, and reads again", async () => {
  await act(async () => {
    render(
      <Suspense>
        <Router />
      </Suspense>
    );
  });
  await press("Students");
  await press("Schedule");
  await answer();
  await answer();
  const reads = server.asked;
  const back = async (go: () => void) =>
    act(async () => {
      const moved = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
      go();
      await moved;
    });
  await back(() => window.history.back());
  expect(page()).toBe("Students");
  expect(server.asked).toBe(reads + 1);
  await press("Today");
  expect(page()).toBe("Today");
  await back(() => window.history.back());
  await back(() => window.history.forward());
  expect(page()).toBe("Today");
  expect(new Set(asked)).toEqual(new Set(["restore"]));
});

it("Homework pressed in the menu leaves what was opened in it, with no step left behind", async () => {
  // a computer, whose menu has Homework
  const wide = { matches: true, addEventListener: () => {}, removeEventListener: () => {} };
  vi.stubGlobal("matchMedia", (asked: string) => ({ ...wide, matches: !asked.includes("max") }));
  await act(async () => {
    render(
      <Suspense>
        <Router />
      </Suspense>
    );
  });
  await press("Students");
  await press("Homework");
  await act(async () => void fireEvent.click(screen.getByRole("heading", { level: 1 })));
  expect(page()).toBe("Write your own");
  const moved = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
  await press("Homework");
  await act(async () => void (await moved));
  expect(page()).toBe("Homework");
  const left = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
  await act(async () => {
    window.history.back();
    await left;
  });
  expect(page()).toBe("Students");
});

it("the browser's Back from a page chosen during the tour never comes back into it", async () => {
  const step = (go: () => void) =>
    act(async () => {
      const moved = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
      go();
      await moved;
    });
  window.history.replaceState(null, "", "/tutor");
  await act(async () => {
    render(
      <Suspense>
        <TutorPortal data={{ ...data, tour: "new" }} />
      </Suspense>
    );
  });
  await press("Show me around");
  await press(/Tuesday class/);
  await step(() => void fireEvent.click(screen.getAllByRole("button", { name: "Schedule" })[0]));
  expect(page()).toBe("Schedule");
  expect(window.location.search).toBe("?page=schedule");
  await step(() => window.history.back());
  expect(page()).toBe("Today");
  expect(screen.queryByRole("complementary", { name: "Tour" })).toBeNull();
});
