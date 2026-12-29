// The water the jellyfish drift in, by day and by night: light falling through it in shafts, fine plankton, the near
// animals clear and the far ones soft and blue. One is there from the start; more join it from the deep, until on
// exam day a slow parade of light goes by.
import { NOISE, type OpenScene, type Target } from "../stage";
import { jellies, type Jelly, type Skin } from "./body";

interface Drifter {
  at: readonly [number, number];
  size: number;
  lean: number;
  tilt: number;
  long: number;
  /** Seconds from one beat to the next. */
  every: number;
  /** When it comes on the way to exam day, 0 to 1. */
  from: number;
  /** Which of the scene's skins it has. */
  skin: number;
  far: boolean;
}

const drifter = (
  at: readonly [number, number],
  size: number,
  lean: number,
  tilt: number,
  from: number,
  skin: number,
  far = false,
  long = 3
): Drifter => ({ at, size, lean, tilt, long, every: 3.4 + 7 * size, from, skin, far });

const PARADE = {
  wide: [
    drifter([5.35, 0.6], 0.37, -0.98, 0.5, -1, 0),
    drifter([4.3, 0.76], 0.1, 0.35, 0.3, 0.02, 1, true),
    drifter([3.75, 0.5], 0.21, -0.45, 0.42, 0.16, 1),
    drifter([6.15, 0.84], 0.09, -0.7, 0.4, 0.17, 0, true),
    drifter([6.75, 0.42], 0.28, -1.22, 0.66, 0.31, 2),
    drifter([3.15, 0.8], 0.08, -0.2, 0.3, 0.45, 2, true),
    drifter([7.8, 0.68], 0.23, 0.5, 0.36, 0.46, 1),
    drifter([5.95, 0.14], 0.12, -1.0, 0.5, 0.6, 2, true),
    drifter([4.42, 0.2], 0.17, -1.15, 0.6, 0.61, 0),
    drifter([7.22, 0.9], 0.1, 0.25, 0.3, 0.74, 0, true),
    drifter([6.05, 0.62], 0.13, -0.1, 0.35, 0.75, 1),
    drifter([8.5, 0.22], 0.12, -0.8, 0.4, 0.76, 1, true),
    drifter([2.75, 0.24], 0.14, -0.75, 0.5, 0.88, 2),
    drifter([4.95, 0.95], 0.07, 0.2, 0.3, 0.88, 1, true),
  ],
  narrow: [
    drifter([1.82, 0.6], 0.29, -0.62, 0.5, -1, 0, false, 2.6),
    drifter([1.36, 0.86], 0.08, 0.3, 0.3, 0.02, 2, true),
    drifter([2.75, 0.88], 0.15, -0.8, 0.4, 0.16, 1),
    drifter([3.15, 0.2], 0.17, 0.45, 0.45, 0.31, 2),
    drifter([2.3, 0.14], 0.08, -0.7, 0.4, 0.46, 1, true),
    drifter([1.2, 0.32], 0.13, -0.35, 0.45, 0.6, 1),
    drifter([2.28, 0.92], 0.075, -0.3, 0.4, 0.74, 0, true),
    drifter([3.3, 0.9], 0.08, -0.8, 0.4, 0.75, 2, true),
    drifter([2.5, 0.1], 0.11, -1.1, 0.5, 0.88, 0),
  ],
} as const;

const TURN = 2 * Math.PI;
const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Where one is now. It rises a little with every beat and sinks back while it opens, and wanders very slowly. */
function now(d: Drifter, i: number, t: number, near: number): Jelly {
  const beats = t / d.every + i * 0.37;
  const beat = beats - Math.floor(beats);
  const push = (smooth(0.04, 0.5, beat) - beat) * 0.2 * d.size;
  const lean = d.lean + 0.1 * Math.sin(t * 0.083 + i * 1.9) + 0.05 * Math.sin(t * 0.21 + i);
  const up = smooth(d.from, d.from + 0.11, near);
  const wide = d.far ? 0.12 : 0.16;
  // on the day itself the large ones come nearer
  const size = d.size * (1 + (d.size > 0.25 ? 0.24 : 0.06) * smooth(0.8, 1, near));
  return {
    at: [
      d.at[0] - Math.sin(lean) * push + wide * Math.sin(t * 0.071 + i * 2.3),
      d.at[1] + Math.cos(lean) * push + 0.055 * Math.sin(t * 0.097 + i * 1.3) - (1 - up) * 0.7,
    ],
    size,
    beat,
    lean,
    tilt: d.tilt + 0.09 * Math.sin(t * 0.11 + i * 3.1),
    spin: (i * 0.9 + t * 0.03) % TURN,
    sway: t * 0.62 + i * 2.1,
    hung: d.long,
    seed: i * 3.7 + 1.3,
    drag: [0, -0.035],
    up,
  };
}

