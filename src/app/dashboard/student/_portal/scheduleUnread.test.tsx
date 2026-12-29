// @vitest-environment jsdom
// A Private student's Schedule tab when it could not be read: the page says so and offers to try again. The Schedule
// itself is never drawn, since without the student's own bookings it would show the design page's made-up ones.
import { render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { beforeAll, expect, it, vi } from "vitest";
import type { PortalData } from "@/lib/portal/data";
import { MADE_UP, memoryStudent } from "@/test/memory-student";
import { memorySupabase } from "@/test/memory-supabase";

const state = vi.hoisted(() => ({ db: null as unknown as { client: unknown } }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
  usePathname: () => "/dashboard/student",
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, prefetch: () => {} }),
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.db.client }));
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
vi.mock("./lazyTabs", async (load) => {
  const none: ComponentType = () => null;
  const names = Object.keys(await load<object>());
  return {
    ...Object.fromEntries(names.map((n) => [n, none])),
    Schedule: () => <section aria-label="their schedule" />,
    preloadTabs: () => {},
  };
});

import { studentContextFor } from "@/lib/student/context";
import { loadPortalData } from "@/lib/portal/load";
import Portal from "./Shell";

beforeAll(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  window.history.replaceState(null, "", "/dashboard/student?page=schedule");
  window.scrollTo = () => {};
  // jsdom has no matchMedia; the portal asks it which of the Library's pictures this screen shows
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as never;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

async function data(down: string | null): Promise<PortalData> {
  state.db = memorySupabase(memoryStudent({ nowMs: Date.now(), plan: "private-10" }), {
    fails: (table) => table === down,
  });
  const ctx = (await studentContextFor(MADE_UP.clerkId))!;
  return loadPortalData(ctx, undefined, { sittings: "none" });
}

it("says it didn't load, and never draws the Schedule without it", async () => {
  const { unmount } = render(<Portal data={await data(null)} />);
  expect(screen.getByRole("region", { name: "their schedule" })).toBeInTheDocument();
  unmount();
  render(<Portal data={await data("bookings")} />);
  expect(screen.queryByRole("region", { name: "their schedule" })).toBeNull();
  expect(screen.getByText("This didn't load. Try again in a moment.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
});
