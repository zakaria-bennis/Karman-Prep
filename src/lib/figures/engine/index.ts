// ============================================================
// The figure engine's front door: one FigureSpec in, one Scene out.
// buildScene dispatches on spec.type to the builder for that type. Tables
// are native HTML (TableView) and never a Scene, so a table spec throws.
// ============================================================

import { buildChart } from "./charts";
import { buildGeometry2d } from "./geometry2d";
import { buildPlane } from "./plane";
import type { Box } from "./plane-axes";
import type { ScaleOptions, Scene } from "./scene";
import { HOUSE } from "./house";
import { buildSolid3d } from "./solid3d";
import type { FigureSpec } from "./spec";
import { CHART_TYPES, defaultBoxForType } from "./spec-types";

export type { Box } from "./plane-axes";

const CHARTS: readonly string[] = CHART_TYPES;

/**
 * The Scene of a drawn FigureSpec in `box`. Throws for `type: table`, which TableView draws.
 * `opts.scale` draws a shape or solid at a given px per world unit (figure choices).
 */
export function buildScene(spec: FigureSpec, box: Box, opts: ScaleOptions = {}): Scene {
  switch (spec.type) {
    case "plane":
      return buildPlane(spec, box);
    case "geometry2d":
      return buildGeometry2d(spec, box, opts);
    case "solid3d":
      return buildSolid3d(spec, box, opts);
    case "table":
      throw new Error("buildScene: a table spec is HTML, not a Scene; render it with TableView");
    default:
      if (CHARTS.includes(spec.type)) return buildChart(spec, box);
      throw new Error(`buildScene: no builder for figure type "${spec.type}"`);
  }
}

/** The box a figure is laid out in before it scales to its container (defaultBoxForType). */
export function defaultBox(spec: FigureSpec): Box {
  return defaultBoxForType(spec.type);
}

/** The least a figure may shrink from its default box: the house font stays at least minFontOnScreen px. */
export const MIN_FIGURE_SCALE = HOUSE.minFontOnScreen / HOUSE.font;

/**
 * The box a figure is laid out in when its container is `width` px wide. The
 * default box when it would show at MIN_FIGURE_SCALE or more. In a narrower
 * container (a phone, or one column of the tablet's split view) the figure is
 * laid out at the container's own width, so one unit is one pixel and labels
 * keep the house font size: relative to its text the figure grows taller
 * rather than shrinking its text (spec §2 Devices). The default aspect is
 * kept, so a plane's units stay square and its circles round.
 *
 * A drawn shape is different: its labels must fit inside it, and one pixel a unit left a phone
 * 320 px wide with a shape too small to hold them (460 live figures lost a label or drew it outside
 * its angle). It keeps its default height and is laid out as wide as its text can bear, at
 * minFontOnScreen.
 */
export function boxForWidth(spec: FigureSpec, width?: number | null): Box {
  const box = defaultBox(spec);
  const fitted = fitBox(box, width);
  if (spec.type !== "geometry2d" || fitted === box) return fitted;
  return { width: Math.floor(width! / MIN_FIGURE_SCALE), height: box.height };
}

/** `box`, or in a container too narrow for it a box at the container's width (see boxForWidth). */
export function fitBox(box: Box, width?: number | null): Box {
  if (!width || !(width > 0) || width >= box.width * MIN_FIGURE_SCALE) return box;
  const w = Math.floor(width);
  return { width: w, height: Math.round((box.height * w) / box.width) };
}
