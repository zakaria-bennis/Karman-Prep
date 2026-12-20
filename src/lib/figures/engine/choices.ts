/**
 * Figure answer choices (figure engine spec §2). When a question's choices are
 * graphs, charts or shapes, each choice holds its own FigureSpec, and the four
 * are drawn in one frame (the same ranges and scale) at one size, so a student
 * compares the drawings and never the windows they were drawn in.
 *
 * A choice may hold one FigureSpec or an ordered list of them (choice_figure_spec);
 * a list draws as that choice's figures, stacked, every figure of the set in the one
 * shared frame or scale. A choice whose spec is a table is not drawn here:
 * withSpecTables (choice-routing.ts) hands it to the table-choice path (a radio
 * beside an HTML table) as choice_table_data.
 */
import { HOUSE } from "./house";
import { chartSpecFrame } from "./charts";
import { geometryDetail, solidDetail } from "./describe-detail";
import { buildScene } from "./index";
import { DEFAULT_PLANE_FRAME } from "./plane";
import type { Scene, SceneIssue } from "./scene";
import { parseFigureSpecs, type FigureSpec, type PlaneFrame } from "./spec";
import { CHOICE_BOX } from "./spec-types";

export { CHOICE_BOX };

/** The frame a plane or chart spec is drawn in, or null for shapes, solids and tables. */
function frameOf(spec: FigureSpec): PlaneFrame | null {
  if (spec.type === "plane") return spec.frame ?? DEFAULT_PLANE_FRAME;
  return chartSpecFrame(spec);
}

/** Plane and chart specs are drawn in a frame; shapes, solids and tables are not. */
export const isFramed = (spec: FigureSpec) =>
  spec.type !== "table" && spec.type !== "geometry2d" && spec.type !== "solid3d";

/** An axis letter ("x", "y", "t"): a longer name is a title and stays. */
const AXIS_LETTER = /^[a-zA-Z]$/;

/**
 * How every answer-choice graph is framed (founder, 2026-12-20): its axes run on past the last
 * tick with an arrow at each end, so they read as going on forever; no x or y letters (the
 * question names them, and in a small graph a curve runs through them); and one 0 where the
 * axes meet, never a second 0 crossed by an axis.
 */
export function choiceLook(frame: PlaneFrame): PlaneFrame {
  const look: PlaneFrame = { pointLabelSize: HOUSE.choicePointFont, ...frame, arrows: "both" };
  // Unset, an axis prints "x" or "y"; "" prints nothing. A longer name (a title) stays.
  if (!look.xLabel || AXIS_LETTER.test(look.xLabel.trim())) look.xLabel = "";
  if (!look.yLabel || AXIS_LETTER.test(look.yLabel.trim())) look.yLabel = "";
  if (look.originLabel === "both") look.originLabel = true;
  return look;
}

/** True when every framed choice keeps its own window (frame.ownScale on each). */
export function keepsOwnFrames(specs: FigureSpec[]): boolean {
  const frames = specs.map(frameOf).filter((f): f is PlaneFrame => f !== null);
  return frames.length > 0 && frames.every((f) => f.ownScale === true);
}

/**
 * One frame for all the choices: the union of their ranges. Steps, labels and
 * axis titles come from the first choice that sets them; bar categories from the
 * choice with the most. Throws when no spec is a plane or a chart.
 */
export function sharedFrame(specs: FigureSpec[]): PlaneFrame {
  const frames = specs.map(frameOf).filter((f): f is PlaneFrame => f !== null);
  if (frames.length === 0) throw new Error("sharedFrame: no plane or chart among the specs");
  const shared: PlaneFrame = { ...frames[0] };
  for (const key of [
    "step",
    "yStep",
    "labelStep",
    "yLabelStep",
    "xLabel",
    "yLabel",
    "grid",
    "originLabel",
  ] as const) {
    const set = frames.find((f) => f[key] !== undefined);
    if (set) (shared as Record<string, unknown>)[key] = set[key];
  }
  shared.x = [Math.min(...frames.map((f) => f.x[0])), Math.max(...frames.map((f) => f.x[1]))];
  shared.y = [Math.min(...frames.map((f) => f.y[0])), Math.max(...frames.map((f) => f.y[1]))];
  const categories = frames
    .map((f) => f.categories)
    .filter((c): c is string[] => !!c)
    .sort((a, b) => b.length - a.length)[0];
  if (categories) shared.categories = categories;
  return shared;
}

/**
 * The drawn figures of a stored choice_figure_spec (one FigureSpec or a list), or null
 * when it is missing or invalid, or holds a table (a choice is never drawn in part).
 */
export function choiceSpecs(input: unknown): FigureSpec[] | null {
  if (input === null || input === undefined) return null;
  const parsed = parseFigureSpecs(input);
  return parsed.ok && parsed.specs.every((s) => s.type !== "table") ? parsed.specs : null;
}

/** Every choice's figures in one list, with the choice each came from. */
function flatten(choices: unknown[]): { specs: (FigureSpec | null)[]; owner: number[] } {
  const specs: (FigureSpec | null)[] = [];
  const owner: number[] = [];
  choices.forEach((input, i) => {
    for (const spec of choiceSpecs(input) ?? [null]) {
      specs.push(spec);
      owner.push(i);
    }
  });
  return { specs, owner };
}

const SCALED = new Set(["geometry2d", "solid3d"]);

/** True when the spec stores samples made for its own frame (function and region parts). */
const hasSamples = (spec: FigureSpec) =>
  spec.parts.some((p) => p.kind === "function" || p.kind === "region");

