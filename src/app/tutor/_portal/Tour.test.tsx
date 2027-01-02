// @vitest-environment jsdom
// The first-visit tour (founder, 2026-12-19): the tutor does each step themself on a practice class,
// and nothing reaches the server.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useEffect } from "react";

const calls = vi.hoisted(() => ({ view: vi.fn(), one: vi.fn(), klass: vi.fn() }));
vi.mock("./actions", () => ({
  actionAssignView: calls.view,
  actionAssign: calls.one,
  actionAssignClass: calls.klass,
}));
vi.mock("@/app/dashboard/student/_portal/Where", () => ({
  Where: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({
    kind: "affiliate",
    readOnly: false,
    now: new Date().toISOString(),
    students: [],
    sessions: [],
  }),
}));

import { Said } from "./keptFocus";
import { TourRun, Welcome } from "./Tour";
import { useTour } from "./useTour";

/** The tour over a page, as the portal shows it (Shell.tsx). */
function Toured({ kind = "staff", onNext = () => {} }: { kind?: Kind; onNext?: () => void }) {
  const { tour, place, start } = useTour(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(start, []);
  return tour === "run" ? (
    <TourRun kind={kind} place={place} onNext={onNext} onEnd={() => {}} />
  ) : (
    <h1>The page it was started from</h1>
  );
}
type Kind = "staff" | "affiliate";

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  window.history.replaceState(null, "");
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});

describe("the welcome", () => {
  it("celebrates the tutor, names four things, and gives two answers", () => {
    const start = vi.fn();
    const skip = vi.fn();
    render(<Welcome first="Daniel" kind="staff" onStart={start} onSkip={skip} />);
    const card = screen.getByRole("dialog", { name: "Welcome to Karman, Daniel" });
    expect(card).toHaveTextContent("You are now part of the future of tutoring.");
    expect(card).toHaveTextContent("Here are four things you will use every week.");
    expect(within(card).getAllByRole("listitem")).toHaveLength(4);
    // by the names the menu has, and with nothing said of Account beside a menu that has them all
    expect(within(card).getByText("Homework")).toBeTruthy();
    expect(card).not.toHaveTextContent("Account");
    expect(card.textContent).not.toMatch(/practice|not real|nothing is sent/i);
    fireEvent.click(screen.getByRole("button", { name: "Show me around" }));
    fireEvent.click(screen.getByRole("button", { name: "I'll look around myself" }));
    expect(start).toHaveBeenCalledTimes(1);
    expect(skip).toHaveBeenCalledTimes(1);
  });

  it("says on a phone that Homework and Code are in Account, where the phone's menu has them", () => {
    render(<Welcome first="Ana" kind="affiliate" phone onStart={() => {}} onSkip={() => {}} />);
    const row = (name: string) => screen.getByText(name).closest("li");
    expect(row("Homework")).toHaveTextContent("Find it in Account.");
    expect(row("Code")).toHaveTextContent("Find it in Account.");
    expect(row("Students")).not.toHaveTextContent("Account");
  });

  it("keeps Tab between its two answers", () => {
    render(<Welcome first="Daniel" kind="staff" onStart={() => {}} onSkip={() => {}} />);
    const start = screen.getByRole("button", { name: "Show me around" });
    const skip = screen.getByRole("button", { name: "I'll look around myself" });
    expect(document.activeElement).toBe(start);
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(skip);
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(start);
  });
});

