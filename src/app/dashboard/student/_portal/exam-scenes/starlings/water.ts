// The flat land the starlings gather over: bare trees on a far shore, a wide sky, and still water that shows both.
import { NOISE, type Stage } from "../stage";

/** The picture of the shore: its width over its height, and how much of the card lies under the water's far edge. */
const SHORE = 2560 / 312;

export interface Card {
  /** Where the water ends, from the card's foot, 0 to 1. */
  edge: number;
  /** Which part of the shore the card shows: its left side and how wide, 0 to 1. */
  part: readonly [number, number];
  /** Which part of the sky: left, wide, and how much of its height. */
  sky: readonly [number, number, number];
}

export function cardOf(shape: number): Card {
  return shape < 5
    ? { edge: 0.17, part: [0.2, 0.5], sky: [0.3, 0.5, 0.95] }
    : { edge: 0.17, part: [0, 1], sky: [0.05, 0.9, 0.9] };
}

export async function loadPlace(stage: Stage, light: "night" | "day") {
  const small = stage.canvas.width > 1300 ? "" : "-small";
  const [shore, sky] = await Promise.all([
    stage.picture(`/exam-scenes/starlings/shore${small}.webp`),
    stage.picture(`/exam-scenes/starlings/sky-${light}.webp`),
  ]);
  return { shore, sky };
}

/** `skyAt(uv)` and `shoreAt(uv)` are the light and the land at a point of the card; `ripple(uv)` how far still water
 *  moves what it shows there. */
export const PLACE = `
uniform sampler2D shore, sky; uniform float edge, shape; uniform vec2 part; uniform vec3 heaven;
${NOISE}
vec3 skyAt(vec2 q){
  vec3 c = texture(sky, vec2(heaven.x + q.x * heaven.y, clamp((q.y - edge + 0.02) / (1.0 - edge) * heaven.z, 0.004, 0.996))).rgb;
  return c * c;
}
vec4 shoreAt(vec2 q){
  vec2 s = vec2(part.x + q.x * part.y, (q.y - edge) * ${SHORE.toFixed(3)} / shape * part.y + 0.115);
  vec4 c = texture(shore, clamp(s, 0.001, 0.999)); c.a *= step(s.y, 0.997) * step(edge - 0.004, q.y);
  return vec4(c.rgb * c.rgb, c.a);
}
// small waves, each length at its own speed, finer toward the far shore; the wind draws them in patches
vec2 ripple(vec2 q, float t){
  float down = max(edge - q.y, 0.0005), far = 0.05 / (down + 0.012);
  vec2 g = vec2(q.x * shape * far * 0.9, far * 9.0);
  float a = noise(g * vec2(2.2, 3.0) + vec2(-t * 0.22, t * 0.55)) + noise(g * vec2(4.7, 7.0) + vec2(t * 0.30, t * 0.80)) * 0.6 + noise(g * vec2(11.0, 15.0) + vec2(-t * 0.5, t * 1.3)) * 0.35 - 0.98;
  float patch_ = 0.35 + 0.65 * smoothstep(0.35, 0.68, noise(vec2(q.x * shape * 0.8 - t * 0.03, far * 1.5)));
  return vec2(a * 0.010 / shape, a * 0.085) * patch_ * smoothstep(0.0, 0.10, down + 0.012);
}`;
