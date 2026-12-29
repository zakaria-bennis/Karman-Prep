// The curtains of the northern lights, as they really hang: a thin sheet of light far off, standing on a line that
// winds over the ground, seen from below and from the side. Where the line turns toward us the sheet is looked along
// and shines brighter; where it folds over itself, two and three sheets shine through each other. The line of each
// curtain is walked here, step by step; the graphics card stands the sheet on it.
import type { Stage, Target } from "../stage";
import { LAKE, skyTop, type View } from "./lake";

const STEPS = 420;
/** How far apart two steps of a line are, with the sheet's foot one unit over the ground. */
const PACE = 0.085;

interface Curtain {
  /** Where the middle of the line stands: sideways, and how far off. */
  at: readonly [number, number];
  /** Which way the line runs, before it winds. */
  runs: number;
  /** How much it winds. */
  winds: number;
  tall: number;
  seed: number;
  /** When it appears on the way to exam day, 0 to 1, and how bright it gets. */
  from: number;
  bright: number;
  /** How much red and violet stands over its green. */
  color: number;
}

/** The first is there from the start; the others join it as the day comes near. */
const CURTAINS: readonly Curtain[] = [
  { at: [1.3, 9], runs: 0.05, winds: 1.25, tall: 0.62, seed: 3, from: -1, bright: 1, color: 0.5 },
  {
    at: [4.2, 12.5],
    runs: -0.2,
    winds: 1.3,
    tall: 0.9,
    seed: 11,
    from: 0.12,
    bright: 0.7,
    color: 0.7,
  },
  {
    at: [-0.6, 7.2],
    runs: 0.22,
    winds: 1.15,
    tall: 0.75,
    seed: 23,
    from: 0.4,
    bright: 0.7,
    color: 1,
  },
  {
    at: [3.6, 8.2],
    runs: 0.3,
    winds: 1.4,
    tall: 0.8,
    seed: 37,
    from: 0.68,
    bright: 0.45,
    color: 1,
  },
];

const fract = (x: number) => x - Math.floor(x);
const speck = (i: number, seed: number) => fract(Math.sin(i * 127.1 + seed * 311.7) * 43758.5453);
/** Smooth noise along a line, -1 to 1. */
export function wander(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const k = f * f * f * (f * (f * 6 - 15) + 10);
  return (speck(i, seed) * (1 - k) + speck(i + 1, seed) * k) * 2 - 1;
}

/** Walks one curtain's line: for each step its place on the ground and how squarely it faces us (1 across the
 *  view, near 0 along it). `off` moves it further away. */
export function walk(c: Curtain, t: number, off: number, out: Float32Array) {
  const mid = STEPS / 2;
  const xs: number[] = [];
  const zs: number[] = [];
  let x = 0;
  let z = 0;
  const turn = (i: number) => {
    const s = (i - mid) * PACE;
    return (
      c.runs +
      c.winds *
        (0.8 * wander(s * 0.21 - t * 0.021, c.seed) +
          1.25 * wander(s * 0.62 + t * 0.05, c.seed + 5)) +
      0.4 * wander(s * 1.9 - t * 0.13, c.seed + 9)
    );
  };
  for (let i = 0; i < STEPS; i++) {
    const a = turn(i);
    x += Math.cos(a) * PACE;
    z += Math.sin(a) * PACE;
    xs.push(x);
    zs.push(z);
  }
  const [dx, dz] = [c.at[0] * off - xs[mid], c.at[1] * off - zs[mid]];
  for (let i = 0; i < STEPS; i++) {
    const px = xs[i] + dx;
    // it winds round its own place, never far from it: much nearer it would hang over our heads, out of the card
    const strays = zs[i] - zs[mid];
    const room = (strays < 0 ? 2.3 : 5) * off;
    const pz = zs[mid] + dz + room * Math.tanh(strays / room);
    const a = turn(i);
    const far = Math.hypot(px, pz);
    const faces = Math.abs((Math.cos(a) * pz - Math.sin(a) * px) / far);
    out.set([px, pz, faces, i], i * 4);
  }
}

