// @vitest-environment jsdom

// Changing child, and Schedule by plan (founder, 2026-12-30): the names of a family's children and nothing at
// all for one child; nothing to come is said once; only a Private child can be booked; a Pro child has no
// Schedule, so changing to one while it is open brings their Home.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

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
vi.mock("@/app/dashboard/student/_portal/SchedulePhoto", () => ({ default: () => null }));

import { sampleView } from "@/app/dev/parent/samples";
import type { ChildLite, ChildView, ParentView } from "@/lib/parent/view";
import { ChildSwitch } from "./ChildSwitch";
import { Ctx, type ParentPortal } from "./context";
import Portal from "./Portal";

beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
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
afterEach(() => {
  cleanup();
  push.mockClear();
  window.history.replaceState(null, "", "/dashboard/parent");
});

const kid = (id: string, firstName: string, name = `${firstName} Sample`): ChildLite => ({
  ...{ id, firstName, name, hours: "closed" },
});
const NORA = kid("nora", "Nora");
const THEO = kid("theo", "Theo");
const OMAR = kid("omar", "Omar");
const view = (children: ChildLite[], open: ChildLite, over: Partial<ChildView>): ParentView => {
  const base = sampleView("usual", undefined);
  return {
    ...base,
    children,
    child: {
      ...base.child!,
      ...{ id: open.id, firstName: open.firstName, name: open.name },
      ...{ guaranteed: false, private: false, pro: null, hours: null, upcoming: [], past: [] },
      ...{ paused: false, failed: [] },
      ...over,
    },
  };
};
const PRIVATE = {
  guaranteed: true,
  private: true,
  hours: { total: 10, used: 5, booked: 0, left: 5 },
};
const COHORT = { guaranteed: true, private: false };
const at = (kind: "1:1" | "Class", days: number) => ({
  id: `${kind}${days}`,
  kind,
  startsAt: new Date(Date.now() + days * 86_400_000).toISOString(),
  endsAt: new Date(Date.now() + days * 86_400_000 + 3_600_000).toISOString(),
  ...{ with: "Elena", status: "scheduled" },
});
const names = () => screen.queryByRole("tablist", { name: "Your students" });

describe("changing child", () => {
  it("shows every child's name on Schedule as on Home, and nothing else in the bar", () => {
    for (const page of [null, "schedule"]) {
      render(<Portal data={view([NORA, THEO, OMAR], NORA, PRIVATE)} asked={page} />);
      const tabs = within(names()!).getAllByRole("tab");
      expect(tabs.map((t) => t.textContent)).toEqual(["Nora", "Theo", "Omar"]);
      expect(tabs.map((t) => t.getAttribute("aria-selected"))).toEqual(["true", "false", "false"]);
      expect(names()!.querySelector("svg, img")).toBeNull();
      cleanup();
    }
  });

  it("opens the child whose name is pressed", () => {
    render(<Portal data={view([NORA, THEO], NORA, PRIVATE)} asked="schedule" />);
    fireEvent.click(screen.getByRole("tab", { name: "Theo" }));
    expect(push.mock.calls[0][0]).toContain("child=theo");
  });

  it("moves the selector at the press, before the child's page has come, and back if it never does", () => {
    const pick = vi.fn();
    const ctx = { data: view([NORA, THEO], NORA, PRIVATE), child: { id: "nora" }, still: true };
    const draw = (pending: boolean) => (
      <Ctx.Provider value={ctx as unknown as ParentPortal}>
        <ChildSwitch onPick={pick} pending={pending} />
      </Ctx.Provider>
    );
    const chosen = () => screen.getByRole("tab", { selected: true }).textContent;
    const { rerender } = render(draw(false));
    // the press and `pending` come in one step, as the portal's transition has them
    act(() => {
      screen.getByRole("tab", { name: "Theo" }).click();
      rerender(draw(true));
    });
    expect(pick).toHaveBeenCalledWith("theo");
    expect(chosen()).toBe("Theo");
    rerender(draw(false));
    expect(chosen()).toBe("Nora");
  });

  it("gives the whole name when two share a first name", () => {
    const [hill, reed] = [kid("sam1", "Sam", "Sam Hill"), kid("sam2", "Sam", "Sam Reed")];
    render(<Portal data={view([hill, reed], hill, PRIVATE)} asked="schedule" />);
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Sam Hill", "Sam Reed"]);
  });

  it("draws nothing for a family with one child, and still names the page for a screen reader", () => {
    render(<Portal data={view([NORA], NORA, PRIVATE)} asked="schedule" />);
    expect(names()).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Schedule" })).toBeTruthy();
  });
});