const SOFTEN = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D from; uniform vec2 way;
void main(){
  o = texture(from, uv) * 0.1964 + (texture(from, uv + way * 1.411) + texture(from, uv - way * 1.411)) * 0.2969
    + (texture(from, uv + way * 3.294) + texture(from, uv - way * 3.294)) * 0.0945 + (texture(from, uv + way * 5.176) + texture(from, uv - way * 5.176)) * 0.0104;
}`;

const PICTURE = (sea: string) => `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D close, far, glow; uniform float t, near, shape, dot1;
${NOISE}
// light through the moving surface far above, in shafts that fan out as they come down
float shafts(vec2 p, float slow){
  vec2 from = vec2(shape * 0.60, 2.6); vec2 d = p - from; float a = d.x / -d.y;
  float s = noise(vec2(a * 5.0 + t * 0.050 * slow, t * 0.060)) * 0.62 + noise(vec2(a * 13.0 - t * 0.070 * slow, t * 0.085 + 4.0)) * 0.28 + noise(vec2(a * 29.0 + t * 0.050, t * 0.11)) * 0.10;
  return smoothstep(0.34, 0.92, s);
}
// light dancing under a rippled surface, seen slantwise: soft bright threads that part and join
float dapple(vec2 p){
  vec2 q = p * vec2(3.2, 9.0); q += 0.9 * vec2(noise(q * 0.7 + t * 0.21), noise(q * 0.7 + 9.0 - t * 0.17));
  float a = 1.0 - abs(2.0 * noise(q + vec2(t * 0.10, -t * 0.13)) - 1.0), b = 1.0 - abs(2.0 * noise(q * 1.7 + vec2(-t * 0.12, t * 0.16) + 5.0) - 1.0);
  return pow(a * 0.6 + b * 0.4, 5.0);
}
// plankton: each a soft point at its own depth, sinking and swaying; the near ones large, faint and out of focus
vec3 motes(vec2 p){
  float sum = 0.0;
  for (int k = 0; k < 3; k++) {
    float fk = float(k), fine = 2.3 + fk * 3.1; vec2 q = mat2(0.94, 0.34, -0.34, 0.94) * p + vec2(0.05 * sin(t * 0.13 + fk * 2.0) + fk * 7.3, mod(t * (0.014 - 0.004 * fk), 60.0)); vec2 g = q * fine, i = floor(g);
    // they gather in loose clouds
    float r = hash(i + fk * 19.0); if (r < 0.80 - 0.42 * noise(p * 1.1 + fk * 5.0)) continue;
    vec2 c = 0.2 + 0.6 * vec2(hash(i + 3.1), hash(i + 7.7)) + 0.12 * vec2(sin(t * 0.4 + r * 40.0), cos(t * 0.33 + r * 70.0));
    float own = hash(i + 13.7); float wide = max(mix(0.030, 0.0040, fk * 0.5) * (0.4 + 0.9 * own * own), dot1 * 1.1); float d = length(g - i - c) / fine / wide;
    sum += (k == 0 ? smoothstep(1.25, 0.75, d) * 0.045 : exp(-d * d * 1.4) * mix(0.16, 0.75, fk * 0.5) * (0.35 + own * own)) * (0.65 + 0.35 * sin(t * (0.5 + r) + r * 90.0));
  }
  return vec3(sum);
}
${sea}
void main(){
  vec2 p = uv * vec2(shape, 1.0);
  o = vec4(eye(sea(p, texture(close, uv), texture(far, uv), texture(glow, uv))) + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 150.0, 1.0);
}`;

/** `water` is the shader's own `sea(p, close, far, glow)` and `eye(c)`: the water's light, and how a camera takes it. */
export const sea =
  (
    skins: readonly Skin[],
    lit: { close: readonly number[]; far: readonly number[]; small: number },
    water: string
  ): OpenScene =>
  async (stage) => {
    const { gl } = stage;
    const { width: w, height: h } = stage.canvas;
    const parade = PARADE[stage.shape < 5 ? "narrow" : "wide"];
    const draw = jellies(stage);
    const soften = stage.program(SOFTEN);
    const picture = stage.program(PICTURE(water));
    const close = stage.target(w, h);
    const deep = stage.target(w / 2, h / 2);
    const far = [stage.target(w / 4, h / 4), stage.target(w / 4, h / 4)] as const;
    const glow = [stage.target(w / 8, h / 8), stage.target(w / 8, h / 8)] as const;
    const blur = (from: WebGLTexture, [a, b]: readonly [Target, Target], size: number) => {
      soften.use({ from, way: [size / a.w, 0] });
      stage.fill(a);
      soften.use({ from: a.tex, way: [0, size / b.h] });
      stage.fill(b);
    };
    return {
      paint({ t, near }) {
        for (const [to, away] of [
          [deep, true],
          [close, false],
        ] as const) {
          stage.into(to);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          parade.forEach((d, i) => {
            if (d.far !== away || near <= d.from) return;
            draw(
              now(d, i, t, near),
              skins[d.skin],
              away ? lit.far : lit.close.map((v) => v * (d.size < 0.25 ? lit.small : 1)),
              to.h
            );
          });
        }
        blur(deep.tex, far, 0.55);
        blur(close.tex, glow, 1);
        blur(glow[1].tex, glow, 1.6);
        picture.use({
          close: close.tex,
          far: far[1].tex,
          glow: glow[1].tex,
          t,
          near,
          shape: stage.shape,
          dot1: 1 / h,
        });
        stage.fill(null);
      },
    };
  };