// a vertex is a step of the line (kept in a texture) and a height on the sheet
const PLACE = `#version 300 es
precision highp float;
in vec2 a;
uniform sampler2D line; uniform float tall, steps;
${LAKE}
out vec2 on; out float faces, far;
void main(){
  vec4 p = texelFetch(line, ivec2(int(a.x), 0), 0);
  // the lines of the earth's field lean a little, and so do the rays that follow them
  float h = -0.10 + a.y * (tall * 1.9 + 0.10);
  vec2 seen = vec2((p.x + 0.16 * h) / p.y, (1.0 + h) / p.y - 0.022);
  vec2 at = seen / (SLOPE * vec2(1.0, lower)) + vec2(0.5, SHORE);
  vec2 uv = (at - crop.xy) / crop.zw;
  on = vec2(a.x * ${PACE.toFixed(3)}, h); faces = p.z; far = p.y;
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

const PAINT = `#version 300 es
precision highp float;
in vec2 on; in float faces, far; out vec4 o;
uniform float t, seed, tall, bright, color, wide;
float h1(float n){ return fract(sin(n * 127.1 + seed * 74.7) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
void main(){
  float s = on.x, h = on.y;
  // the rays: broad folds of brightness, and fine pillars in them that drift along the sheet and flare
  float broad = 0.32 + 0.68 * smoothstep(0.22, 0.76, n1(s * 0.34 + t * 0.055));
  float mid = n1(s * 1.7 - t * 0.16), fine = n1(s * 5.6 + t * 0.30 + mid * 1.5), thread = n1(s * 15.0 - t * 0.45);
  float flare = 0.75 + 0.5 * n1(s * 0.8 - t * 0.6);
  float rays = 0.22 + 0.55 * mid * mid + 0.60 * pow(fine, 2.2) + 0.22 * pow(thread, 3.0) * fine;
  float reach = tall * (0.34 + 0.75 * mid * (0.5 + 0.5 * fine));
  // green from the oxygen low down: a sharp foot, then a long fading
  float foot = smoothstep(-0.045, 0.035, h + 0.03 * (mid - 0.5));
  float green = foot * exp(-max(h, 0.0) / (0.34 * reach + 0.045));
  // over it the thin air glows red and violet, softly, only in the tall rays
  float up = smoothstep(0.10, 0.75, h / tall) * exp(-max(h - 0.35 * tall, 0.0) / (0.75 * reach + 0.06));
  // and under a bright foot runs a thin pink hem
  float hem = exp(-pow((h + 0.028) / 0.026, 2.0));
  float light = bright * broad * rays * flare;
  vec3 c = vec3(0.21, 1.0, 0.32) * green * 1.25;
  c += mix(vec3(0.10, 0.55, 0.85), vec3(0.60, 0.06, 1.0), smoothstep(0.2, 0.8, h / tall)) * up * color * 0.62;
  c += vec3(1.0, 0.04, 0.40) * up * color * 0.42 * smoothstep(0.45, 1.0, h / tall);
  c += vec3(1.0, 0.22, 0.62) * hem * light * light * color * 0.55;
  // looked along, the sheet is thicker; at the very turn it has no edge, it only thins out
  float thick = smoothstep(0.0, 0.55, faces) / sqrt(faces * faces + 0.05);
  // the line's ends fade away, and so does the sheet's top
  float ends = smoothstep(0.0, 7.0, s) * smoothstep(0.0, 7.0, wide - s);
  // a fold looked along burns green at its foot, but its violet head stays soft
  thick = mix(thick, min(thick, 1.1), smoothstep(0.3, 0.8, h / tall));
  o = vec4(c * light * thick * ends * smoothstep(1.9 * tall, 1.2 * tall, h) * mix(1.0, 0.7, smoothstep(9.0, 22.0, far)) * smoothstep(4.9, 6.6, far), 1.0);
}`;

const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Paints every curtain that is up into `to`, light over light. */
export function curtains(stage: Stage, view: View) {
  const { gl } = stage;
  const sheet = stage.program(PAINT, PLACE);
  const line = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, line);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  // the sheet: each step of the line at ten heights
  const heights = [0, 0.03, 0.06, 0.1, 0.18, 0.3, 0.45, 0.62, 0.8, 1];
  const corners: number[] = [];
  for (let i = 0; i < STEPS - 1; i++)
    for (let j = 0; j < heights.length - 1; j++) {
      const [low, high] = [heights[j], heights[j + 1]];
      corners.push(i, low, i + 1, low, i, high, i, high, i + 1, low, i + 1, high);
    }
  const mesh = gl.createVertexArray();
  gl.bindVertexArray(mesh);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const steps = new Float32Array(STEPS * 4);
  const sky = skyTop(view);
  const room = Math.min(1.25, Math.max(0.58, sky / 0.2));
  // and where the sky is a narrow band, more violet stands in it
  const rich = sky > 0.18 ? 1 : 1.55;
  // a card with little sky has them further off, so their feet and their heads are both in it
  const off = Math.min(1.15, Math.max(1, 0.2 / sky));

  return (to: Target, t: number, near: number) => {
    stage.into(to);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    // one curtain alone shines brighter than one of four, and a tall sky spreads the same light thinner
    const glow = sky > 0.18 ? 1.95 - 0.6 * near : 1.2 - 0.2 * near;
    for (const c of CURTAINS) {
      const up = smooth(c.from, c.from + 0.22, near);
      if (up === 0) continue;
      walk(c, t, off, steps);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, line);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, STEPS, 1, 0, gl.RGBA, gl.FLOAT, steps);
      sheet.use({
        line,
        ...view,
        t,
        seed: c.seed,
        // their violet heads stand inside the card, however much sky it has
        tall: c.tall * (0.74 + 0.26 * near) * room,
        bright: c.bright * up * glow,
        color: c.color * (0.45 + 0.75 * near) * rich,
        wide: STEPS * PACE,
      });
      gl.bindVertexArray(mesh);
      gl.drawArrays(gl.TRIANGLES, 0, corners.length / 2);
    }
    gl.disable(gl.BLEND);
  };
}
