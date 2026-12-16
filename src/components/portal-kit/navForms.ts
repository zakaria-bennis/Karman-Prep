// The portals' menus before the screen is known (the student's, parent's, tutor's, admin's and
// school's). The server cannot know the screen, so until `useRailNow` knows it (null) a portal draws
// its menu in both forms, the desktop rail's list and the phone bar's, each `data-form`, and the
// screen's own width shows one (shell.module.css); the other is display: none, so it is neither seen,
// read out nor reached with Tab. Every place in them is CSS: the bar's cells are equal shares of
// it, the rail's rows are one --cell and a 4px gap apart, and each lens sits under its own form's lit
// item. Once the screen is known only its form is drawn, the same list with the same keys, so nothing
// is drawn again and nothing moves.
import type { MotionValue } from "framer-motion";

export type NavForm = "rail" | "bar";

/** The forms to draw: both while the screen is not known, then the screen's own. */
export const formsFor = (railNow: boolean | null): NavForm[] =>
  railNow === null ? ["rail", "bar"] : railNow ? ["rail"] : ["bar"];

/** A place along the bar as CSS: `k` of its own widths from the bar's left end, `1/n` of it wide. */
export const cellCss = (k: number, n: number) => ({
  x: `${k * 100}%`,
  width: `${100 / Math.max(1, n)}%`,
});

/** The lens under item `at` of its form, placed by CSS alone (the rail's row, the bar's share). */
export const earlyLens = (form: NavForm, at: number, n: number) =>
  form === "rail"
    ? { x: 0, y: `calc(${Math.max(0, at)} * (var(--cell) + 4px))`, width: "100%" }
    : { ...cellCss(Math.max(0, at), n), y: 0 };

/** The lens: by CSS while its form is not measured (`early`), then carried by its springs (`y` on
 *  the rail; on the bar `left`, its left edge, and `w`). */
export const lensAt = (
  form: NavForm,
  at: number,
  n: number,
  early: boolean,
  { y, left, w }: { y: MotionValue<number>; left: MotionValue<number>; w: MotionValue<number> }
) =>
  early
    ? earlyLens(form, at, n)
    : form === "rail"
      ? { x: 0, y, width: "100%" }
      : { x: left, y: 0, width: w };
