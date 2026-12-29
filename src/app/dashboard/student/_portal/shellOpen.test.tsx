// @vitest-environment jsdom
// A page of the portal opened from another one never takes what was open there for its own: the real Shell, Chat and
// Mistake Log together, as each page is first drawn while the browser still stands at the last page's step.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useSyncExternalStore, type ComponentType } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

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
  const search = () => window.location.search;
  return {
    useSearchParams: () => new URLSearchParams(useSyncExternalStore(listen, search, search)),
    usePathname: () => "/dashboard/student",
    useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, prefetch: () => {} }),
  };
});
vi.mock("server-only", () => ({}));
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
vi.mock("./chatLive", () => ({ connectLive: async () => null }));
vi.mock("./ChatThread", () => ({
  default: ({ thread }: { thread: { name: string } }) => <p>Open: {thread.name}</p>,
  Face: () => null,
  Here: () => null,
  TutorTag: () => null,
  gist: () => "",
}));
vi.mock("./lazyTabs", async () => {
  const none: ComponentType = () => null;
  return {
    Chat: (await import("./Chat")).default,
    MistakeLog: (await import("./MistakeLog")).default,
    Progress: ({ onStat }: { onStat: (s: string) => void }) => (
      <button onClick={() => onStat("time")}>Open time</button>
    ),
    Schedule: none,
    Settings: none,
    Rewards: none,
    SkillPage: none,
    TrialOffer: none,
    Welcome: none,
    Entry: none,
    preloadTabs: () => {},
  };
});

import Portal from "./Shell";
import { store } from "./chatStore";

const RAIL = "(min-width: 960px) and (hover: hover)";
let computer = true;
const chats = store.get().threads;

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: computer && query === RAIL,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  window.scrollTo = () => {};
  const push = History.prototype.pushState;
  vi.spyOn(window.history, "pushState").mockImplementation((...step) => {
    push.apply(window.history, step);
    window.dispatchEvent(new Event("kp-push"));
  });
});
afterEach(() => {
  cleanup();
  store.set({ threads: chats });
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const open = (page: string) => {
  window.history.replaceState(null, "", `/dashboard/student?demo=0&plan=cohort&page=${page}`);
  return act(async () => void render(<Portal data={null} />));
};
const press = (name: string | RegExp) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name })));
const page = () => new URLSearchParams(window.location.search).get("page");

it("on a computer, Chat opened from a number in Progress opens the class chat once the chats are in", async () => {
  computer = true;
  await open("progress");
  // the list is still loading
  await act(async () => store.set({ threads: [] }));
  await press("Open time");
  await press(/^Chat/);
  expect(page()).toBe("chat");
  await act(async () => store.set({ threads: chats }));
  expect(screen.getByText("Open: Class chat")).toBeTruthy();
});

it("on a phone, the Mistake Log opened from a chat is one step, and one Back returns to that chat", async () => {
  computer = false;
  await open("chat");
  await press(/Class chat/);
  expect(screen.getByText("Open: Class chat")).toBeTruthy();
  const steps = window.history.length;
  await press("More");
  await press("Mistake Log");
  expect(page()).toBe("mistakes");
  expect(window.history.length).toBe(steps + 1);
  await act(async () => {
    const moved = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
    window.history.back();
    await moved;
  });
  expect(page()).toBe("chat");
  expect(screen.getByText("Open: Class chat")).toBeTruthy();
});
