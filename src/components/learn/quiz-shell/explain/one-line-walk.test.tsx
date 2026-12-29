// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { GuideLine } from "@/lib/explanations/guide";
import { CalculatorWalk } from "./CalculatorWalk";

vi.mock("@/components/calculator/CalculatorLoader", async (original) => {
  const { useEffect } = await import("react");
  return {
    ...(await original<object>()),
    CalculatorLoader: ({ onHandle }: { onHandle(h: unknown): void }) => {
      useEffect(() => {
        const calculator = {
          getExpressions: () => [],
          setExpression: () => {},
          removeExpression: () => {},
          setMathBounds: () => {},
        };
        onHandle({ calculator });
      }, [onHandle]);
      return null;
    },
  };
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Opens a walk whose calculator ends 300 below the edge of a phone's sheet. */
function open(lines: GuideLine[], reason?: string) {
  vi.useFakeTimers({ now: 10_000 });
  let up = 0;
  const box = (top: number, bottom: number) => ({ top, bottom }) as DOMRect;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement
  ) {
    return this.id === "sheet" ? box(0, 500) : box(550 - up, 800 - up);
  });
  const { container } = render(
    <div id="sheet" style={{ overflowY: "auto" }}>
      <div data-explanation-panel="">
        <CalculatorWalk lines={lines} reason={reason} />
      </div>
    </div>
  );
  const sheet = container.querySelector<HTMLElement>("#sheet")!;
  Object.defineProperty(sheet, "clientHeight", { value: 500 });
  Object.defineProperty(sheet, "scrollHeight", { value: 900 });
  Object.defineProperty(sheet, "scrollTop", { get: () => up });
  sheet.scrollBy = ((o: ScrollToOptions) => void (up += o.top ?? 0)) as typeof sheet.scrollBy;
  return {
    /** Lets time pass; says where the calculator ends then. */
    after(ms: number) {
      for (let i = 0; i < ms / 250; i++) act(() => void vi.advanceTimersByTime(250));
      return 800 - up;
    },
    scrollTo: (to: number) => void (up = to),
    // its one line typed, the button offers it again
    begun: () => !!screen.queryByRole("button", { name: "Watch again" }),
  };
}
const play = (lines: GuideLine[]) => open(lines).after(15_000);

it("ends with the calculator in sight on a phone, however few lines it has", () => {
  const line = (n: number): GuideLine => ({ line: `${n}+1`, why: "Add 1." });
  expect(play([line(1)])).toBeLessThanOrEqual(500);
  cleanup();
  expect(play([line(1), line(2)])).toBeLessThanOrEqual(500);
});

it("leaves the reason above it in sight for as long as it takes to read", () => {
  const forty = Array(40).fill("word").join(" "); // 10.6 seconds at the walk's own reading speed
  const walk = open([{ line: "1+1", why: "Add 1." }], forty);
  expect(walk.after(10_250)).toBe(800);
  expect(walk.begun()).toBe(false);
  expect(walk.after(3000)).toBeLessThanOrEqual(500);
  expect(walk.begun()).toBe(true);
});

it("starts at once for a student who comes down to the calculator, or presses for it", () => {
  const forty = Array(40).fill("word").join(" ");
  const walk = open([{ line: "1+1", why: "Add 1." }], forty);
  walk.after(2000);
  expect(walk.begun()).toBe(false);
  walk.scrollTo(310);
  walk.after(500);
  expect(walk.begun()).toBe(true);
  // watched again, from a page scrolled away from it: the reason has been read
  walk.scrollTo(0);
  fireEvent.click(screen.getByRole("button", { name: "Watch again" }));
  expect(walk.begun()).toBe(false);
  walk.after(1000);
  expect(walk.begun()).toBe(true);
});

it("starts just below the edge of the sheet it scrolls in, not only once it is seen", () => {
  const made: IntersectionObserverInit[] = [];
  class Observer {
    constructor(_: unknown, options: IntersectionObserverInit) {
      made.push(options);
    }
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal("IntersectionObserver", Observer);
  play([{ line: "1+1", why: "Add 1." }]);
  expect((made.at(-1)?.root as HTMLElement).id).toBe("sheet");
  expect(made.at(-1)?.rootMargin).toBe("400px");
});

it("keeps room for every sentence of the walk from the start, unseen and unread", () => {
  const { container } = render(
    <CalculatorWalk
      lines={[
        { line: "1+1", why: "Add 1." },
        { line: "1+2", why: "A much longer sentence about the second line." },
        { line: "1+3", why: "Add 1." },
      ]}
    />
  );
  const room = [...container.querySelectorAll("[data-room]")];
  expect(room.map((p) => p.textContent)).toEqual([
    "Add 1.",
    "A much longer sentence about the second line.",
  ]);
  for (const p of room) expect(p).toHaveAttribute("aria-hidden", "true");
});
