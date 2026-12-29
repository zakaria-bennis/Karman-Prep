// The lake between its hills that the balloons rise from: the site's own place (public/places/island-lake).
import { groundShader, viewOf, type Ground, type View } from "../ground";
import { NOISE, type Stage } from "../stage";

const GROUND: Ground = {
  id: "balloons",
  shape: 2560 / 448,
  // the height of the eye: hills and balloons stand upside down under it
  shore: 0.178,
  middle: 0.56,
  lower: 0.74,
  under: 0.16,
};

/** On a wide card a little is left out at the right, where a branch hangs close before the lens. */
export const viewFor = (shape: number): View => {
  const { crop, lower } = viewOf(GROUND, shape);
  if (shape < 5) return { crop, lower };
  const keep = 0.92;
  return { crop: [0, crop[1] + crop[3] * 0.02, keep, crop[3] * keep], lower };
};

export async function loadLake(stage: Stage, light: "night" | "day") {
  const small = stage.canvas.width > 1300 ? "" : "-small";
  const [land, sky] = await Promise.all([
    stage.picture(`/exam-scenes/balloons/${light}${small}.webp`),
    stage.picture(`/exam-scenes/balloons/sky-${light}.webp`),
  ]);
  return { land, sky };
}

/** `heaven(at)`: the light of the sky; `waves(at, t)`: how far the water moves what it shows. */
export const LAKE = `
uniform sampler2D land, sky;
${NOISE}
${groundShader(GROUND)}
vec2 onCard(vec2 at){ return (at - crop.xy) / crop.zw; }
vec3 heaven(vec2 at, float drift){
  vec3 c = texture(sky, vec2(0.02 + 0.96 * at.x + drift, clamp((at.y - SHORE + 0.02) / 0.86, 0.004, 0.996))).rgb; return c * c;
}
vec2 waves(vec2 at, float t){
  float down = max(SHORE - at.y, 0.0004), far = 0.030 / (down + 0.006);
  vec2 g = vec2(at.x * 5.7 * far, far * 7.0);
  float a = noise(g * vec2(2.2, 3.0) + vec2(-t * 0.20, t * 0.50)) + noise(g * vec2(4.7, 7.0) + vec2(t * 0.26, t * 0.75)) * 0.6 + noise(g * vec2(11.0, 15.0) + vec2(-t * 0.5, t * 1.2)) * 0.35 - 0.98;
  float calm = 0.30 + 0.70 * smoothstep(0.35, 0.68, noise(vec2(at.x * 5.0 - t * 0.02, far * 1.7)));
  return vec2(a * 0.0022, a * 0.050) * calm * smoothstep(0.0, 0.08, down + 0.012);
}`;
