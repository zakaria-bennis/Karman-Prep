// The fireflies themselves: where each one is in the air over the meadow, when it shines, the light it throws on what
// stands near it, and how the lens sees it: a point far off, a soft disc close by.
import { NOISE, type Stage, type Target } from "../stage";
import { FIELD, type Frame } from "./field";

/** How many there are on exam day, and how many numbers say where one is. */
const MANY = 620;
/** ... and on a narrow card, which looks at half as wide a piece of the meadow. */
const FEWER = 300;
const EACH = 7;
/** How far away the lens is sharp, in meters (as in the render script). */
const SHARP = 1.7;

const CORNER = `
in vec4 spot; in vec3 kind; out vec2 q; out vec2 at; flat out vec4 fly; flat out vec3 how;
uniform vec4 frame;
const vec2 CORNERS[4] = vec2[](vec2(-1, -1), vec2(1, -1), vec2(-1, 1), vec2(1, 1));
uniform float wide;
void place(float reach){
  q = CORNERS[gl_VertexID] * reach; fly = spot; how = kind;
  at = (spot.xy + q - frame.xy) / frame.zw;
  gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0);
}`;

/** On the plants: every stem and petal by its own distance and by the way it faces. */
const LIGHT_AT = `#version 300 es
precision highp float; ${CORNER}
void main(){ place(kind.z > 0.0 ? 0.30 / spot.z : 0.0); }`;
const LIGHT = `#version 300 es
precision highp float; in vec2 q; in vec2 at; flat in vec4 fly; flat in vec3 how; out vec4 o;
uniform sampler2D form;
${NOISE}
${FIELD}
void main(){
  vec2 p = frame.xy + at * frame.zw;
  vec4 f = texture(form, onPlate(at));
  float far = farOf(f.b);
  vec3 way = vec3(fly.xy, 1.0) * fly.z - vec3(p, 1.0) * far;
  float d2 = dot(way, way);
  vec3 face = vec3(f.r * 2.0 - 1.0, f.g * 2.0 - 1.0, 0.0); face.z = -sqrt(max(1.0 - dot(face, face), 0.0));
  // thin petals and blades let light through, so the far side shines too, only less
  float turn = dot(face, way) * inversesqrt(d2);
  float much = how.z * (0.30 + 0.70 * max(turn, 0.0) + 0.28 * max(-turn, 0.0)) * 0.0150 / (d2 + 0.0055);
  much *= smoothstep(0.30 / fly.z, 0.13 / fly.z, length(q));
  o = vec4(vec3(1.0, 0.80, 0.34) * much, 1.0);
}`;

/** In the lens. */
const SHINE_AT = `#version 300 es
precision highp float; ${CORNER}
void main(){ if (wide > 0.0) { place(kind.z > 0.0 ? wide * 2.2 : 0.0); return; } place(kind.x > 0.0 ? kind.y * mix(6.0, 1.5, smoothstep(0.35, 0.8, spot.w)) : 0.0); }`;
const SHINE = `#version 300 es
precision highp float; in vec2 q; in vec2 at; flat in vec4 fly; flat in vec3 how; out vec4 o;
uniform sampler2D form, land; uniform float dot1; uniform highp float wide;
${NOISE}
${FIELD}
void main(){
  float r = length(q) / how.y;
  if (wide > 0.0) { o = vec4(vec3(1.0, 0.69, 0.22) * how.z * exp(-dot(q, q) / (wide * wide) * 1.1) * smoothstep(2.2, 1.6, length(q) / wide) * 0.042, 1.0); return; }
  // sharp it is a small bright body; out of focus a disc, a little brighter at its rim
  float blur = fly.w, edge = max(dot1 / how.y, 0.24);
  float disc = smoothstep(1.0 + edge, 1.0 - edge, r) * (0.72 + 0.28 * smoothstep(0.45, 0.95, r)) * (0.92 + 0.16 * noise(q / how.y * 3.0 + fly.z * 40.0));
  float body = exp(-r * r * 1.7);
  float shape = mix(body, disc, smoothstep(0.35, 0.8, blur));
  // what stands before it hides it, softly where that is out of focus too
  vec2 on = onPlate(at); float far = farOf(texture(form, on).b);
  float hidden = texture(land, on).a * step(on.y, 0.998) * smoothstep(fly.z * 1.02, fly.z * 0.90, far);
  float halo = exp(-r * 1.05) * 0.36 * (1.0 - smoothstep(0.35, 0.8, blur) * 0.6) * smoothstep(6.0, 3.0, r) * smoothstep(1.5, 1.1, r * smoothstep(0.35, 0.8, blur));
  vec3 c = mix(vec3(1.0, 0.70, 0.13), vec3(1.0, 0.88, 0.46), shape * (1.0 - blur * 0.75)) * shape + vec3(1.0, 0.70, 0.14) * halo;
  o = vec4(c * how.x * (1.0 - hidden * 0.96), 1.0);
}`;

