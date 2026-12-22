"use client";

// ============================================================
// SpecFigure: a question's figure_spec drawn with the figure engine. A drawn
// type renders as FigureView(buildScene(...)), a table as SpecTable
// (TableView, plus the calculator's table button on Math surfaces). A figure_spec that is a list draws each figure as its own
// figure, each with its own title, note and accessible description. Two
// graphs (charts or coordinate planes) sit side by side, each half as wide, wherever both fit at
// PAIR_MIN_WIDTH or more (founder, 2026-12-09: "I should be able to see
// dataset A and dataset B together... cutting that width in half"); on a
// narrower screen, and for drawn shapes, the figures stack top to bottom with
// even spacing. Two tables stay two tables, side by side where both fit
// (TABLE_PAIR, founder 2026-12-16). An invalid
// spec (any figure of a list) is never drawn in part: it logs one error and
// the stored older figure (src or svg) shows instead, or nothing when there
// is none (drawnFigure makes the same choice).
//
// Part of the lazy engine chunk (engine-views.ts); FigureFrame loads it.
// ============================================================

import { useEffect, useMemo } from "react";
import { boxForWidth, buildScene, type Box } from "@/lib/figures/engine/index";
import type { Scene } from "@/lib/figures/engine/scene";
import { parseFigureSpecs, type FigureSpec } from "@/lib/figures/engine/spec";
import { CHART_TYPES } from "@/lib/figures/engine/spec-types";
import { logInvalidSpec } from "@/lib/figures/invalid-spec-log";
import { cn } from "@/lib/utils";
import FigureView from "./FigureView";
import StoredFigure, { FIGURE_FRAME, type StoredFigureProps } from "./StoredFigure";
import { SpecTable, tableItemIds, tableLabels } from "./TableFigure";
import { TABLE_OF_PAIR, TABLE_PAIR } from "./TableView";
import { useMeasuredWidth } from "./useMeasuredWidth";

export type SpecFigureProps = StoredFigureProps & {
  /** The question's figure_spec, unvalidated as stored. */
  spec: unknown;
  /** Math surfaces: a table spec gets the calculator's table transfer control. */
  calculator?: boolean;
};

type Drawing = { table: FigureSpec } | { scene: Scene };
type SpecDrawing = { figures: Drawing[]; pair: boolean } | { error: string };

/**
 * The spec's figures drawn for a container `width` px wide (boxForWidth); default boxes before it
 * is measured. `pair`: two graphs side by side, each laid out at its column's width (pairBox).
 */
