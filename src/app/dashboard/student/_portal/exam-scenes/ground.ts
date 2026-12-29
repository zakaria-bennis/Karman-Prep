// The ground an outdoor scene stands on: one of the site's own places (public/places), cut to a wide strip for the
// card with its sky taken out (scripts/dev/exam-scenes/plates.py), so a scene draws its own sky behind it.
import type { Stage } from "./stage";

export interface Ground {
  /** The scene's folder in public/exam-scenes. */
  id: string;
  /** The strip's width over its height. */
  shape: number;
  /** Where the horizon stands in it, from its foot, 0 to 1. */
  shore: number;
  /** Which part across a narrow card looks at (its middle), 0 to 1. */
  middle: number;
  /** On a wide card the land stands this much lower than in the picture, so the sky has room (1: as it is). */
  lower: number;
  /** How much of the card lies under the horizon at most. */
  under: number;
}

export interface View {
  /** Which part of the picture the card shows: left, foot, wide, tall. */
  crop: [number, number, number, number];
  lower: number;
}

/** Half a place's picture as a slope: its camera sees 33 degrees to each side. */
const HALF = Math.tan((33 * Math.PI) / 180);

/** A wide card has all of the picture's width; a narrow one has all of its height, and looks at its middle. */
export function viewOf(ground: Ground, shape: number): View {
  const wide = Math.min(1, shape / ground.shape);
  const lower = Math.max(ground.lower, Math.min(1, ground.shape / shape));
  const tall = Math.min(1, (wide * ground.shape) / shape / lower);
  return {
    crop: [
      Math.min(1 - wide, Math.max(0, ground.middle - wide / 2)),
      Math.min(1 - tall, Math.max(0, ground.shore - ground.under * tall)),
      wide,
      tall,
    ],
    lower,
  };
}

/** How high the card's top is over the horizon, as a slope. */
export const skyTopOf = (ground: Ground, { crop, lower }: View): number =>
  ((crop[1] + crop[3] - ground.shore) * 2 * HALF * lower) / ground.shape;

/** The cut picture; its alpha is 0 where the sky was. A small card loads the small one. */
export const loadGround = (stage: Stage, ground: Ground, light: "night" | "day") =>
  stage.picture(
    `/exam-scenes/${ground.id}/${light}${stage.canvas.width > 1300 ? "" : "-small"}.webp`
  );

/** Uniforms and helpers for the scene's shaders (give them `...view`): `plateAt(uv)` is the point of the picture
 *  under a point of the card, `look(at)` the direction it is seen in (sideways, up) as slopes from the horizon,
 *  `mirrored(at)` what still water at that point shows. */
export const groundShader = (ground: Ground) => `
uniform vec4 crop; uniform float lower;
const float SHORE = ${ground.shore.toFixed(4)};
const vec2 SLOPE = vec2(${(2 * HALF).toFixed(5)}, ${((2 * HALF) / ground.shape).toFixed(5)});
vec2 plateAt(vec2 uv){ return crop.xy + uv * crop.zw; }
vec2 look(vec2 at){ return (at - vec2(0.5, SHORE)) * SLOPE * vec2(1.0, lower); }
vec2 mirrored(vec2 at){ return vec2(at.x, 2.0 * SHORE - at.y); }
`;
