/**
 * House style: the one set of sizes every figure uses, in SVG user units.
 * Specs never carry sizes; builders and FigureView read them from here.
 */
export const HOUSE = {
  line: 1.5,
  grid: 1,
  dashed: 1.25,
  dashPattern: "4 3",
  /** Dotted and dash-dot lines: the third and fourth series of a line chart. */
  dotted: 1.5,
  dotPattern: "0.5 3.5",
  dashdot: 1.25,
  dashDotPattern: "7 3 1 3",
  /** A striped bar (the second series of a grouped bar chart): line gap and line width. */
  hatchGap: 5,
  hatchWidth: 1.25,
  /**
   * The edge of a shaded region (an inequality's line), solid or dashed: bold, as the SAT draws
   * it, so the line between shaded and unshaded reads at a glance (founder, 2026-12-20: the
   * thin dashed edge was not visible on the shading).
   */
  edge: 3,
  /**
   * A graph on a coordinate plane (a line, a curve, a circle, a shape): bold, as Bluebook draws
   * it, so a line or a parabola reads as the graph and not as a thin wire or a short segment
   * (founder, 2026-12-20). Axes and grid stay thin.
   */
  graph: 3,
  edgeDashed: 3,
  edgeDashPattern: "9 6",
  /** Half the width of a line chart's series marker (triangle, square, circle, diamond). */
  markerSize: 4.5,
  font: 15,
  /** A point's coordinate label in an answer-choice graph: smaller than the tick numbers. */
  choicePointFont: 11,
  minFontOnScreen: 12,
  labelOffset: 6,
  arrowLength: 8,
  arrowWidth: 6,
  /** Axis ticks, and the arms of parallel chevrons. */
  tickLength: 6,
  /** Unlabelled (minor) axis ticks between the labelled ones. */
  minorTickLength: 4,
  /**
   * The ticks that mark equal (congruent) sides: 1.3 times tickLength, so they read
   * clearly on a side (founder, 2026-11-01). Axis ticks keep tickLength.
   */
  equalTickLength: 7.8,
  /** Spacing between repeated equal-side ticks: markGap scaled by the same 1.3. */
  equalTickGap: 5.2,
  /** Side of the square that marks a right angle. */
  rightAngleSide: 10,
  /** Radius of the innermost equal-angle arc. */
  angleArcRadius: 14,
  /** Spacing between repeated ticks, arcs or parallel chevrons in one mark. */
  markGap: 4,
  margin: 16,
  /** Radius of a plotted point's dot. */
  pointRadius: 3,
  /** Radius of a dot in a dot plot, and the clear space between stacked dots. */
  dotPlotRadius: 5,
  dotPlotGap: 2,
  /** Estimated text advance per character, as a fraction of the font size. */
  charWidthEm: 0.6,
  /** Snapping tolerance as a fraction of the figure's larger side. */
  snapTolerance: 0.02,
  /** Points sampled around every circle of a curved solid. */
  circleSamples: 64,
} as const;
