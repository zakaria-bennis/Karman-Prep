// The fan: where every feather stands as the tail opens, how it sways and shivers, and how it shines. For every
// moment a few feathers are lit and painted whole, each turned another way to the light; the fan is laid from those,
// from the longest at the back to the shortest in front, each with its shadow on the ones behind it.
import { NOISE, type OpenScene, type Stage } from "../stage";
import { featherPicture, KINDS, PART } from "./feather";

export interface Plumage {
  /** GLSL: `vec3 plume(vec2 p, vec3 way, float shade, float shine, float turn)` is the light a barb sends us: `p` its place on
   *  the feather, `shine` how the light runs along it, `turn` which way it is turned to the light, -1 to 1. */
  plume: string;
  /** GLSL: `vec3 behind(vec2 uv)`, the air behind the fan; and the picture it may use, as `garden`. */
  behind: string;
  garden?: string;
  /** The color of the shadows a feather throws, and how dark they are. */
  shadow: readonly [number, number, number, number];
  /** How much light is left at the back of the fan. */
  depth: number;
  /** GLSL: from light to the card's color. */
  finish: string;
  light: readonly [number, number, number];
}

/** How the fan stands at one moment on the way to exam day. */
interface Pose {
  near: number;
  /** The way the middle feather points, and how far the outer ones stand from it, in degrees. */
  axis: number;
  open: number;
  /** An eye's width, in card heights. */
  size: number;
  /** Where the feathers meet, on the card: from its left in widths, from its foot in heights. */
  foot: readonly [number, number];
}

const WIDE: readonly Pose[] = [
  { near: 0.14, axis: 172, open: 0, size: 0.8, foot: [1.29, -0.5] },
  { near: 0.43, axis: 150, open: 27, size: 0.6, foot: [1.02, -2.35] },
  { near: 0.71, axis: 118, open: 58, size: 0.47, foot: [0.74, -2.35] },
  { near: 1, axis: 92, open: 88, size: 0.4, foot: [0.575, -1.85] },
];
const NARROW: readonly Pose[] = [
  { near: 0.14, axis: 158, open: 0, size: 0.62, foot: [2.02, -1.9] },
  { near: 0.43, axis: 140, open: 26, size: 0.5, foot: [1.5, -2.7] },
  { near: 0.71, axis: 112, open: 58, size: 0.42, foot: [0.86, -2.6] },
  { near: 1, axis: 92, open: 88, size: 0.36, foot: [0.52, -1.75] },
];

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
function poseAt(near: number, poses: readonly Pose[]): Pose {
  const next = poses.findIndex((p) => p.near >= near);
  if (next === 0) return poses[0];
  const [a, b] = [poses[next - 1], poses[next]];
  const x = (near - a.near) / (b.near - a.near);
  const k = x * x * (3 - 2 * x);
  return {
    near,
    axis: mix(a.axis, b.axis, k),
    open: mix(a.open, b.open, k),
    size: Math.exp(mix(Math.log(a.size), Math.log(b.size), k)),
    foot: [mix(a.foot[0], b.foot[0], k), mix(a.foot[1], b.foot[1], k)],
  };
}

const speck = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Every feather: how long it is, its place in the open fan (-1 to 1), when it joins, and a number of its own. */
function feathers(): Float32Array {
  const all: number[][] = [[9.6, 0, -1, 0.37]];
  const rows = [13.4, 12.1, 10.8, 9.6, 8.4, 7.2, 6.0, 4.9];
  rows.forEach((long, row) => {
    const many = Math.round((Math.PI * long) / 1.42);
    for (let i = 0; i < many; i++) {
      const n = row * 100 + i;
      const at = ((i + (row % 2 ? 0.5 : 0) + 0.24 * (speck(n) - 0.5)) / many) * 2 - 1;
      if (row === 3 && Math.abs(at) < 0.02) continue;
      all.push([
        long + 0.5 * (speck(n + 0.2) - 0.5),
        at,
        0.24 + 0.62 * speck(n + 0.4) ** 0.6,
        speck(n + 0.7),
      ]);
    }
  });
  // the longest stand at the back
  all.sort((a, b) => b[0] - a[0]);
  return new Float32Array(all.flat());
}

/** When the second feather joins the first. */
const FIRST = 0.2;
/** Where the first feather's numbers stand among all. */
function ownOf(data: Float32Array): [number, number] {
  for (let i = 0; i < data.length; i += 4) if (data[i + 2] < 0) return [i, i + 4];
  return [0, 4];
}

