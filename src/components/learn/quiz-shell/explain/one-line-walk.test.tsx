// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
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

/** Plays a walk whose calculator starts 300 below the edge of a phone's sheet; says where it ends. */
function play(lines: GuideLine[]) {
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
        <CalculatorWalk lines={lines} />
      </div>
    </div>
  );
  const sheet = container.querySelector<HTMLElement>("#sheet")!;
  Object.defineProperty(sheet, "clientHeight", { value: 500 });
  Object.defineProperty(sheet, "scrollHeight", { value: 900 });
  Object.defineProperty(sheet, "scrollTop", { get: () => up });
  sheet.scrollBy = ((o: ScrollToOptions) => void (up += o.top ?? 0)) as typeof sheet.scrollBy;
  for (let i = 0; i < 60; i++) act(() => void vi.advanceTimersByTime(250));
  return 800 - up;
}

it("ends with the calculator in sight on a phone, however few lines it has", () => {
  const line = (n: number): GuideLine => ({ line: `${n}+1`, why: "Add 1." });
  expect(play([line(1)])).toBeLessThanOrEqual(500);
  cleanup();
  expect(play([line(1), line(2)])).toBeLessThanOrEqual(500);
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
