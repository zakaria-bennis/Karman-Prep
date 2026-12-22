/**
 * What the founder's standard asks of every drawn figure (docs/design/question-display-standard.md),
 * checked on the drawing itself at the sizes a student sees it (FIGURE_WIDTHS). Used by the
 * question check (src/lib/question-bank/display-check.ts), on the whole live bank and before a
 * question goes live. It adds to the figure checks (checks.ts):
 *
 * - crossed_text: a line or curve runs through any text, tick numbers and axis names included
 *   (checks.ts tests only the labels a spec names);
 * - look_alike: two series of a chart that differ by nothing but a shade;
 * - oval_circle: a circle on a grid whose boxes are not square;
 * - region: a shaded region on the wrong side, or an edge drawn the wrong way (region-check.ts).
 */
import { drawingIssues, edges, overlaps } from "./checks";
import { choiceFrameIssues, choiceScenes, choiceSpecs } from "./choices";
import { boxForWidth, buildScene, type Box } from "./index";
import { HOUSE } from "./house";
import { numberBox, pathSegments, segHitsRect } from "./labels";
import { drawsCircle, planeAxesBox, planeFrame } from "./plane";
import { planeAxes } from "./plane-axes";
import { checkRegions } from "./region-check";
import type { Scene, SceneItem } from "./scene";
import { parseFigureSpecs, type FigureSpec } from "./spec";

export type DisplayProblem = {
  code: string;
  detail: string;
  /** The screens it shows on. */
  at?: ScreenName[];
};

/** A figure's width (px), measured on the quiz screen: a laptop 1440 wide, a phone 390 wide, and
 *  the narrowest phones (320: an old iPhone SE, or a newer one with its display zoomed). */
export const FIGURE_WIDTHS = { laptop: 570, phone: 344, "small phone": 274 } as const;
export type ScreenName = keyof typeof FIGURE_WIDTHS;
const SCREENS = Object.keys(FIGURE_WIDTHS) as ScreenName[];

/** Cosmetic only: the builder left out some tick numbers that would not fit. */
const COSMETIC = new Set(["crowded_ticks"]);
/** A text box is shrunk by this (px) first: touching a line is not being crossed by it. */
const TOUCH = 2;

/** Texts a line or curve runs through. The figure's grid and its fills are no lines. */
export function crossedTexts(scene: Scene): DisplayProblem[] {
  const lines = scene.items.flatMap((i) =>
    i.t === "path" && i.weight !== "grid" && i.stroke !== false
      ? pathSegments(i.d).map((s) => ({ s, partId: i.partId }))
      : []
  );
  const out: DisplayProblem[] = [];
  for (const t of scene.items) {
    if (t.t !== "text" || t.rotate || !t.text.trim()) continue;
    // A number by its own digits, with half a graph's width around them; any other text by its
    // roomier box, less TOUCH.
    const g = /^(O|[\d.,\u2212-]+)$/.test(t.text) ? -HOUSE.graph / 2 : TOUCH;
    const [l, r, top, bottom] = numberBox(t);
    if (r - l <= 2 * g) continue;
    const hit = lines.find((x) => segHitsRect(x.s, [l + g, r - g, top + g, bottom - g]));
    if (hit)
      out.push({
        code: "crossed_text",
        detail: `"${t.text}" is crossed by ${hit.partId ? `"${hit.partId}"` : "a line"}`,
      });
  }
  return out;
}

/** How a legend's swatch reads at a glance: its pattern, or its color; never its shade alone. */
function look(item: SceneItem): string {
  if (item.t === "rect") return item.pattern ?? (item.fill === "highlight" ? "blue" : "gray");
  if (item.t === "path") return `${item.weight}/${item.role}/${item.fill ?? ""}/${shape(item.d)}`;
  return "";
}
/** A marker's shape without its place: its path commands. */
const shape = (d: string) => d.replace(/[^A-Za-z]/g, "");

/** Two series of one chart that look the same in its legend. */
export function lookAlikes(scene: Scene): DisplayProblem[] {
  const seen = new Map<string, string>();
  const out: DisplayProblem[] = [];
  let swatch: string[] = [];
  for (const item of scene.items) {
    if (item.partId !== "legend") continue;
    if (item.t !== "text") {
      swatch.push(look(item));
      continue;
    }
    if (!swatch.length) continue; // a name's second line
    const key = swatch.join("+");
    swatch = [];
    const twin = seen.get(key);
    if (twin)
      out.push({ code: "look_alike", detail: `"${twin}" and "${item.text}" look the same` });
    else seen.set(key, item.text);
  }
  return out;
}