describe("Schedule by plan", () => {
  it("a Private child with nothing booked: said once, with the way to book, and only the hours left", () => {
    render(<Portal data={view([NORA, THEO], NORA, PRIVATE)} asked="schedule" />);
    expect(screen.getAllByText(/nothing booked|none booked/i)).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Book" })).toBeTruthy();
    expect(screen.getByText("of 10 left")).toBeTruthy();
    expect(screen.queryByText("Next")).toBeNull();
    expect(screen.getByLabelText("5 of 10 hours left")).toBeTruthy();
    for (const gone of [/^Used/, /^Booked/]) expect(screen.queryByText(gone)).toBeNull();
  });

  it("fills the hours bar with what is left: empty at none, half at half, full before the first", () => {
    for (const [left, filled] of [
      [0, "0"],
      [5, "0.5"],
      [10, "1"],
    ] as const) {
      const hours = { total: 10, used: 10 - left, booked: 0, left };
      render(<Portal data={view([NORA, THEO], NORA, { ...PRIVATE, hours })} asked="schedule" />);
      const bar = screen.getByRole("img", { name: `${left} of 10 hours left` });
      expect(bar.querySelector("i")!.style.getPropertyValue("--v")).toBe(filled);
      cleanup();
    }
  });

  it("a Private child with a session: it can be moved or canceled, and nothing says there is none", () => {
    const data = view([NORA, THEO], NORA, { ...PRIVATE, upcoming: [at("1:1", 2)] });
    render(<Portal data={data} asked="schedule" />);
    for (const name of ["Move", "Cancel", "Book"])
      expect(screen.getByRole("button", { name })).toBeTruthy();
    expect(screen.queryByText(/nothing booked|none booked/i)).toBeNull();
  });

  it("a Cohort child: the class times, with nothing to book, move or cancel, and no hours", () => {
    const data = view([OMAR, THEO], OMAR, {
      ...COHORT,
      upcoming: [at("Class", 2), at("Class", 4)],
    });
    render(<Portal data={data} asked="schedule" />);
    expect(screen.getAllByRole("button", { name: /make it/ })).toHaveLength(2);
    for (const name of ["Book", "Move", "Cancel"])
      expect(screen.queryByRole("button", { name })).toBeNull();
    expect(screen.queryByText("Hours")).toBeNull();
  });

  it("Back from a Pro child returns to the Schedule that was open, in one step", async () => {
    const nora = view([NORA, THEO], NORA, PRIVATE);
    const theo = view([NORA, THEO], THEO, {});
    const page = () => document.querySelector('[aria-current="page"]')?.textContent;
    window.history.replaceState(null, "", "/dashboard/parent?child=nora&page=schedule");
    const { rerender } = render(<Portal data={nora} asked="schedule" />);
    // the router's own step, then the child's page
    window.history.pushState(null, "", "/dashboard/parent?child=theo&page=schedule");
    const steps = window.history.length;
    rerender(<Portal data={theo} asked="schedule" />);
    expect(page()).toContain("Home");
    expect(window.location.search).toBe("?child=theo");
    expect(window.history.length).toBe(steps);
    await act(async () => {
      window.history.back();
      await new Promise((r) => window.addEventListener("popstate", r, { once: true }));
    });
    // Theo is still drawn: the address is left alone until Nora's page has come
    expect(window.location.search).toBe("?child=nora&page=schedule");
    rerender(<Portal data={nora} asked="schedule" />);
    expect(page()).toContain("Schedule");
    expect(window.location.search).toBe("?child=nora&page=schedule");
  });

  it("changing to a Pro child on Schedule brings Home, and Schedule is never drawn for them", () => {
    const { rerender } = render(
      <Portal data={view([NORA, THEO], NORA, PRIVATE)} asked="schedule" />
    );
    expect(document.querySelector('[aria-current="page"]')?.textContent).toContain("Schedule");
    const drawn: string[] = [];
    const watch = new MutationObserver(() =>
      drawn.push(document.querySelector("h1")!.textContent!)
    );
    watch.observe(document.body, { childList: true, subtree: true, characterData: true });
    rerender(<Portal data={view([NORA, THEO], THEO, {})} asked="schedule" />);
    watch.disconnect();
    expect(document.querySelector('[aria-current="page"]')?.textContent).toContain("Home");
    expect(screen.getByRole("heading", { level: 1, name: "Theo" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Schedule" })).toBeNull();
    expect(drawn).not.toContain("Schedule");
  });
});

it("the unread number sits on Chat's icon, which the closed menu of a laptop shows", () => {
  const data = view([NORA], NORA, PRIVATE);
  const child = {
    ...data.child!,
    thread: [
      {
        id: "u1",
        from: "staff" as const,
        kind: "message" as const,
        body: "Hello",
        sessionStartsAt: null,
        createdAt: "2026-12-30T10:00:00Z",
        readAt: null,
        authorName: null,
        status: "open" as const,
      },
    ],
    letters: [],
  };
  render(<Portal data={{ ...data, child }} asked="schedule" />);
  for (const chat of screen.getAllByRole("button", { name: "Chat, 1 unread", hidden: true })) {
    // in the icon's own box, not in the button around icon and word
    const box = within(chat).getByText("1").parentElement!;
    expect(box).not.toBe(chat);
    expect(box.querySelector("svg")).not.toBeNull();
    expect(box.textContent).toBe("1");
  }
});