describe("the tour", () => {
  it("guides the tutor step by step, ticks nothing for them, and sends nothing", async () => {
    const next = vi.fn();
    render(<Toured onNext={next} />);
    const guide = () => screen.getByRole("complementary", { name: "Tour" });
    expect(guide()).toHaveTextContent("Open a class");
    fireEvent.click(screen.getByRole("button", { name: /Tuesday class/ }));
    expect(guide()).toHaveTextContent("Pick a student");
    expect(await screen.findByRole("heading", { name: "Whole class" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Leo Martinez/ }));
    expect(guide()).toHaveTextContent("Tick a weak spot");
    // nothing is ticked for the tutor
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
    const detail = screen.getByRole("region", { name: "Leo" });
    fireEvent.click(within(detail).getByRole("button", { name: /^Transitions/ }));
    expect(guide()).toHaveTextContent("Press the Assign button below.");
    fireEvent.click(within(detail).getByRole("button", { name: "Assign 1 skill to Leo" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Assigned");
    expect(guide()).toHaveTextContent("It now shows in the student's Homework.");
    fireEvent.click(within(guide()).getByRole("button", { name: "Next" }));
    expect(next).toHaveBeenCalledTimes(1);
    expect(calls.view).not.toHaveBeenCalled();
    expect(calls.one).not.toHaveBeenCalled();
    expect(calls.klass).not.toHaveBeenCalled();
  });

  it("goes back to ticking when nothing is ticked any more, instead of pointing at a grey button", async () => {
    render(<Toured />);
    const guide = () => screen.getByRole("complementary", { name: "Tour" });
    fireEvent.click(screen.getByRole("button", { name: /Tuesday class/ }));
    fireEvent.click(await screen.findByRole("button", { name: /Leo Martinez/ }));
    const spot = () => screen.getByRole("button", { name: /^Transitions/ });
    fireEvent.click(spot());
    expect(guide()).toHaveTextContent("Press the Assign button below.");
    fireEvent.click(spot());
    expect(guide()).toHaveTextContent("Tick a weak spot");
    // and so does choosing someone else, whose choices start over
    fireEvent.click(spot());
    fireEvent.click(screen.getByRole("button", { name: /Priya Nair/ }));
    expect(guide()).toHaveTextContent("Tick a weak spot");
  });

  it("says what to do next, leaves the keyboard where the tutor is, and brings it to Next", async () => {
    render(
      <>
        <Toured />
        <div data-testid="said">
          <Said />
        </div>
      </>
    );
    const said = () => screen.getByTestId("said").textContent;
    const press = async (button: HTMLElement) => {
      button.focus();
      await act(async () => button.click());
    };
    await press(screen.getByRole("button", { name: /Tuesday class/ }));
    expect(said()).toBe("Pick a student. Press Leo Martinez.");
    await press(await screen.findByRole("button", { name: /Leo Martinez/ }));
    expect(said()).toMatch(/^Tick a weak spot\. Press Transitions/);
    // on the student's own piece of the page, where the weak spots are
    expect(screen.getByRole("region", { name: "Leo" })).toContainElement(
      document.activeElement as HTMLElement
    );
    const spot = screen.getByRole("button", { name: /^Transitions/ });
    await press(spot);
    expect(said()).toBe("Assign. Press the Assign button below.");
    expect(spot).toHaveFocus();
    await press(screen.getByRole("button", { name: "Assign 1 skill to Leo" }));
    expect(said()).toBe("Assigned. It now shows in the student's Homework.");
    await waitFor(() => expect(screen.getByRole("button", { name: "Next" })).toHaveFocus());
  });

  describe("on a phone", () => {
    beforeEach(() => {
      const narrow = { addEventListener: () => {}, removeEventListener: () => {} };
      vi.stubGlobal("matchMedia", (q: string) => ({ ...narrow, matches: q.includes("max-width") }));
    });
    afterEach(() => vi.unstubAllGlobals());
    const guide = () => screen.getByRole("complementary", { name: "Tour" });
    const press = (name: RegExp) =>
      act(async () => void fireEvent.click(screen.getByRole("button", { name })));
    const back = () =>
      act(async () => {
        const moved = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
        window.history.back();
        await moved;
      });

    it("the browser's Back goes back one step at a time, and only then out of the tour", async () => {
      render(<Toured />);
      await press(/Tuesday class/);
      await press(/Leo Martinez/);
      await press(/^Transitions/);
      expect(guide()).toHaveTextContent("Press the Assign button below.");
      await back();
      expect(guide()).toHaveTextContent("Pick a student");
      // pressed again, the homework is there with what was ticked
      await press(/Leo Martinez/);
      expect(guide()).toHaveTextContent("Press the Assign button below.");
      await back();
      await back();
      expect(guide()).toHaveTextContent("Open a class");
      await back();
      expect(screen.getByText("The page it was started from")).toBeTruthy();
    });

    it("an outside tutor, who has no classes, is never told to open one", async () => {
      render(<Toured kind="affiliate" />);
      expect(guide()).toHaveTextContent("Pick a student");
      expect(document.body).not.toHaveTextContent(/class/i);
      await press(/Leo Martinez/);
      await press(/^Transitions/);
      expect(document.body).not.toHaveTextContent(/class/i);
      await press(/^Assign 1 skill to Leo/);
      expect(guide()).toHaveTextContent("It now shows in the student's Homework.");
      await back();
      await back();
      expect(screen.getByText("The page it was started from")).toBeTruthy();
    });
  });
});