/** How many ways a feather is painted for each moment, from one side of the open fan to the other. */
const WAYS = 8;
/** The part of a feather that shows in the fan; its foot is under the shorter ones. */
const SHOWN = { half: 1.25, foot: -3.1, top: 1.12 } as const;
const STEPS = 14;
const n2 = (v: number) => v.toFixed(3);

/** Which of the ways any feather on the card is turned: the others need no paint. The same sums as in PLACE. */
function waysSeen(data: Float32Array, pose: Pose, near: number, shape: number): boolean[] {
  const seen = Array.from({ length: WAYS }, () => false);
  const reach = ((SHOWN.top - SHOWN.foot) / 2 + 0.6) * pose.size;
  for (let i = 0; i < data.length; i += 4) {
    const [long, at, joins, own] = data.subarray(i, i + 4);
    if (joins >= near) continue;
    const angle = ((pose.axis - pose.open * at) * Math.PI) / 180;
    const far = (long + (SHOWN.top + SHOWN.foot) / 2) * pose.size;
    const x = pose.foot[0] * shape + Math.cos(angle) * far;
    const y = pose.foot[1] + Math.sin(angle) * far;
    if (x < -reach || x > shape + reach || y < -reach || y > 1 + reach) continue;
    const way = Math.floor((at * 0.5 + 0.5) * WAYS + (own - 0.5) * 1.4);
    seen[Math.min(WAYS - 1, Math.max(0, way))] = true;
  }
  return seen;
}

const PLACE = `#version 300 es
precision highp float; in vec2 a; in vec4 b;
uniform vec4 pose; uniform vec2 foot; uniform float shape, t, near, alone;
out vec2 on; flat out vec2 own; out float back;
float swing(float x, float seed){ return sin(x + seed * 6.3) + 0.5 * sin(x * 1.73 + seed * 17.0); }
void main(){
  float joins = smoothstep(b.z, b.z + 0.14, near);
  float y = mix(alone > 0.5 ? -b.x : ${n2(SHOWN.foot)}, ${n2(SHOWN.top)}, a.y), up = (y + b.x) / b.x; // 0 at the foot, 1 at the eye
  float angle = radians(pose.x + pose.y * -b.y);
  // a slow sway goes through the whole fan; each feather answers in its own time
  float wind = (0.4 + 0.6 * smoothstep(0.1, 0.4, near)) * (0.010 * swing(t * 0.52 - b.y * 1.6, 0.0) + 0.007 * swing(t * 0.83, b.w));
  // now and then a shiver runs out from the middle: quick, small, soon over
  float beat = mod(t - 5.0, 19.0) - abs(b.y) * 1.5 - b.x * 0.05; float shiver = exp(-beat * beat * 1.1) * 0.0085 * sin(t * 21.0 + b.w * 30.0) * smoothstep(0.3, 0.7, near);
  // a feather that joins slides out from under the others
  float bend = 0.10 * (b.w - 0.5) - 0.05 * cos(angle), reach = b.x * mix(0.72, 1.0, joins);
  float lean = angle + (wind * (0.5 + up) + shiver * up) + bend * up * up * 0.5, now = angle + wind * (0.5 + 2.0 * up) + shiver + bend * up * up * 1.5;
  vec2 out_ = vec2(cos(lean), sin(lean)), dir = vec2(cos(now), sin(now)), across = vec2(dir.y, -dir.x);
  float w = a.x * ${n2(SHOWN.half)}; vec2 p = (out_ * (y + reach) + across * w) * pose.z * vec2(1.0 / shape, 1.0) + foot;
  on = vec2(w, y); back = b.x; own = vec2(b.w, clamp(floor((b.y * 0.5 + 0.5) * ${WAYS}.0 + (b.w - 0.5) * 1.4), 0.0, ${WAYS - 1}.0));
  gl_Position = joins > 0.0 ? vec4(p * 2.0 - 1.0, 0.0, 1.0) : vec4(2.0);
}`;
/** A feather by itself, upright, filling its part of the picture. */
const UPRIGHT = `#version 300 es
in vec2 a; out vec2 on; flat out vec2 own; out float back; uniform float kind;
void main(){
  gl_Position = vec4(a * 2.0 - 1.0, 0.0, 1.0); own = vec2(fract(kind * 0.37 + 0.2), kind); back = 0.0;
  on = vec2(mix(-1.0, 1.0, a.x) * ${n2(SHOWN.half)}, mix(${n2(SHOWN.foot)}, ${n2(SHOWN.top)}, a.y));
}`;