function drawSpec(input: unknown, width: number | null, listWidth: number | null): SpecDrawing {
  const parsed = parseFigureSpecs(input);
  if (!parsed.ok) return { error: parsed.errors.join("; ") };
  const pair = sideBySide(
    parsed.specs.map((s) => s.type),
    listWidth
  );
  try {
    return {
      pair,
      figures: parsed.specs.map((spec) =>
        spec.type === "table"
          ? { table: spec }
          : {
              scene: buildScene(spec, pair ? pairBox(spec, width) : boxForWidth(spec, width)),
            }
      ),
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

/** Several figures: one column, top to bottom, the frames' own margins dropped for one even gap. */
const STACK = "my-4 flex flex-col gap-4";
/** Two graphs: two equal columns, with the stack's gap between them. */
const PAIR = "my-4 grid grid-cols-2 items-start gap-4";
/**
 * The least width of one graph of a pair, in px. A chart is laid out at its own width below 480
 * (fitBox), so its house font is its size on screen at any width; at 200 a histogram still keeps
 * a label on every tick. An iPad held sideways gives the left pane's figure about 460 px, two
 * columns of about 222 (a minimum of 240 stacked them there).
 */
export const PAIR_MIN_WIDTH = 200;
/** The gap between the two graphs of a pair (gap-4), counted in the room they need. */
const PAIR_GAP = 16;

/** A table and a graph: one row (founder, 2026-12-20: render the table and the graph side by
 *  side), the two the same height (round 2: the graph a little smaller, the table larger, until
 *  their tops and bottoms match). The graph takes 60% of the row; the table fills the rest and is
 *  stretched to the graph's height, its rows sharing the height. */
const TABLE_GRAPH = "my-4 flex flex-row items-stretch gap-4";
const TABLE_IN_ROW = "my-0 block min-w-0 flex-1 [&>div]:h-full [&>div>div]:h-full [&_table]:h-full";
const GRAPH_IN_ROW = "my-0 flex min-w-0 flex-none basis-[60%] items-center";
/** The least room (px) a table and a graph share a row in; narrower, they stack. */
const TABLE_GRAPH_MIN = 480;

/** The graphs that pair (charts and coordinate planes); two drawn shapes pair with each other (sideBySide), and two tables have their own row (TABLE_PAIR). */
const PAIRED: readonly string[] = [...CHART_TYPES, "plane"];

/**
 * A chart in a pair is at least this tall (px), so a half-width histogram keeps a label on every
 * y tick rather than every other one (at 292 px wide its own aspect left 195 px, and the
 * frequencies 2, 6 and 10 were dropped). A plane keeps its aspect: its units stay square.
 */
export const PAIR_MIN_HEIGHT = 240;

/** The box one graph of a pair is laid out in, in a column `width` px wide. */
export function pairBox(spec: FigureSpec, width: number | null): Box {
  const box = boxForWidth(spec, width);
  if (spec.type === "plane" || spec.type === "geometry2d") return box;
  return { width: box.width, height: Math.max(box.height, PAIR_MIN_HEIGHT) };
}

/** Two graphs side by side, when a `width` px container fits both (types in list order). */
export function sideBySide(types: string[], width: number | null): boolean {
  return (
    types.length === 2 &&
    // two graphs, or two drawn shapes (founder, 2026-12-20: two triangles side by side)
    (types.every((t) => PAIRED.includes(t)) || types.every((t) => t === "geometry2d")) &&
    width !== null &&
    width >= 2 * PAIR_MIN_WIDTH + PAIR_GAP
  );
}

export default function SpecFigure({
  spec,
  alt,
  calculator = false,
  maxHeightClass,
  className,
  src,
  svg,
}: SpecFigureProps) {
  // The figure's content width, so a narrow screen lays it out at its own size (text ≥ 12px).
  // A callback ref: the <figure> mounts only for a drawn spec, so a table spec that becomes a
  // drawn one is still measured.
  const [frame, width] = useMeasuredWidth<HTMLElement>();
  // The width of a list's own box: whether two graphs fit side by side.
  const [stack, stackWidth] = useMeasuredWidth<HTMLDivElement>();
  const drawing = useMemo(() => drawSpec(spec, width, stackWidth), [spec, width, stackWidth]);
  const error = "error" in drawing ? drawing.error : null;
  const fallback = !!(src || svg);
  useEffect(() => {
    if (error) logInvalidSpec(error, fallback);
  }, [error, fallback]);
  if ("error" in drawing)
    return fallback ? (
      <StoredFigure
        src={src}
        svg={svg}
        alt={alt}
        maxHeightClass={maxHeightClass}
        className={className}
      />
    ) : null;
  const { figures, pair } = drawing;
  const many = figures.length > 1;
  // Every frame in a stack (or a pair) is as wide, so the first drawn figure's width serves them all.
  const measured = figures.findIndex((f) => "scene" in f);
  // Every table gets its own table button (c-transfer TR-91): "table", "table:2", … in order.
  const tables = figures.flatMap((f) => ("table" in f ? [f.table] : []));
  const bothTables = figures.length === 2 && tables.length === 2;
  const tableGraph =
    figures.length === 2 &&
    tables.length === 1 &&
    stackWidth !== null &&
    stackWidth >= TABLE_GRAPH_MIN;
  const ids = tableItemIds(tables.length);
  const labels = tableLabels(tables);
  const one = (figure: Drawing, key: number) => {
    if ("table" in figure)
      return (
        <SpecTable
          key={key}
          spec={figure.table}
          calculator={calculator}
          calculatorItemId={ids[tables.indexOf(figure.table)] ?? undefined}
          calculatorLabel={labels[tables.indexOf(figure.table)]}
          pair={bothTables}
          className={
            bothTables
              ? TABLE_OF_PAIR
              : tableGraph
                ? TABLE_IN_ROW
                : many
                  ? "my-0 self-start"
                  : className
          }
        />
      );
    // The description generated from the spec's named parts names what is actually drawn.
    const description = figure.scene.description || alt;
    return (
      <figure
        key={key}
        ref={key === measured ? frame : undefined}
        className={cn(FIGURE_FRAME, many ? "my-0" : className, tableGraph && GRAPH_IN_ROW)}
      >
        <FigureView
          scene={{ ...figure.scene, description }}
          className={cn("mx-auto block h-auto w-full max-w-full", maxHeightClass)}
        />
      </figure>
    );
  };
  if (!many) return one(figures[0], 0);
  return (
    <div
      ref={stack}
      data-figure-stack={pair ? "pair" : bothTables ? "tables" : tableGraph ? "table-graph" : ""}
      className={cn(
        pair ? PAIR : bothTables ? TABLE_PAIR : tableGraph ? TABLE_GRAPH : STACK,
        className
      )}
    >
      {figures.map(one)}
    </div>
  );
}
