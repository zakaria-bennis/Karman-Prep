// @vitest-environment jsdom
// A phone and a table wider than it: the numbers a step speaks of are what the page goes to, not a choice under
// them, though their column is still out of sight at the side when the step begins. An invented question.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Explained } from "./explained";

const shown = vi.hoisted(() => ({ explained: null as unknown }));
vi.mock("./explained", () => ({ useExplained: () => shown.explained }));
import { MarkLayer } from "./MarkLayer";

vi.stubGlobal(
  "DOMRect",
  class {
    constructor(
      public left = 0,
      public top = 0,
      public width = 0,
      public height = 0
    ) {}
    get right() {
      return this.left + this.width;
    }
    get bottom() {
      return this.top + this.height;
    }
  }
);
Range.prototype.getClientRects = () => [new DOMRect(0, 0, 60, 20)] as unknown as DOMRectList;
// the choice's own words, where the choice stands
Range.prototype.getBoundingClientRect = function () {
  return this.startContainer.parentElement!.closest("[data-ink-choice]")!.getBoundingClientRect();
};
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const step = (tint: Record<string, unknown>, say: string) => ({ lead: "A step", say, tint });
const first = step({}, "The table has two winters.");
const about = (now: object): Explained =>
  ({
    q: {
      answer_choices: [],
      figure_table_data: { header_row: ["Lake", "Early", "Late"], rows: [["Blue", "80", "31"]] },
    },
    guide: {
      parts: { late: { row: "Blue", column: "Late", value: "31" }, pick: { in: "C", words: "x" } },
      steps: [],
      wrong: {},
      meanings: [],
    },
    now,
    was: undefined,
    touched: true,
    stop: 1,
  }) as unknown as Explained;

/** The page of a phone, 400 high. The table's row is 300 over its top, the choice 100 under its foot. */
function open(choiceAt: number) {
  vi.useFakeTimers();
  const place: Record<string, [number, number, number, number]> = {
    page: [0, 0, 390, 400],
    late: [500, -300, 100, 40],
    choice: [0, choiceAt, 390, 60],
    table: [0, -340, 390, 100],
  };
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return new DOMRect(...(place[this.id] ?? [0, -600, 390, 1400]));
  });
  const ui = () => (
    <div id="page" data-quiz-scroll="">
      <div>
        <div data-ink-figure="">
          <div id="table" role="region">
            <table>
              <tbody>
                <tr>
                  <th>Blue</th>
                  <td>80</td>
                  <td id="late">31</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div id="choice" data-ink-choice="C">
          <span data-choice-words="">x</span>
          <span data-choice-marks="" />
        </div>
        <MarkLayer />
      </div>
    </div>
  );
  shown.explained = about(first);
  const view = render(ui());
  const page = document.getElementById("page")!;
  const frame = document.getElementById("table")!;
  Object.defineProperty(frame, "scrollWidth", { value: 700 });
  Object.defineProperty(frame, "clientWidth", { value: 390 });
  frame.scrollTo = vi.fn();
  const moves: number[] = [];
  page.scrollBy = ((o: ScrollToOptions) => void moves.push(o.top!)) as typeof page.scrollBy;
  act(() => void vi.advanceTimersByTime(2000));
  moves.length = 0;
  return {
    moves,
    go(now: object) {
      shown.explained = about(now);
      view.rerender(ui());
      act(() => void vi.advanceTimersByTime(2000));
    },
  };
}

it("goes to the numbers, not the choice, when only one of them fits", () => {
  const page = open(500);
  page.go(step({ late: 1, pick: "good" }, "In the late winter it had 31 days."));
  // the row's middle, -280, comes to the page's, 200
  expect(page.moves).toEqual([-480]);
});

it("shows the choice too where there is room for both", () => {
  const page = open(-100);
  page.go(step({ late: 1, pick: "good" }, "In the late winter it had 31 days."));
  // both together: from -300 to -40
  expect(page.moves).toEqual([-370]);
});