const sameRange = (a: [number, number], b: [number, number]) => a[0] === b[0] && a[1] === b[1];

/**
 * Issues that keep a choice set from being drawn: a choice whose function or
 * region samples were made for a frame other than the shared one. Its curves
 * and shading would stop short of the shared window (a region could look
 * bounded when it is not). scripts/figures/check-spec.ts stores every framed
 * choice in the shared frame, sampled there (sampleChoices); a set that was
 * not is refused. Charts and point-and-line planes store nothing frame-bound.
 */
export function choiceFrameIssues(choices: unknown[]): SceneIssue[] {
  const { specs: drawn, owner } = flatten(choices);
  const valid = drawn.filter((s): s is FigureSpec => s !== null);
  if (!valid.some((s) => frameOf(s) !== null) || keepsOwnFrames(valid)) return [];
  const shared = sharedFrame(valid);
  const issues: SceneIssue[] = [];
  drawn.forEach((spec, i) => {
    const own = spec && frameOf(spec);
    if (!spec || !own || !hasSamples(spec)) return;
    if (sameRange(own.x, shared.x) && sameRange(own.y, shared.y)) return;
    issues.push({
      code: "frame_mismatch",
      detail:
        `choice ${owner[i] + 1} was sampled in x [${own.x.join(", ")}], y [${own.y.join(", ")}], ` +
        `not the shared frame x [${shared.x.join(", ")}], y [${shared.y.join(", ")}]; ` +
        "run scripts/figures/check-spec.ts to sample every choice in the shared frame",
    });
  });
  return issues;
}

/** One scene per choice, or null; a builder throw draws nothing (the text shows instead). */
function tryBuild(spec: FigureSpec | null, scale?: number): Scene | null {
  if (!spec) return null;
  try {
    return buildScene(spec, CHOICE_BOX, scale === undefined ? {} : { scale });
  } catch {
    return null;
  }
}

/** A scene padded to `width` × `height`, its drawing centered in the larger box. */
export function padScene(scene: Scene, width: number, height: number): Scene {
  if (scene.width === width && scene.height === height) return scene;
  const [ox, oy] = scene.offset ?? [0, 0];
  return {
    ...scene,
    width,
    height,
    offset: [ox + (width - scene.width) / 2, oy + (height - scene.height) / 2],
  };
}

/** Descriptions that tell the choices apart: shapes and solids add vertices or dims on a tie. */
function distinguish(scenes: (Scene | null)[], specs: (FigureSpec | null)[]): (Scene | null)[] {
  const texts = scenes.filter((s): s is Scene => s !== null).map((s) => s.description);
  if (new Set(texts).size === texts.length) return scenes;
  return scenes.map((scene, i) => {
    const spec = specs[i];
    if (!scene || !spec) return scene;
    const detail =
      spec.type === "geometry2d"
        ? geometryDetail(spec)
        : spec.type === "solid3d"
          ? solidDetail(spec)
          : "";
    if (!detail) return scene;
    return { ...scene, description: `${scene.description.replace(/\.$/, "")}, with ${detail}.` };
  });
}

/**
 * The Scenes of each choice, in order (one per figure the choice holds), all in
 * CHOICE_BOX at one size:
 * - planes and charts in one shared frame (sharedFrame);
 * - shapes and solids at one scale, the largest at which every one fits the box
 *   (each centered), so a figure twice as large in the spec is twice as large on screen;
 * - each padded to the largest scene (a chart's legend or title makes it taller), centered.
 * Null for a choice with no spec, an invalid spec, or a table; a choice with a figure
 * that cannot be built is null too (never drawn in part). Every choice is null (each
 * shows its text) when the set has a choiceFrameIssues issue.
 */
export function choiceScenes(choices: unknown[]): (Scene[] | null)[] {
  if (choiceFrameIssues(choices).length) return choices.map(() => null);
  const { specs: drawn, owner } = flatten(choices);
  const valid = drawn.filter((s): s is FigureSpec => s !== null);
  const framed = valid.some((s) => frameOf(s) !== null);
  const frame = framed && !keepsOwnFrames(valid) ? sharedFrame(valid) : null;
  const own = drawn.map((spec) => {
    const its = spec && frameOf(spec);
    // charts keep their own look; planes take the answer-choice look
    if (!spec || !its) return spec;
    const framed = frame ?? its;
    return { ...spec, frame: spec.type === "plane" ? choiceLook(framed) : framed } as FigureSpec;
  });
  let scenes = own.map((spec) => tryBuild(spec));
  // Each shape's own fit scale is the most it can take; the smallest of those fits them all.
  const fits = scenes.flatMap((scene, i) =>
    scene?.scale !== undefined && SCALED.has(own[i]!.type) ? [scene.scale] : []
  );
  if (fits.length > 1) {
    const scale = Math.min(...fits);
    scenes = scenes.map((scene, i) =>
      scene && SCALED.has(own[i]!.type) ? tryBuild(own[i], scale) : scene
    );
  }
  const height = Math.max(0, ...scenes.map((s) => s?.height ?? 0));
  const width = Math.max(0, ...scenes.map((s) => s?.width ?? 0));
  const padded = distinguish(
    scenes.map((s) => (s ? padScene(s, width, height) : s)),
    own
  );
  return choices.map((_, c) => {
    const mine = padded.filter((_, i) => owner[i] === c);
    return mine.every((s): s is Scene => s !== null) ? mine : null;
  });
}