/** A circle drawn as an oval: one unit across is not as long as one unit up. */
export function ovalCircle(spec: FigureSpec, box: Box): DisplayProblem[] {
  if (spec.type !== "plane" || !drawsCircle(spec)) return [];
  const { map } = planeAxes(planeFrame(spec), planeAxesBox(spec, box));
  const across = Math.abs(map.px(1) - map.px(0));
  const up = Math.abs(map.py(1) - map.py(0));
  return Math.abs(across / up - 1) > 0.02
    ? [
        {
          code: "oval_circle",
          detail: `a circle is ${(across / up).toFixed(2)} times as wide as tall`,
        },
      ]
    : [];
}

function regions(spec: FigureSpec, solutions: boolean): DisplayProblem[] {
  if (spec.type !== "plane" || !spec.parts.some((p) => p.kind === "region")) return [];
  return checkRegions(spec, solutions).map((p) => ({
    code: "region",
    detail: `region "${p.partId}": ${p.problem}`,
  }));
}

/** The same problem at both sizes is one problem. */
function merge(found: DisplayProblem[]): DisplayProblem[] {
  const out: DisplayProblem[] = [];
  for (const p of found) {
    const same = out.find((o) => o.code === p.code && o.detail === p.detail);
    if (!same) out.push({ ...p, ...(p.at ? { at: [...p.at] } : {}) });
    else if (p.at) same.at = [...new Set([...(same.at ?? []), ...p.at])];
  }
  return out;
}

/**
 * Everything wrong with a stored figure_spec as students see it. `solutions`: the question says the
 * shaded region shows an inequality's solutions, so a strict edge must be dashed.
 */
export function figureProblems(input: unknown, solutions = false): DisplayProblem[] {
  const parsed = parseFigureSpecs(input);
  if (!parsed.ok) return [{ code: "not_drawn", detail: parsed.errors.join("; ") }];
  const found: DisplayProblem[] = [];
  parsed.specs.forEach((spec, i) => {
    const where = parsed.specs.length > 1 ? `figure ${i + 1}: ` : "";
    const add = (p: DisplayProblem) => found.push({ ...p, detail: where + p.detail });
    if (spec.type === "table") return; // HTML: the screen check measures it
    regions(spec, solutions).forEach(add);
    for (const at of SCREENS) {
      const box = boxForWidth(spec, FIGURE_WIDTHS[at]);
      let scene: Scene;
      try {
        scene = buildScene(spec, box);
      } catch (error) {
        add({ code: "not_drawn", detail: error instanceof Error ? error.message : String(error) });
        return;
      }
      const own: DisplayProblem[] = [
        ...drawingIssues(spec, scene, box)
          .filter((x) => !COSMETIC.has(x.code))
          .map(({ code, detail }) => ({ code, detail })),
        ...crossedTexts(scene),
        ...lookAlikes(scene),
        ...ovalCircle(spec, box),
      ];
      own.forEach((p) => add({ ...p, at: [at] }));
    }
  });
  return merge(found);
}

/** Everything wrong with a question's graph answers, drawn as the set they are. */
export function figureChoiceProblems(inputs: unknown[], solutions = false): DisplayProblem[] {
  const drawnSpecs = inputs.map(choiceSpecs);
  if (drawnSpecs.every((s) => s === null)) return [];
  const found: DisplayProblem[] = choiceFrameIssues(inputs).map(({ code, detail }) => ({
    code,
    detail,
  }));
  choiceScenes(inputs).forEach((scenes, i) => {
    const letter = "ABCD"[i] ?? String(i + 1);
    const add = (p: DisplayProblem) =>
      found.push({ ...p, detail: `choice ${letter}: ${p.detail}` });
    if (!scenes) {
      add({ code: "not_drawn", detail: "its graph is not drawn beside the others" });
      return;
    }
    for (const spec of drawnSpecs[i] ?? []) regions(spec, solutions).forEach(add);
    for (const scene of scenes) {
      [...edges(scene), ...overlaps(scene)].forEach(({ code, detail }) => add({ code, detail }));
      crossedTexts(scene).forEach(add);
      lookAlikes(scene).forEach(add);
    }
  });
  return merge(found);
}
