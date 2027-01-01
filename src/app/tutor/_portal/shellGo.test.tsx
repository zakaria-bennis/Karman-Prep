// @vitest-environment jsdom
// A press in the menu opens its page at once, and the portal's data is read afresh behind it, however long the server
// takes, and when the router waits for ever after Back (useAddress.ts). The router's state is held as Next holds it (useActionQueue), with a server that answers when it is told to.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Suspense, createContext, startTransition, useContext, useMemo } from "react";
import {
  dispatchAppRouterAction,
  useActionQueue,
} from "next/dist/client/components/use-action-queue";
import { beforeEach, expect, it, vi } from "vitest";

const server = vi.hoisted(() => ({ waiting: [] as (() => void)[] }));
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
// Next's dispatch (app-router-instance.js): a read is a promise the page waits on, a new address is there at once and
// drops the read that was under way
let under: object | null = null;
/** The router waits for ever, as after a Back to a page it no longer has. */
let stuck = false;
const queue = {
  state: { canonicalUrl: "/tutor", debugInfo: null } as State,
  dispatch(asked: { type: string; url?: URL }, set: (state: State | Promise<State>) => void) {
    const mine = (under = {});
    if (stuck) return startTransition(() => set(new Promise(() => {})));
    if (asked.type === "restore")
      return set(
        (queue.state = { canonicalUrl: asked.url!.pathname + asked.url!.search, debugInfo: null })
      );
    const read = new Promise<State>((ok) =>
      server.waiting.push(() => under === mine && ok((queue.state = { ...queue.state })))
    );
    startTransition(() => set(read));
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

const press = async (name: string) => {
  await act(async () => void fireEvent.click(screen.getAllByRole("button", { name })[0]));
};
const page = () => screen.getByRole("heading", { level: 1 }).textContent;

beforeEach(() => {
  cleanup();
  window.scrollTo = vi.fn() as never;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
});

it("opens the page while the server has still to answer, one press after another, and reads once for each", async () => {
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
  expect(server.waiting).toHaveLength(1);
  await press("Schedule");
  expect(page()).toBe("Schedule");
  expect(server.waiting).toHaveLength(2);
  // the answers come: the page stays
  await act(async () => server.waiting.forEach((answer) => answer()));
  expect(page()).toBe("Schedule");
  // pressed where it already is, it is read afresh
  await press("Schedule");
  expect(server.waiting).toHaveLength(3);
});

it("opens what is pressed after Back, and reads again, though the router itself never answers", async () => {
  await act(async () => server.waiting.splice(0).forEach((answer) => answer()));
  await act(async () => {
    render(
      <Suspense>
        <Router />
      </Suspense>
    );
  });
  await press("Students");
  await press("Schedule");
  await act(async () => server.waiting.splice(0).forEach((answer) => answer()));
  const asked = vi.spyOn(queue, "dispatch");
  stuck = true;
  const back = async (go: () => void) =>
    act(async () => {
      const moved = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
      go();
      await moved;
      await new Promise((r) => setTimeout(r));
    });
  await back(() => window.history.back());
  expect(page()).toBe("Students");
  expect(asked.mock.calls.map(([x]) => x.type)).toContain("refresh");
  await press("Today");
  expect(page()).toBe("Today");
  await back(() => window.history.back());
  await back(() => window.history.forward());
  expect(page()).toBe("Today");
  stuck = false;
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