// the shaft: a pale quill, thin toward the tip. It is never drawn thinner than a point or so, or it would break into
// dashes; where it is finer than that it is fainter instead
const QUILL = `
float thickAt(float y){ return 0.030 * smoothstep(0.95, -5.0, y) + 0.006; }
float quillAt(vec2 on, float px){
  float thick = thickAt(on.y), core = max(thick, px * 0.8);
  return smoothstep(core + px * 0.8, core - px * 0.5, abs(on.x)) * smoothstep(-0.10, -0.42, on.y) * min(1.0, 0.45 + thick / px * 0.7);
}
vec3 boneAt(vec2 on){ return mix(vec3(0.42, 0.30, 0.17), vec3(0.95, 0.88, 0.74), smoothstep(0.9, 0.1, abs(on.x / thickAt(on.y) + 0.35))); }`;

const PAINT = (look: Plumage) => `#version 300 es
precision highp float; in vec2 on; flat in vec2 own; out vec4 o;
uniform sampler2D barbs; uniform float alone; uniform vec3 light;
${look.plume}
${QUILL}
const vec2 FIT = vec2(${n2(1 / (2 * PART.half * KINDS))}, ${n2(1 / (PART.top - PART.foot))});
void main(){
  const float low = ${n2(PART.foot + 0.6)}; float y = on.y < low ? low + mod(on.y - low, ${n2(PART.again)}) : on.y; float kind = mod(own.y, ${KINDS}.0);
  vec2 at = vec2((on.x + ${n2(PART.half)} + kind * ${n2(2 * PART.half)}) * FIT.x, (y - ${n2(PART.foot)}) * FIT.y), gx = dFdx(on) * FIT, gy = dFdy(on) * FIT;
  vec4 c = alone > 0.5 ? textureGrad(barbs, at, gx * 0.8, gy * 0.8) : texture(barbs, at, -0.35);
  float quill = alone > 0.5 ? quillAt(on, length(vec2(gx.x, gy.x)) / FIT.x) : 0.0;
  float a = max(c.a, quill), fade = alone > 0.5 ? 1.0 : smoothstep(${n2(SHOWN.foot)}, ${n2(SHOWN.foot + 1)}, on.y); a *= fade;
  // its shadow, soft, on those behind it
  float dark = alone > 0.5 ? 0.0 : textureLod(barbs, at + light.xy * FIT * vec2(1.0, 1.0) * 0.16, 4.5).a * ${n2(look.shadow[3])} * fade * step(abs(on.x + light.x * 0.16), ${n2(PART.half)});
  vec3 l = vec3(0.0);
  if (a > 0.01) {
    vec2 d = normalize(c.rg / max(c.a, 0.01) * 2.0 - 1.0 + vec2(0.0, 1e-3)); float shade = c.b / max(c.a, 0.01);
    vec3 way = normalize(vec3(d, 0.30 * abs(d.x) + 0.25 * (own.x - 0.5)));
    // light runs off a barb as off a thread: brightest across it
    vec3 mid = normalize(light + vec3(0.0, 0.0, 1.0)); float along = dot(way, mid), other = along - 2.0 * way.x * mid.x;
    // the two sides of a feather gleam by turns, but some light always strays to the other
    vec2 thread = max(1.0 - vec2(along * along, other * other), 0.0); thread *= thread * thread * thread; float shine = mix(thread.x, thread.y, 0.32);
    l = plume(on, way, shade, shine, dot(way, light));
    l = mix(l, quillLight(boneAt(on), shine), quill);
  }
  o = vec4(l * a + vec3(${look.shadow.slice(0, 3).map(n2).join(",")}) * dark * (1.0 - a), a + dark * (1.0 - a));
}`;