/** Numbers that look like chance and are the same every time. */
export function chance(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let v = Math.imul(a ^ (a >>> 15), 1 | a);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

interface Fly {
  far: number;
  /** Across the card, 0 to 1. */
  across: number;
  y: number;
  ways: number[];
  beat: number;
  start: number;
  bright: number;
  /** Goes with the slow stream over the meadow; the first ones stay by their flowers. */
  led: boolean;
}

/** Slow and never the same: three swings that do not fit each other. */
export const drift = (t: number, a: number, b: number, c: number) =>
  Math.sin(t * a + b) * 0.55 +
  Math.sin(t * a * 1.618 + c) * 0.3 +
  Math.sin(t * a * 2.71 + b + c) * 0.15;

/** How wide a firefly lights the damp air round it, as a slope. */
const AIR = 0.0165;

/** One flash: up in a quarter of a second, then slowly out, then dark until the next. */
function shine(t: number, beat: number, start: number): number {
  const at = (((t + start) % beat) + beat) % beat;
  const up = Math.min(1, at / 0.55);
  return at < 0.55 ? up * up * (3 - 2 * up) : Math.exp(-(((at - 0.55) / (beat * 0.33)) ** 1.6));
}

/** How many are up: seven days before, six, and so on to the day itself. In between, evenly by what they multiply by. */
const DAYS = {
  wide: [4, 6, 10, 18, 42, 125, 290, MANY],
  narrow: [3, 4, 7, 13, 26, 62, 140, FEWER],
} as const;
function howMany(narrow: boolean, near: number): number {
  const days = DAYS[narrow ? "narrow" : "wide"];
  const at = Math.min(6.9999, Math.max(0, near * 7));
  const i = Math.floor(at);
  return days[i] * (days[i + 1] / days[i]) ** (at - i);
}

export function swarm(stage: Stage, frame: Frame, form: WebGLTexture) {
  const { gl } = stage;
  const next = chance(20);
  const narrow = stage.shape < 5;
  const most = narrow ? FEWER : MANY;
  const [left, foot, wide, tall] = frame;
  // the first ones are placed by hand, each beside a flower it lights: sideways and up as slopes, and how far
  const first: readonly (readonly [number, number, number])[] = narrow
    ? [
        [0.079, 0.0, 1.63],
        [0.019, -0.02, 1.6],
        [0.047, 0.037, 2.7],
        [0.16, -0.012, 1.62],
        [0.004, 0.018, 3.4],
        [0.108, 0.038, 4.2],
        [0.064, -0.05, 1.55],
        [-0.03, -0.03, 1.9],
        [0.03, 0.004, 5],
        [0.2, 0.039, 3.1],
        [0.092, 0.017, 6.5],
        [-0.06, 0.03, 3.8],
        [0.128, -0.056, 1.6],
      ]
    : [
        [0.08, 0.001, 1.63],
        [-0.108, -0.003, 1.61],
        [0.196, -0.01, 1.62],
        [0.012, 0.024, 3],
        [-0.026, -0.018, 1.6],
        [0.275, -0.004, 1.63],
        [0.128, 0.028, 4.4],
        [0.046, -0.024, 1.6],
        [-0.055, 0.012, 2.4],
        [0.228, 0.03, 3.3],
        [0.152, -0.022, 1.58],
        [-0.17, 0.02, 3.6],
        [-0.235, -0.018, 1.62],
        [0.1, 0.012, 6],
      ];
  const flies: Fly[] = Array.from({ length: MANY }, (_, i) => {
    const own = first[i];
    // one in thirty is close to the lens, most are far over the meadow
    const far = own?.[2] ?? (i % 30 === 19 ? 0.6 + 0.4 * next() : 1.35 + 24 * next() ** 1.9);
    const across = own ? (own[0] - left) / wide : next();
    // near ones rise from the grass to the top of the card; far ones stay low, before the woods
    const high = 0.1 + 0.9 * next() ** 0.85;
    const low = (0.004 - foot) / tall;
    const up =
      high + (low + 0.16 * (high - 0.5) - high) * Math.min(0.85, Math.max(0, (far - 2.5) / 12));
    const beat = 3.6 + 3.8 * next();
    return {
      far,
      across,
      y: own?.[1] ?? foot + up * tall,
      ways: [next(), next(), next(), next(), next(), next()].map((r) => r * 6.2832),
      beat,
      // the first ones shine as the card opens (at 21 seconds), so its first picture is never a dark one
      start: own ? beat * (0.15 + 0.2 * next()) - 21 : next() * 60,
      bright: own ? 2 : 0.65 + 0.7 * next(),
      led: !own,
    };
  });
  const light = stage.program(LIGHT, LIGHT_AT, ["spot", "kind"]);
  const lens = stage.program(SHINE, SHINE_AT, ["spot", "kind"]);

  const numbers = new Float32Array(MANY * EACH);
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, numbers.byteLength, gl.DYNAMIC_DRAW);
  for (const [at, size, from] of [
    [0, 4, 0],
    [1, 3, 16],
  ] as const) {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, EACH * 4, from);
    gl.vertexAttribDivisor(at, 1);
  }
  /** One pixel of the card, as a slope. */
  const dot1 = wide / stage.canvas.width;

  return (
    to: { lit: Target; glow: Target; haze: Target },
    breeze: WebGLTexture,
    t: number,
    near: number,
    land: WebGLTexture
  ) => {
    const count = howMany(narrow, near);
    flies.forEach((f, i) => {
      const [a, b, c, d, e, g] = f.ways;
      const k = i * EACH;
      const here = Math.min(1, Math.max(0, (count - i) / Math.max(1, count * 0.06) + 0.02));
      const slow = 0.16 + 0.05 * Math.sin(a);
      // the stream passes the card and comes in again on the other side, out of sight; what is near goes by faster
      const gone = f.led ? f.across * 1.3 + (t * 0.011) / (0.6 + f.far * 0.25) : 0;
      const across = f.led ? gone - Math.floor(gone / 1.3) * 1.3 - 0.15 : f.across;
      const wave = f.led ? Math.sin(across * 7 + f.far * 0.5 - t * 0.09) * 0.008 : 0;
      const roam = f.led ? 1 : 0.45;
      numbers[k] = left + across * wide + (drift(t, slow, a, b) * 0.085 * roam) / f.far;
      numbers[k + 1] = f.y + wave + (drift(t, slow * 1.2, c, d) * 0.05 * roam) / f.far;
      numbers[k + 2] = f.far + drift(t, slow, e, g) * 0.05 * f.far;
      // the lens draws a point as wide as it is out of focus
      const blur = Math.abs(1 / numbers[k + 2] - 1 / SHARP) * (f.far < SHARP ? 0.0105 : 0.0032);
      const body = (f.bright > 1.6 ? 0.0046 : 0.003) / numbers[k + 2];
      numbers[k + 3] = blur / (blur + body);
      const size = Math.max(Math.hypot(blur, body), dot1 * 1.45);
      // the first few never go quite dark, so that a card with four fireflies always shows four
      const flash = shine(t, f.beat, f.start);
      const lamp = here * f.bright * (f.led ? flash : 0.3 + 0.7 * flash);
      numbers[k + 4] = lamp < 0.004 ? 0 : lamp * Math.min(1.5, (0.0024 / size) ** 1.25 * 1.5);
      numbers[k + 5] = size;
      numbers[k + 6] = lamp < 0.004 ? 0 : lamp;
    });
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, numbers);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.clearColor(0, 0, 0, 1);
    const draw = (target: Target) => {
      stage.into(target);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindVertexArray(vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(most, Math.ceil(count)));
    };
    light.use({ form, breeze, frame });
    draw(to.lit);
    lens.use({ form, land, breeze, frame, dot1, wide: 0 });
    draw(to.glow);
    lens.use({ wide: AIR });
    draw(to.haze);
    gl.disable(gl.BLEND);
  };
}
