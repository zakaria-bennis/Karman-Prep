// The still sea and its rocks that the moon stands over: the site's own sea stacks (public/places/sea-stacks).
import { NOISE, type Stage } from "../stage";
import { MOON, moonOf, type Moon } from "./moon";

export interface Sight {
  /** Which part of the picture of the rocks the card shows: left, foot, wide, tall. Under its foot the sea goes on. */
  crop: readonly [number, number, number, number];
  moon: Moon;
}

export function sightOf(shape: number): Sight {
  return shape < 5
    ? { crop: [0.327, -0.11, 0.6, 1], moon: { x: 0.525, y: 0.655, radius: 0.27 } }
    : { crop: [0, -0.115, 1, 1.0], moon: { x: 0.643, y: 0.65, radius: 0.3 } };
}

export async function loadSea(stage: Stage, light: "night" | "day") {
  const small = stage.canvas.width > 1300 ? "" : "-small";
  const at = (name: string) => `/exam-scenes/moon/${name}.webp`;
  const [land, face, cloud] = await Promise.all([
    stage.picture(at(light + small)),
    stage.picture(at(`moon${small}`)),
    stage.picture(at("cloud"), "mirror"),
  ]);
  return { land, face, cloud };
}

/** The same numbers for both halves' shaders. */
export function seen({ crop, moon }: Sight, shape: number, near: number, t: number, dot1: number) {
  return { crop, shape, t, near, dot1, ...moonOf(moon, near) };
}

/** `veil(uv)`: how thick the thin cloud is there. `ripple(uv)`: how the sea moves what it shows. `rock(uv)`. */
export const SEA = `
uniform sampler2D land, cloud; uniform vec4 crop; uniform float shape, t, near, dot1;
${NOISE}
${MOON}
const float SHORE = 0.123;
vec2 plateAt(vec2 uv){ return crop.xy + uv * crop.zw; }
float level(){ return (SHORE - crop.y) / crop.w; }
vec4 rock(vec2 uv){
  vec2 at = plateAt(uv); vec4 c = texture(land, clamp(at, 0.001, 0.999));
  c.a *= step(0.0, at.y); return c;
}
float veil(vec2 uv){
  float h = (uv.y - level()) / (1.0 - level());
  // cloud lies flatter the lower it is; two layers at their own pace never look the same twice
  vec2 q = vec2(uv.x * shape * 0.062 + t * 0.00055 + 0.03, 0.06 + 0.72 * h);
  float a = texture(cloud, q).r, b = texture(cloud, vec2(uv.x * shape * 0.041 + t * 0.00031 + 0.62, 0.16 + 0.60 * h)).r;
  return clamp(a * 0.75 + b * 0.55 - 0.10, 0.0, 1.0);
}
float swell(vec2 uv){
  float down = max(level() - uv.y, 0.0004), far = 0.030 / (down + 0.007);
  vec2 g = vec2(uv.x * shape * far * 0.62, far * 7.0);
  return noise(g * vec2(1.6, 3.0) + vec2(-t * 0.18, t * 0.50)) + noise(g * vec2(3.9, 7.0) + vec2(t * 0.24, t * 0.75)) * 0.6 + noise(g * vec2(9.0, 15.0) + vec2(-t * 0.5, t * 1.2)) * 0.4 - 1.0;
}
// the way of light on the water: every small wave that leans the right way flashes, more of them under the moon
float path(vec2 uv, float wave){
  float down = max(level() - uv.y, 0.0), wide = moon.z * (0.62 + 3.4 * down);
  float off = (uv.x - moon.x) * shape / wide;
  float much = exp(-off * off * 1.1);
  vec2 g = vec2((uv.x - moon.x) * shape * (3.4 + 0.42 / (down + 0.03)), log(down + 0.016) * 13.0);
  float spark = noise(g * vec2(1.0, 1.0) + vec2(t * 0.35, t * 1.1)) * 0.6 + noise(g * vec2(2.3, 2.1) + vec2(-t * 0.6, t * 1.9)) * 0.4 + wave * 0.16;
  return much * 0.13 + smoothstep(0.76 - 0.36 * much, 0.92 - 0.30 * much, spark) * (0.35 + 0.95 * much) * smoothstep(0.02, 0.25, much);
}`;
