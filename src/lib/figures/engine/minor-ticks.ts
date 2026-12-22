/** The short, unlabelled ticks between an axis's numbers (plane-axes.ts). */
import { HOUSE } from "./house";
import type { SceneItem } from "./scene";
import { tickValues } from "./ticks";

const EPS = 1e-9;

/**
 * Unlabelled tick marks every `step` along `range` (counted from `origin`), shorter
 * than a labelled tick (HOUSE.minorTickLength): none where a labelled tick (every
 * `labelled`) or the other axis (`cross`) already is. `path` draws one across the
 * axis at a value.
 */
export function minorTicks(
  range: [number, number],
  step: number | undefined,
  labelled: number,
  origin: number,
  cross: number,
  path: (v: number, half: number) => string
): SceneItem[] {
  if (!step) return [];
  const onLabel = (v: number) => {
    if (!labelled) return false;
    const k = (v - origin) / labelled;
    return Math.abs(k - Math.round(k)) < 1e-6;
  };
  return tickValues(range[0], range[1], step, origin)
    .filter((v) => !onLabel(v) && Math.abs(v - cross) > EPS)
    .map((v) => ({
      t: "path",
      d: path(v, HOUSE.minorTickLength / 2),
      role: "ink",
      weight: "line",
    }));
}
