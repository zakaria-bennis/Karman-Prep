// @vitest-environment jsdom
// An open highlight's pane stays with its highlight when the question's box changes size. It used to close
// on any such change: a browser test lost it now and then (2026-12-24), and so could a student.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { Highlight } from "@/lib/quiz/workspace";
import { AnnotationContext, type AnnotationContextValue } from "./annotation-context";
import { AnnotationLayer } from "./AnnotationLayer";

let resized: () => void;
let top = 100;

beforeEach(() => {
  top = 100;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(cb: () => void) {
        resized = cb;
      }
      observe() {}
      disconnect() {}
    }
  );
  const box = () => new DOMRect(20, top, 80, 20);
  Range.prototype.getClientRects = () => [box()] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = box;
});
afterEach(() => vi.unstubAllGlobals());

const one: Highlight = { id: 1, range: { blockId: "stem", start: 0, end: 4 }, color: 1 };
function page(highlights: Highlight[]) {
  const value: AnnotationContextValue = {
    enabled: true,
    highlighting: true,
    nextColor: () => 1,
    highlights,
    add: () => 1,
    recolor: () => {},
    note: () => {},
    remove: () => {},
  };
  return (
    <AnnotationContext.Provider value={value}>
      <div>
        <p data-ink-block="stem">What is the value of x?</p>
        <AnnotationLayer />
      </div>
    </AnnotationContext.Provider>
  );
}
const menu = () => screen.queryByRole("toolbar", { name: "Highlight" });

it("goes along with its highlight when the page shifts", () => {
  render(page([one]));
  fireEvent.click(screen.getByRole("button", { name: /^Highlight 1 of 1/ }));
  const before = menu()!.style.top;
  top = 260;
  act(() => resized());
  expect(menu()).not.toBeNull();
  expect(menu()!.style.top).not.toBe(before);
});

it("closes when its highlight is gone", async () => {
  const view = render(page([one]));
  fireEvent.click(screen.getByRole("button", { name: /^Highlight 1 of 1/ }));
  expect(menu()).not.toBeNull();
  view.rerender(page([]));
  await vi.waitFor(() => expect(menu()).toBeNull());
});