it("does not move for a step that lights nothing", () => {
  const page = open(500);
  page.go(step({}, "Nothing is lit."));
  expect(page.moves).toEqual([]);
});

/** The same page with a graph of the explanation's own in place of the table, drawn on at steps 1 and 2. */
function graph(choiceAt: number, stop: number) {
  vi.useFakeTimers();
  const place: Record<string, [number, number, number, number]> = {
    page: [0, 0, 390, 400],
    graph: [0, -300, 390, 200],
    choice: [0, choiceAt, 390, 60],
  };
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return new DOMRect(...(place[this.id] ?? [0, -600, 390, 1400]));
  });
  const at = (now: object, n: number) =>
    ({
      ...about(now),
      q: { answer_choices: [] },
      guide: {
        parts: { pick: { in: "C", words: "x" } },
        steps: [],
        wrong: {},
        meanings: [],
        stages: [{ stop: 0 }, { stop: 1 }],
      },
      stop: n,
    }) as unknown as Explained;
  const ui = () => (
    <div id="page" data-quiz-scroll="">
      <div>
        <div id="graph" data-stage="1" />
        <div id="choice" data-ink-choice="C">
          <span data-choice-words="">x</span>
          <span data-choice-marks="" />
        </div>
        <MarkLayer />
      </div>
    </div>
  );
  shown.explained = at(first, 1);
  const view = render(ui());
  const page = document.getElementById("page")!;
  const moves: number[] = [];
  page.scrollBy = ((o: ScrollToOptions) => void moves.push(o.top!)) as typeof page.scrollBy;
  act(() => void vi.advanceTimersByTime(2000));
  moves.length = 0;
  shown.explained = at(step({ pick: "good" }, "The line passes between the points."), stop);
  view.rerender(ui());
  act(() => void vi.advanceTimersByTime(2000));
  return moves;
}

it("goes to the graph a step draws on, not the choice, when only one of them fits", () => {
  // the graph's middle, -200, comes to the page's, 200
  expect(graph(500, 2)).toEqual([-400]);
});

it("goes to the choice in a step that draws nothing new", () => {
  expect(graph(500, 3)).toEqual([330]);
});

it("stays at the table of the passage when the choices are a pane of their own on the same page", () => {
  vi.useFakeTimers();
  const place: Record<string, [number, number, number, number]> = {
    page: [0, 0, 390, 400],
    late: [100, 100, 100, 40],
    choice: [0, 700, 390, 60],
    table: [0, 60, 390, 100],
  };
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return new DOMRect(...(place[this.id] ?? [0, 0, 390, 1400]));
  });
  const ui = () => (
    <div id="page" data-quiz-scroll="">
      <div>
        <div data-ink-figure="">
          <table id="table">
            <tbody>
              <tr>
                <th>Blue</th>
                <td>80</td>
                <td id="late">31</td>
              </tr>
            </tbody>
          </table>
        </div>
        <MarkLayer />
      </div>
      <div>
        <div id="choice" data-ink-choice="C">
          <span data-choice-words="">x</span>
          <span data-choice-marks="" />
        </div>
        <MarkLayer />
      </div>
    </div>
  );
  shown.explained = about(first);
  const view = render(ui());
  const page = document.getElementById("page")!;
  const moves: number[] = [];
  page.scrollBy = ((o: ScrollToOptions) => void moves.push(o.top!)) as typeof page.scrollBy;
  act(() => void vi.advanceTimersByTime(2000));
  const go = (now: object) => {
    moves.length = 0;
    shown.explained = about(now);
    view.rerender(ui());
    act(() => void vi.advanceTimersByTime(2000));
    return [...moves];
  };
  // the table is in sight and the choice too far down to join it
  expect(go(step({ late: 1, pick: "bad" }, "In the late winter it had 31 days."))).toEqual([]);
  // a step about the choice alone still goes there
  expect(go(step({ pick: "good" }, "Choice C is correct."))).toEqual([530]);
});
