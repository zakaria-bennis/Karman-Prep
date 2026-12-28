// The frozen lake both halves of this scene stand on: the site's own place (public/places/frozen-lake), cut for
// the card with its sky taken out (scripts/dev/exam-scenes/northern-lights.py).
import type { Stage } from "../stage";

const FOLDER = "/exam-scenes/northern-lights";

/** The cut picture: its shape, where the far shore stands in it (from its foot), and half its width as a slope
 *  (the camera's half angle is 33 degrees), so a direction in the sky can be told for every point of it. */
const PLATE = { shape: 2560 / 656, shore: 0.183, half: Math.tan((33 * Math.PI) / 180) };

/** On a wide card the mountains stand this much lower than in the picture, so the sky has room. The sky keeps its
 *  true angles: the rainbow stays a circle. */
const LOWER = 0.64;

export interface View {
  /** Which part of the picture the card shows: left, foot, wide, tall. */
  crop: [number, number, number, number];
  lower: number;
}

/** A wide card has all of the picture's width; a narrow one has all of its height, and looks at the open sky
 *  between the mountains. */
export function viewFor(shape: number): View {
  const wide = Math.min(1, shape / PLATE.shape);
  const lower = Math.max(LOWER, Math.min(1, PLATE.shape / shape));
  const tall = Math.min(1, (wide * PLATE.shape) / shape / lower);
  // the ice keeps at most a fifth of the card
  return {
    crop: [
      Math.min(1 - wide, Math.max(0, 0.54 - wide / 2)),
      Math.max(0, PLATE.shore - 0.2 * tall),
      wide,
      tall,
    ],
    lower,
  };
}

/** How high the card's top is over the horizon, as a slope. */
export const skyTop = ({ crop, lower }: View): number =>
  ((crop[1] + crop[3] - PLATE.shore) * 2 * PLATE.half * lower) / PLATE.shape;

export const plate = (stage: Stage, light: "night" | "day") =>
  stage.picture(`${FOLDER}/${light}${stage.canvas.width > 1300 ? "" : "-small"}.webp`);

/** Uniforms and helpers every shader of the scene has: `at` is the point of the plate, `look(at)` the direction it
 *  is seen in (sideways, up) as slopes from the horizon. */
export const LAKE = `
uniform vec4 crop; uniform float lower;
const float SHORE = ${PLATE.shore.toFixed(4)};
const vec2 SLOPE = vec2(${(2 * PLATE.half).toFixed(5)}, ${((2 * PLATE.half) / PLATE.shape).toFixed(5)});
vec2 plateAt(vec2 uv){ return crop.xy + uv * crop.zw; }
vec2 look(vec2 at){ return (at - vec2(0.5, SHORE)) * SLOPE * vec2(1.0, lower); }
/* the ice is a mirror lying flat: what it shows at a point stands as far over the shore as the point is under it */
vec2 mirrored(vec2 at){ return vec2(at.x, 2.0 * SHORE - at.y); }
/* clear ice is dark, snow on it is pale */
float clearIce(vec2 at, vec3 c){ return smoothstep(SHORE, SHORE - 0.004, at.y) * smoothstep(0.62, 0.36, dot(c, vec3(0.3, 0.59, 0.11))); }
`;
