"use client";

// ============================================================
// TableView: draws a `type: table` FigureSpec as a native HTML table, so it
// stays readable by screen readers and selectable. The house table rules:
// one header style, one rule weight (1px, --figure-ink-muted), numbers on
// the decimal point, text left-aligned, a blank top-left corner when the exam
// has one, merged headings, and cell math typeset by MathText exactly like
// question text. Words never break: cells wrap only at spaces. A table
// wider than its column is drawn a little smaller to fit (table-fit.ts). One
// that still does not fit scrolls
// sideways inside its own frame with the first column pinned, a line above that
// says to swipe, a bar below that shows how much is left, a fade on the right
// edge while there is more past it, and the title and note kept in view; the page
// never scrolls sideways. The frame is always a focusable,
// named region, so a keyboard can scroll it. Colors come only from theme roles.
// ============================================================

import {
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import MathText from "@/components/learn/MathText";
import { displayProse } from "@/components/learn/dash-blank-display";
import type { FigureSpec } from "@/lib/figures/engine/spec";
import { layoutTable, plainWords, scrollEdges, type TableCell } from "@/lib/figures/engine/table";
import { cn } from "@/lib/utils";
import { ExplainedTable } from "./explained-table";
import { fitTable, unfitWide } from "./table-fit";
import "./figure-roles.css";

/** Wrap only at spaces: no breaks inside a word, no hyphenation. */
const WORD_WRAP = "[word-break:normal] [overflow-wrap:normal] [hyphens:none]";
const RULE = "border-[color:var(--figure-ink-muted)]";
const SURFACE = "bg-[color:var(--figure-surface)]";
const TEXT = cn("py-2.5 leading-snug text-[color:var(--figure-ink)]", RULE, WORD_WRAP);
const CAPTION = cn(TEXT, "text-base md:text-lg");
/** A cell's text and side padding shrink together where the table is fitted (table-fit.ts). The text
 *  follows the quiz's Text size. */
const CELL = cn(
  TEXT,
  "px-[var(--table-pad,1rem)] text-[length:calc(1rem*var(--table-text,1)*var(--quiz-text-scale,1))] md:text-[length:calc(1.125rem*var(--table-text,1)*var(--quiz-text-scale,1))]"
);
/** The one header style, for column headings and merged headings alike. */
const HEAD = cn(CELL, "border-b text-center align-bottom font-semibold");
const ALIGN = {
  decimal: "text-center whitespace-nowrap",
  left: "text-left",
  center: "text-center",
};

/**
 * Two tables in one question (founder, 2026-12-16: "Two tables should sit side by side, not
 * stacked"): one row when both fit at their narrowest (words never break), sharing the row's width
 * equally so together they fill the pane (founder, 2026-12-20); where they do not fit, the second
 * goes under the first.
 */
export const TABLE_PAIR = "my-4 flex flex-row flex-wrap items-start gap-4";
export const TABLE_OF_PAIR = "my-0 min-w-min [flex:1_1_0]";
/** The gap between the two (gap-4), and the least room (px) in which a title is held to half. */
const TABLE_PAIR_GAP = 16;
const TABLE_PAIR_MIN = 400;

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Holds the title and the note to the width in sight; 0 lets them go. */
function pinTo(frame: HTMLElement, view: number) {
  for (const line of frame.querySelectorAll<HTMLElement>("[data-in-view]"))
    line.style.width = view ? `${view}px` : "";
}

/**
 * Fits the table to its frame (table-fit.ts), then tracks which edges of the frame hide content,
 * and the frame's width while the table overflows (the title and note are pinned to that width,
 * so they stay in view). The swipe bar's thumb is moved directly: a swipe never redraws the table.
 */
function useScrollEdges(figureRef: RefObject<HTMLElement | null>, holdTitle: () => void) {
  const frameRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const explained = useContext(ExplainedTable);
  const [state, setState] = useState({ left: false, right: false, view: 0 });
  const update = useCallback(() => {
    const el = frameRef.current;
    if (!el) return;
    const edges = scrollEdges(el.scrollLeft, el.clientWidth, el.scrollWidth);
    const view = el.scrollWidth > el.clientWidth + 1 ? el.clientWidth : 0;
    if (thumbRef.current && el.scrollWidth > 0) {
      thumbRef.current.style.width = `${(100 * el.clientWidth) / el.scrollWidth}%`;
      thumbRef.current.style.left = `${(100 * el.scrollLeft) / el.scrollWidth}%`;
    }
    pinTo(el, view);
    setState((s) =>
      s.left === edges.left && s.right === edges.right && s.view === view ? s : { ...edges, view }
    );
  }, []);
  useIsomorphicLayoutEffect(() => {
    const el = frameRef.current;
    const table = el?.firstElementChild;
    if (!el || !(table instanceof HTMLElement)) return;
    const layout = () => {
      // held to the width the frame had, the title would keep the table that wide
      pinTo(el, 0);
      fitTable(el, table, explained, holdTitle);
      update();
    };
    layout();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(layout);
    observer.observe(el);
    observer.observe(table);
    // A fitted table can be narrower than its frame's room, so the room itself is watched too.
    if (figureRef.current?.parentElement) observer.observe(figureRef.current.parentElement);
    // letters that arrive late can be narrower than those that made the table take in side room
    const fonts = explained ? document.fonts : undefined;
    const again = () => {
      if (unfitWide(el)) layout();
    };
    fonts?.addEventListener?.("loadingdone", again);
    return () => {
      observer.disconnect();
      fonts?.removeEventListener?.("loadingdone", again);
    };
  }, [update, figureRef, explained, holdTitle]);
  return { frameRef, thumbRef, ...state, update };
}

/**
 * The widest the title's line may be: the figure's container width less the frame's border and
 * the title's side padding (16 px left, 16 px right or 40 px with the calculator's table button).
 * A table caption adds only its narrowest width to the table's, so a short title wraps at every
 * space; held to this width as one block, the title widens the table instead and wraps only when
 * the table is already as wide as its container (c-transfer TR-93). Null until measured.
 */
function useTitleWidth(room: boolean, pair: boolean) {
  const figureRef = useRef<HTMLElement>(null);
  const [max, setMax] = useState<number | null>(null);
  const measure = useCallback(() => {
    const parent = figureRef.current?.parentElement;
    if (!parent) return;
    const s = getComputedStyle(parent);
    const whole =
      parent.clientWidth - parseFloat(s.paddingLeft || "0") - parseFloat(s.paddingRight || "0");
    // One of two tables that can stand side by side has half the room, so a long title wraps
    // rather than pushing the second table under the first.
    const content = pair && whole >= TABLE_PAIR_MIN ? (whole - TABLE_PAIR_GAP) / 2 : whole;
    const next = Math.max(0, Math.floor(content - 2 - 16 - (room ? 40 : 16)));
    // Set at once, before the table is fitted in this same pass: a title still on one line would make
    // every table look too wide for a phone.
    const line = figureRef.current?.querySelector<HTMLElement>("[data-table-title]");
    if (line) line.style.maxWidth = `${next}px`;
    setMax((m) => (m === next ? m : next));
  }, [room, pair]);
  useIsomorphicLayoutEffect(() => {
    const parent = figureRef.current?.parentElement;
    if (!parent) return;
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    return () => observer.disconnect();
  }, [measure]);
  return { figureRef, max, measure };
}

/** A fade over the right edge; with the partly cut column it shows there is more. (The left edge
 *  has none: it would dim the pinned first column's words.) */
function EdgeFade({ shown }: { shown: boolean }) {
  return (
    <div
      aria-hidden
      data-fade="right"
      data-shown={shown ? "true" : "false"}
      className={cn(
        "pointer-events-none absolute inset-y-0 right-0 z-[2] w-8 bg-gradient-to-l from-[color:var(--figure-surface)] to-transparent transition-opacity",
        shown ? "opacity-100" : "opacity-0"
      )}
    />
  );
}

/** Above a table too wide for its frame: how to see the rest, with an arrow to each side that hides some.
 *  At the last column it points back, so the table never jumps under the finger. */
function SwipeLine({ left, right }: { left: boolean; right: boolean }) {
  const line = (verb: string) =>
    `${left || !right ? "← " : ""}${verb} for more columns${right ? " →" : ""}`;
  return (
    <p
      aria-hidden
      data-swipe-line=""
      className="mt-4 w-full pb-2 text-center text-sm font-semibold text-[color:var(--figure-ink-muted)] [[data-figure-stack]>&]:!-mb-4 [[data-figure-stack]>&]:mt-0"
    >
      <span className="[@media(pointer:fine)]:hidden">{line("Swipe")}</span>
      <span className="hidden [@media(pointer:fine)]:inline">{line("Scroll sideways")}</span>
    </p>
  );
}

function renderText(text: string, renderMath: boolean): ReactNode {
  const words = plainWords(text) && plainWords(displayProse(text));
  if (!words) return renderMath ? <MathText text={text} wholeWords /> : displayProse(text);
  return (
    <span>
      {words.map((w, i) =>
        /^\s+$/.test(w) ? (
          " "
        ) : (
          // "Transportation/warehousing" may go on under its slash: the names of the rows would
          // leave no room for the numbers beside them
          <Fragment key={i}>
            {(w.length > 14 ? w.split(/(?<=\p{L}\/)(?=\p{L})/u) : [w]).map((piece, n) => (
              <Fragment key={n}>
                {n > 0 && <wbr />}
                <span className="whitespace-nowrap">{piece}</span>
              </Fragment>
            ))}
          </Fragment>
        )
      )}
    </span>
  );
}

function renderNumber(cell: TableCell, layout: { intEm: number; fracEm: number }) {
  return (
    <span className="inline-block whitespace-nowrap tabular-nums">
      <span
        data-int=""
        className="inline-block text-right"
        style={{ minWidth: `${layout.intEm}em` }}
      >
        {cell.int}
      </span>
      <span
        data-frac=""
        className="inline-block text-left"
        style={{ minWidth: `${layout.fracEm}em` }}
      >
        {cell.frac}
      </span>
    </span>
  );
}

export default function TableView({
  spec,
  renderMath = true,
  ariaLabel,
  className,
  actionRoom = false,
  pair = false,
  children,
}: {
  spec: FigureSpec;
  /** Pass `false` to show cell text as is, without typesetting math. */
  renderMath?: boolean;
  /** Names the figure; distinguishes tables shown as separate answer choices. */
  ariaLabel?: string;
  className?: string;
  /** Keeps room in the top-right corner for the calculator's table button (c-transfer TR-93). */
  actionRoom?: boolean;
  /** One of two tables that stand side by side where both fit (TABLE_PAIR). */
  pair?: boolean;
  /** Rendered just after the table's frame (the calculator's table button). */
  children?: ReactNode;
}) {
  const table = layoutTable(spec);
  const { header, groups, rows, columnCount, decimal } = table;
  const title = useTitleWidth(actionRoom, pair);
  const { frameRef, thumbRef, left, right, view, update } = useScrollEdges(
    title.figureRef,
    title.measure
  );
  const name = ariaLabel ?? table.title ?? "Question data table";
  // The title and note stay in view while the table scrolls: pinned to the frame's width.
  const inView = "sticky left-0 block px-4";
  // Column rules: the first column is pinned while the table scrolls and carries the
  // rule on its right edge; every column after the second has a rule on its left.
  const columnRule = (ci: number) =>
    ci === 0
      ? cn("sticky left-0 z-[1]", SURFACE, columnCount > 1 && "border-r")
      : ci >= 2 && "border-l";
  const lastRow = rows.length - 1;
  // TR-93: the top row's last cell (or the title) keeps 40px on its right for the table button,
  // so the button never covers a heading or a value.
  const roomRow =
    !actionRoom || table.title ? null : groups ? "groups" : header ? "header" : "body";
  // A heading keeps the room on both sides, so it stays centered over its column (founder,
  // 2026-12-20: "y" and "Frequency" sat left of center).
  const room = (row: typeof roomRow, ci: number, count: number) =>
    roomRow === row &&
    ci === count - 1 &&
    (row === "body"
      ? "pr-10"
      : "px-[var(--table-corner,2.5rem)] pt-[var(--table-corner-top,0.625rem)]");

  const bodyCell = (cell: TableCell, ri: number, ci: number, row: readonly TableCell[]) => {
    const layout = decimal[ci];
    const content =
      cell.align === "decimal" && layout
        ? renderNumber(cell, layout)
        : renderText(cell.text, renderMath);
    const props = {
      "data-align": cell.align,
      className: cn(
        CELL,
        "font-normal",
        ALIGN[cell.align],
        (ri < lastRow || table.note) && "border-b",
        columnRule(ci),
        ri === 0 && room("body", ci, row.length)
      ),
    };
    return table.rowHeaders && ci === 0 ? (
      <th key={ci} scope="row" {...props}>
        {content}
      </th>
    ) : (
      <td key={ci} {...props}>
        {content}
      </td>
    );
  };

  // The first column each merged heading covers.
  const groupStarts = (groups ?? []).map((_, i) =>
    groups!.slice(0, i).reduce((sum, g) => sum + g.span, 0)
  );
  const wide = view > 0;
  return (
    <>
      {wide && <SwipeLine left={left} right={right} />}
      <figure
        ref={title.figureRef}
        data-scrolled={left ? "" : undefined}
        aria-label={ariaLabel ?? (table.title ? undefined : "Question data table")}
        className={cn(
          "themed-question-figure themed-question-table my-4 inline-block min-w-0 max-w-full overflow-hidden rounded-lg border",
          actionRoom && "relative",
          RULE,
          SURFACE,
          className,
          wide && "mt-0"
        )}
      >
        <div className="relative">
          <div
            ref={frameRef}
            onScroll={update}
            tabIndex={0}
            role="region"
            aria-label={`${name}, scrollable table`}
            className="max-w-full overflow-x-auto overscroll-x-contain [-webkit-overflow-scrolling:touch] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--figure-highlight)] [@media(pointer:coarse)]:[scrollbar-width:none]"
          >
            {/* border-separate: each cell owns its rules, so the pinned column keeps them. */}
            <table className="w-full border-separate border-spacing-0">
              {table.title && (
                <caption className={cn(CAPTION, "caption-top border-b text-center font-semibold")}>
                  <span data-in-view="" className={cn(inView, actionRoom && "pr-10")}>
                    <span
                      data-table-title=""
                      className="mx-auto block w-max"
                      style={title.max !== null ? { maxWidth: `${title.max}px` } : undefined}
                    >
                      {renderText(table.title, renderMath)}
                    </span>
                  </span>
                </caption>
              )}
              {(header || groups) && (
                <thead>
                  {groups && (
                    <tr>
                      {groups.map((group, i) => {
                        const start = groupStarts[i];
                        const rule = group.span === 1 || start > 0 ? columnRule(start) : undefined;
                        const end = room("groups", i, groups.length);
                        if (!group.label)
                          return (
                            // nothing to center here: only the button's own room
                            <td
                              key={i}
                              colSpan={group.span}
                              className={cn(CELL, rule, end && "pl-0 pr-10")}
                            />
                          );
                        return (
                          <th
                            key={i}
                            scope="colgroup"
                            colSpan={group.span}
                            className={cn(HEAD, rule, end)}
                          >
                            {renderText(group.label, renderMath)}
                          </th>
                        );
                      })}
                    </tr>
                  )}
                  {header && (
                    <tr>
                      {header.map((h, i) =>
                        i === 0 && table.blankCorner ? (
                          // A two-way table's blank corner keeps its rules but is not a heading.
                          <td key={i} data-table-corner="" className={cn(HEAD, columnRule(0))} />
                        ) : (
                          <th
                            key={i}
                            scope="col"
                            data-table-corner-heading={
                              roomRow === "header" && i === header.length - 1 ? "" : undefined
                            }
                            className={cn(HEAD, columnRule(i), room("header", i, header.length))}
                          >
                            {renderText(h.text, renderMath)}
                          </th>
                        )
                      )}
                    </tr>
                  )}
                </thead>
              )}
              <tbody>
                {rows.map((row, ri) => (
                  <tr key={ri}>{row.map((cell, ci) => bodyCell(cell, ri, ci, row))}</tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td
                      colSpan={columnCount}
                      data-table-empty=""
                      className={cn(
                        CELL,
                        "text-center italic text-[color:var(--figure-ink-muted)]"
                      )}
                    >
                      No data
                    </td>
                  </tr>
                )}
              </tbody>
              {table.note && (
                <tfoot>
                  <tr>
                    <td
                      colSpan={columnCount}
                      className={cn(
                        "py-3 text-center text-sm italic text-[color:var(--figure-ink-muted)]",
                        WORD_WRAP
                      )}
                    >
                      <span data-in-view="" className={inView}>
                        {renderText(table.note, renderMath)}
                      </span>
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          <EdgeFade shown={right} />
        </div>
        {/* The swipe bar, on touch screens; a mouse has the frame's own scroll bar. */}
        <div
          aria-hidden
          data-swipe-bar=""
          className={cn(
            "relative h-1.5 border-t bg-[color:var(--figure-grid)]",
            RULE,
            wide ? "[@media(pointer:fine)]:hidden" : "hidden"
          )}
        >
          <div
            ref={thumbRef}
            className="absolute inset-y-0 rounded-full bg-[color:var(--figure-ink-muted)]"
          />
        </div>
        {children}
      </figure>
    </>
  );
}