const LAY = (look: Plumage) => `#version 300 es
precision highp float; in vec2 on; flat in vec2 own; in float back; out vec4 o; uniform sampler2D ways; uniform float depth;
${look.plume}
${QUILL}
void main(){
  vec2 at = vec2((on.x / ${n2(2 * SHOWN.half)} + 0.5) * 0.996 + 0.002 + own.y, 0.0) / ${WAYS}.0; at.y = (on.y - ${n2(SHOWN.foot)}) / ${n2(SHOWN.top - SHOWN.foot)};
  vec4 c = texture(ways, at);
  // the shaft is drawn here, at the card's own sharpness
  float quill = quillAt(on, length(vec2(dFdx(on.x), dFdy(on.x)))) * smoothstep(${n2(SHOWN.foot)}, ${n2(SHOWN.foot + 1)}, on.y); c = mix(c, vec4(quillLight(boneAt(on), 0.45), 1.0), quill);
  // those further back lie deeper in the shade
  o = vec4(c.rgb * (0.80 + 0.36 * own.x) * mix(1.0, depth, smoothstep(6.0, 13.0, back)), c.a);
}`;

const PICTURE = (look: Plumage) => `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D fan, garden; uniform float t, near, shape;
${NOISE}
${look.behind}
void main(){
  vec4 f = texture(fan, uv); vec3 c = behind(uv) * (1.0 - f.a) + f.rgb;
  ${look.finish}
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 150.0, 1.0);
}`;

export async function fanOf(stage: Stage, look: Plumage): ReturnType<OpenScene> {
  const { gl } = stage;
  const { width: w, height: h } = stage.canvas;
  const narrow = stage.shape < 5;
  const barbs = featherPicture(stage, narrow ? 190 : 250);
  const one = stage.program(PAINT(look), PLACE, ["a", "b"]);
  const upright = stage.program(PAINT(look), UPRIGHT);
  const lay = stage.program(LAY(look), PLACE, ["a", "b"]);
  const picture = stage.program(PICTURE(look));
  const garden = look.garden ? await stage.picture(look.garden, "mirror") : null;
  const fan = stage.target(w, h);
  // as sharp as the fan needs on exam day
  const sharp = h * (narrow ? 0.3 : 0.44);
  const [wide, tall] = [
    Math.round(2 * SHOWN.half * sharp),
    Math.round((SHOWN.top - SHOWN.foot) * sharp),
  ];
  const ways = stage.target(wide * WAYS, tall);
  const data = feathers();
  const strip: number[] = [];
  for (let i = 0; i <= STEPS; i++) strip.push(-1, i / STEPS, 1, i / STEPS);
  const meshOf = (corners: number[], own: Float32Array | null) => {
    const mesh = gl.createVertexArray();
    gl.bindVertexArray(mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    if (own) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, own, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(1, 1);
    }
    return mesh;
  };
  const all = meshOf(strip, data);
  const first = meshOf(strip, data.slice(...ownOf(data)));
  const cell = meshOf([0, 0, 1, 0, 0, 1, 1, 1], null);

  return {
    paint({ t, near }) {
      const pose = poseAt(near, narrow ? NARROW : WIDE);
      // the light itself wanders a little, so the shimmer never rests
      const [x, y, z] = look.light;
      const light = [x + 0.22 * Math.sin(t * 0.23), y + 0.12 * Math.sin(t * 0.17 + 1), z];
      const long = Math.hypot(...light);
      /** The light as a feather sees it that points `angle` degrees round. */
      const seen = (angle: number) => {
        const a = ((angle - 90) * Math.PI) / 180;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        return [light[0] * c + light[1] * s, light[1] * c - light[0] * s, light[2]].map(
          (v) => v / long
        );
      };
      const place = {
        pose: [pose.axis, pose.open, pose.size, 0],
        foot: pose.foot,
        shape: stage.shape,
        t,
        near,
      };
      // before the second feather joins, the first is painted by itself, as sharp as the card
      const alone = near < FIRST ? 1 : 0;
      if (!alone) {
        stage.into(ways);
        gl.bindVertexArray(cell);
        const needed = waysSeen(data, pose, near, stage.shape);
        for (let i = 0; i < WAYS; i++) {
          if (!needed[i]) continue;
          gl.viewport(i * wide, 0, wide, tall);
          const angle = pose.axis - pose.open * (((i + 0.5) / WAYS) * 2 - 1);
          upright.use({ barbs, kind: i, alone, light: seen(angle) });
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      }
      stage.into(fan);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (alone) one.use({ ...place, barbs, alone, light: seen(pose.axis) });
      else lay.use({ ...place, ways: ways.tex, alone, depth: look.depth });
      gl.bindVertexArray(alone ? first : all);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, STEPS * 2 + 2, alone ? 1 : data.length / 4);
      gl.disable(gl.BLEND);
      picture.use({ fan: fan.tex, t, near, shape: stage.shape, ...(garden && { garden }) });
      stage.fill(null);
    },
  };
}
