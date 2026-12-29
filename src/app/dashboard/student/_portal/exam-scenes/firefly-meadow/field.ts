// The meadow both halves of this scene stand in: a few crisp flowers before soft grass, through a long lens
// (scripts/dev/exam-scenes/firefly-meadow.py), and how the breeze moves them. Places are slopes from the camera:
// sideways and up, the horizon at 0; a thing `far` meters away stands `slope * far` meters off.
import { NOISE, type Stage } from "../stage";

/** What the picture covers, as slopes. The render script's camera says so. */
const PLATE = { wide: 0.84895, low: -0.0997, tall: 0.1492 } as const;
/** How far the picture of distances reaches, in meters, nearest and farthest. */
const FAR = [0.8, 60] as const;

/** The part of the view a card shows: left, foot, wide, tall. A narrow card looks closer. */
export type Frame = readonly [number, number, number, number];
export function frameOf(shape: number): Frame {
  const narrow = shape < 5;
  const wide = narrow ? 0.4 : PLATE.wide;
  const tall = wide / shape;
  return [narrow ? -0.13 : -wide / 2, narrow ? -0.0665 : -0.0462, wide, tall];
}

export async function loadField(stage: Stage, light: "night" | "day") {
  const small = stage.canvas.width > 1300 ? "" : "-small";
  const [land, form] = await Promise.all(
    [light, "form"].map((name) => stage.picture(`/exam-scenes/firefly-meadow/${name}${small}.webp`))
  );
  return { land, form };
}

const BREEZE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec4 frame; uniform float t;
${NOISE}
// a gust lays the stems over from left to right; each springs back in its own time, and nothing moves at its foot
void main(){
  vec2 p = frame.xy + uv * frame.zw; float high = smoothstep(-0.095, 0.0, p.y);
  float gust = noise(vec2(p.x * 3.1 - t * 0.21, 1.7)) * 0.65 + noise(vec2(p.x * 7.0 - t * 0.38, 9.1)) * 0.35;
  float own = noise(vec2(p.x * 46.0, p.y * 9.0)) * 6.2832;
  float lean = gust * 0.75 + 0.22 * sin(t * 1.9 + own) * gust + 0.12 * sin(t * 3.1 + own * 2.0) * gust;
  float lit = smoothstep(0.30, 0.62, fbm(vec2(p.x * 3.1 - t * 0.030, p.y * 9.0 + 2.0)));
  o = vec4(vec2(lean, -0.12 * lean) * 0.0062 * high, lit, 1.0);
}`;

/** How far the wind moves every point of the card at this moment (red, green), and where the sun is through the clouds
 *  (blue): soft things, so worked out small and once. */
export function wind(stage: Stage, frame: Frame) {
  const paint = stage.program(BREEZE);
  const to = stage.target(stage.canvas.width / 5, stage.canvas.height / 5);
  return (t: number) => {
    paint.use({ frame, t });
    stage.fill(to);
    return to.tex;
  };
}

/** `onPlate(uv)`: which point of the pictures a point of the card shows, in the wind. `farOf`: how far that is. */
export const FIELD = `
uniform vec4 frame; uniform sampler2D breeze;
vec2 onPlate(vec2 uv){
  vec2 p = frame.xy + uv * frame.zw - texture(breeze, uv).rg;
  return vec2(p.x / ${PLATE.wide} + 0.5, (p.y - ${PLATE.low}) / ${PLATE.tall});
}
float farOf(float v){ return ${FAR[0].toFixed(1)} * pow(${(FAR[1] / FAR[0]).toFixed(1)}, v); }`;
