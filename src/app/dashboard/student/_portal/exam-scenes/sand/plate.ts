// The sand and the plate, for both halves. Every grain has a home on the plate; from there the humming drives it down
// to the nearest still line, so as the figure changes the grains really travel. Where they go is worked out on the
// graphics card, one point of a small picture for each grain, afresh for every moment.
import { NOISE, type OpenScene, type Program, type Stage, type Target } from "../stage";
import { WAVES, wavesAt } from "./figure";

export interface Look {
  /** The light: right, away, up; and its color. */
  light: readonly [number, number, number];
  sun: readonly [number, number, number];
  /** The light from everywhere else. */
  sky: readonly [number, number, number];
  /** Colors of the grains, from the darkest kind to the palest. */
  grain: readonly (readonly [number, number, number])[];
  /** GLSL: `vec3 metal(vec2 p, float line, float px)` is the bare plate at a point, `line` the brush marks. */
  metal: string;
  /** How dark a grain's shadow is. */
  shadow: number;
  /** GLSL: the last step, from light to the card's color. */
  finish: string;
  /** On a narrow card the words stand over the sand: how bright it is behind them. */
  calm: number;
}

/** The camera over the plate. */
interface Eye {
  /** Height over the plate, how far ahead the middle of the figure is, both in plate units. */
  high: number;
  ahead: number;
  /** Half the card's height as a slope, and where the figure's middle stands on the card, 0 to 1. */
  half: number;
  at: readonly [number, number];
}

const CAMERA = `
uniform vec4 cam; uniform vec2 at; uniform float shape;
/* where a point over the plate is on the card (0 to 1), and how far away */
vec3 onCard(vec3 p){
  float len = length(cam.xy); vec2 look = vec2(cam.y, -cam.x) / len; // ahead, down
  vec3 q = vec3(p.x, p.y + cam.y, p.z - cam.x);
  float far = q.y * look.x + q.z * look.y, up = q.z * look.x - q.y * look.y;
  return vec3(at + 0.5 * vec2(q.x / shape, up) / (far * cam.z), far);
}
/* the point of the plate under a point of the card */
vec3 onPlate(vec2 uv){
  float len = length(cam.xy); vec2 look = vec2(cam.y, -cam.x) / len; vec2 s = (uv - at) * 2.0 * cam.z * vec2(shape, 1.0);
  vec3 d = vec3(s.x, look.x - s.y * look.y, look.y + s.y * look.x); float k = cam.x / max(-d.z, 1e-3);
  return vec3(d.x * k, d.y * k - cam.y, k);
}
`;

const FIELD_SUM = `
vec3 field(vec2 p){
  vec3 u = vec3(0.0);
  for (int i = 0; i < ${WAVES}; i++) {
    vec4 w = texelFetch(waves, ivec2(i, 0), 0); if (w.z == 0.0) break;
    float a = dot(w.xy, p); u += w.z * vec3(cos(a), -sin(a) * w.xy);
  }
  return u;
}`;

// the figure as the card sees it: how far the nearest still line is, which way, and how sharply the plate shakes there
const STILL = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D waves;
${CAMERA}
${FIELD_SUM}
void main(){
  vec3 u = field(onPlate(uv * 1.2 - 0.1).xy); float steep = length(u.yz);
  o = vec4(u.x / max(steep, 0.12), u.yz / max(steep, 1e-3), steep);
}`;

// one point for each grain: how far it has gone from home, and on which side of its ridge it lies
const TRAVEL = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D homes, waves; uniform float t, wide;
${FIELD_SUM}
void main(){
  vec4 h = texelFetch(homes, ivec2(gl_FragCoord.xy), 0); vec2 p = h.xy; vec3 u;
  for (int i = 0; i < 5; i++) {
    u = field(p); vec2 go = -u.x * u.yz / (dot(u.yz, u.yz) + 0.045);
    p += go * mix(0.35, 0.74, step(0.16, fract(h.w * 13.7))) * min(1.0, 0.16 / (length(go) + 1e-4));
  }
  u = field(p); float steep = length(u.yz); vec2 across = u.yz / max(steep, 1e-3);
  // grains lie beside and over each other: a ridge, thick in the middle and loose at its sides
  float side = (h.z * 2.0 - 1.0); side = side * 0.95 + 2.6 * pow(abs(side), 7.0) * sign(side);
  float room = wide * (0.75 + 0.5 * fract(h.w * 7.3)) * mix(1.6, 1.0, smoothstep(0.1, 0.9, steep));
  o = vec4(p + across * side * room - h.xy, across * side);
}`;

const color = (c: readonly number[]) => `vec3(${c.map((v) => v.toFixed(3)).join(",")})`;

const GRAIN = (look: Look) => `#version 300 es
precision highp float; precision highp int;
uniform sampler2D homes, travel; uniform float t, size, blur, dot1, pass, tall, sharp, reach; uniform vec3 light;
${CAMERA}
flat out vec4 kind, form; flat out vec3 lie, tint, toward; flat out float soft, thin, flash, sunny;
float h1(float n){ return fract(sin(n * 91.345) * 47453.5453); }
void main(){
  int wide = textureSize(homes, 0).x; ivec2 i = ivec2(gl_VertexID % wide, gl_VertexID / wide);
  vec4 h = texelFetch(homes, i, 0), go = texelFetch(travel, i, 0); float r = h.w;
  kind = vec4(r, h1(r + 1.3), h1(r + 2.7), h1(r + 5.1));
  float big = size * (0.55 + 0.75 * kind.y * kind.y + 0.35 * step(0.97, kind.z));
  // the field of sand grows, and has a ragged edge
  float out_ = length(h.xy) + 1.3 * (r - 0.5) * r; big *= max(smoothstep(reach + 0.15, reach - 0.15, out_), step(3.7, length(h.xy)));
  float ridge = max(1.0 - dot(go.zw, go.zw), 0.0);
  vec3 p = vec3(h.xy + go.xy, big * 0.5 + ridge * size * 1.6 * kind.z);
  // the humming keeps a few of them hopping
  float beat = t * (0.55 + 0.5 * kind.w) + kind.y * 60.0, hop = fract(beat), turn = h1(floor(mod(beat, 4096.0)) * 0.37 + r);
  float jumps = step(0.955, turn); float lift = jumps * 4.0 * hop * (1.0 - hop) * (0.05 + 0.13 * h1(turn + r));
  vec2 way = (vec2(h1(turn * 3.0 + r), h1(turn * 5.0 + r)) - 0.5) * 0.10 * jumps; p.xy += way * 4.0 * hop * (1.0 - hop);
  lie = normalize(vec3(go.zw * 1.15, 0.9));
  float seen = 1.0;
  if (pass < 0.5) { p.z = 0.0; p.xy -= light.xy / max(light.z, 0.2) * (big * 0.55 + lift + ridge * size * 0.8); big *= 1.15 + lift * 5.0; seen = 1.0 / (1.0 + lift * 9.0); } else p.z += lift;
  vec3 c = onCard(p); float px = big * 0.5 / (c.z * cam.z);
  // out of focus a grain is a wider, thinner disc
  float open_ = abs(1.0 - cam.w / c.z) * blur + dot1 * sharp; float rad = px + open_;
  soft = clamp(open_ / rad, 0.0, 1.0); thin = min(px * px * 1.15 / (rad * rad), 1.0) * seen; thin = mix(thin, min(1.0, thin * 1.6), 0.5);
  vec2 egg = mix(vec2(0.80 + 0.45 * kind.z, 0.86 + 0.3 * kind.w), vec2(1.0), soft); if (pass < 0.5) egg *= vec2(1.0, 0.45);
  float s = r * 40.0; mat2 spin = pass < 0.5 ? mat2(1.0) : mat2(cos(s), sin(s), -sin(s), cos(s)); float most = max(egg.x, egg.y);
  form = vec4(spin[0], most / egg); gl_Position = vec4(c.xy * 2.0 - 1.0, 0.0, 1.0); gl_PointSize = max(rad * tall * most, 1.0);
  // what is the same over a whole grain is worked out once: its color, the light as it lies, its flash
  toward = vec3(vec2(light.x, light.z) * spin, 0.0).xyz; toward.z = 0.35 * light.y;
  tint = mix(${color(look.grain[0])}, ${color(look.grain[1])}, smoothstep(0.05, 0.45, kind.y)); tint = mix(tint, ${color(look.grain[2])}, smoothstep(0.45, 0.95, kind.w));
  tint = mix(tint, ${color(look.grain[3])}, step(0.90, kind.z)); tint = mix(tint, vec3(0.13, 0.085, 0.055), step(0.955, fract(r * 57.0)));
  sunny = smoothstep(-0.25, 0.70, dot(lie, light)) * 1.18;
  float roll = sin(t * (0.25 + 0.4 * kind.w) + kind.z * 80.0) * 0.5 + 0.5; flash = smoothstep(0.955, 1.0, fract(r * 113.0) * 0.12 + 0.88 * roll) * step(0.72, kind.y);
  if (c.z < 0.2 || big < 0.002) gl_Position = vec4(2.0);
}`;

const shade = (look: Look) => `#version 300 es
precision highp float; flat in vec4 kind, form; flat in vec3 lie, tint, toward; flat in float soft, thin, flash, sunny; out vec4 o;
uniform float pass; uniform vec3 light;
void main(){
  vec2 at = vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y) * 2.0 - 1.0, on = vec2(dot(at, form.xy), dot(at, vec2(-form.y, form.x))) * form.zw;
  // a grain in focus is a broken stone with a few flat sides; out of focus any grain is round
  vec2 g = on + (kind.yz - 0.5) * 0.16; vec2 m = abs(g); float d = length(on);
  float stone = max(max(m.x * (0.98 + 0.3 * kind.w), m.y * 1.12), (m.x + m.y) * (0.80 + 0.12 * kind.y));
  if (d > 1.02) discard;
  float k = max(mix(stone * 0.94, d, soft), d * 0.98), a = smoothstep(1.0, 1.0 - mix(0.26, 0.95, soft), k) * thin; if (a < 0.003) discard;
  if (pass < 0.5) { o = vec4(0.0, 0.0, 0.0, a * ${look.shadow.toFixed(2)}); return; }
  vec2 side = m.x > m.y ? vec2(sign(g.x), 0.25 * g.y) : vec2(0.25 * g.x, sign(g.y));
  vec3 n = vec3(mix(on, side * (0.35 + 0.5 * smoothstep(0.35, 0.6, max(m.x, m.y))), 0.65 * (1.0 - soft)), sqrt(max(1.0 - d * d, 0.0)) + 0.15);
  float face = dot(n + (kind.wyz - 0.5) * 0.5, toward);
  float lit = (max(face, 0.0) * 0.85 + 0.42 * max(dot(lie, light), 0.0)) * sunny;
  // light also comes through a clear grain, to its far side
  float through = max(-face, 0.0) * 0.30 * sunny;
  vec3 l = tint * (${color(look.sun)} * (lit + through * tint) + ${color(look.sky)} * (0.70 + 0.30 * on.y));
  l += ${color(look.sun)} * flash * smoothstep(0.8, 0.1, length(on - 0.4 * (kind.zw - 0.5))) * 2.4 * sunny;
  o = vec4(l * a, a);
}`;

const PICTURE = (look: Look) => `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D grains, low, still; uniform float t, near, wide, cell, reach; uniform vec3 light;
${NOISE}
${CAMERA}
${look.metal}
const vec3 SUN = ${color(look.sun)}, SKY = ${color(look.sky)};
/* the heap at a point of the card: how high it stands there, how full it is of grains, and how it slopes */
vec4 heapAt(vec2 at_, vec2 p, float rag){
  vec4 s = texture(still, (at_ + 0.1) / 1.2);
  // no ridge is even: it swells, thins out, and in places breaks
  float much = noise(p * 1.9 + 11.0), room = wide * (0.42 + 1.25 * much * much) * mix(1.7, 1.0, smoothstep(0.5, 2.2, s.w));
  room *= smoothstep(0.10, 0.30, noise(p * 1.25 + 31.0) + 0.10 * rag);
  float x = (s.x + rag * 0.35 * wide) / max(room, 1e-3), ax = abs(x), field = smoothstep(reach + 0.25, reach - 0.35, length(p) + 0.5 * rag);
  float high = room * 0.62 * (sqrt((1.0 - min(ax, 1.0)) * (1.0 - min(ax, 1.0)) + 0.02) - 0.14) * step(ax, 1.0) * field;
  float slope = 0.62 * smoothstep(0.0, 0.35, ax) * smoothstep(1.35, 0.8, ax) * sign(x) * field;
  return vec4(high, smoothstep(1.55, 0.72, ax) * field * step(0.004, room), s.yz * slope);
}
void main(){
  vec3 p = onPlate(uv); vec2 ahead = vec2(length(dFdx(p.xy)), length(dFdy(p.xy)));
  // brush marks: hair-thin lines along the plate, lost where they are too fine or out of focus
  float fog = abs(1.0 - cam.w / p.z), line = 0.0;
  for (int k = 0; k < 3; k++) {
    float f = 26.0 * exp2(float(k) * 1.5), keep = smoothstep(0.75, 0.2, f * (ahead.y + fog * 0.09)) * (1.0 - 0.13 * float(k));
    line += keep * (noise(vec2(p.x * (0.7 + 0.5 * float(k)) + float(k) * 7.0, p.y * f + 0.06 * p.x * f * 0.1)) - 0.5);
  }
  vec3 c = metal(p.xy, line, fog);
  // the ridges: a slope of fine sand, each grain with its own facing and color
  float rag = noise(p.xy * 17.0) - 0.5 + 0.6 * (noise(p.xy * 43.0) - 0.5); vec4 h = heapAt(uv, p.xy, rag);
  // the same light throws the heap's shadow over the plate and over its own far side
  float dark = 0.0; vec2 to = light.xy / light.z;
  for (int k = 1; k < 4; k++) { float up = float(k) * 0.016 * wide / 0.05; vec2 q = p.xy + to * up; vec4 far = heapAt(onCard(vec3(q, 0.0)).xy, q, rag); dark = max(dark, smoothstep(-0.004, 0.010, far.x - up - h.x) * far.y); }
  // the sand stands mirrored in the plate, drawn out and dim
  vec4 mir = heapAt(uv + vec2(0.0, 0.035 + 0.02 * line), onPlate(uv + vec2(0.0, 0.035)).xy, rag); c *= 1.0 - 0.35 * mir.y;
  c *= 1.0 - ${look.shadow.toFixed(2)} * dark;
  vec2 g = p.xy / cell * vec2(1.0, 0.55); g.x += 0.5 * mod(floor(g.y), 2.0); vec2 id = floor(g); float r1 = hash(mod(id, 811.0)), r2 = hash(mod(id, 811.0) + 37.0), r3 = hash(mod(id, 811.0) + 71.0);
  vec2 in_ = fract(g) - 0.5 - 0.3 * (vec2(r2, r3) - 0.5); float fine = smoothstep(1.3, 0.55, ahead.x / cell) * smoothstep(0.30, 0.05, fog);
  float full = smoothstep(0.0, 0.10 + 0.5 * fog, h.y - mix(0.45, r1 * 0.96, fine));
  vec3 n = normalize(vec3(h.zw + (vec2(r2, r3) - 0.5) * 1.15 * fine + in_ * vec2(1.0, 0.8) * 0.9 * fine, 0.85));
  float lit = max(dot(n, light), 0.0) * 1.25 * (1.0 - 0.85 * dark), hole = mix(1.0, 0.62 + 0.55 * smoothstep(0.75, 0.15, length(in_)), fine);
  vec3 kind = mix(${color(look.grain[0])}, ${color(look.grain[1])}, smoothstep(0.02, 0.35, r2)); kind = mix(kind, ${color(look.grain[2])}, smoothstep(0.35, 0.95, r3)); kind = mix(kind, ${color(look.grain[3])}, step(0.90, r1)); kind = mix(kind, vec3(0.12, 0.08, 0.05), step(0.955, r2));
  kind = mix(mix(${color(look.grain[1])}, ${color(look.grain[2])}, 0.45), kind, fine);
  vec3 sand = kind * hole * (SUN * (lit + 0.05) + SKY * (0.55 + 0.45 * n.z));
  sand += SUN * step(0.975, r3) * pow(0.5 + 0.5 * sin(t * (0.4 + r1) + r2 * 60.0), 12.0) * smoothstep(0.5, 0.1, length(in_)) * fine * 2.4 * (1.0 - dark);
  c = mix(c, sand, full);
  // and the loose ones, each by itself, resting beside it or in the air
  vec4 heap = texture(grains, uv); c = c * (1.0 - heap.a) + heap.rgb + texture(low, uv).rgb * 0.02;
  // on a small card it is dimmer under the words, and under the button while that is clear
  float quiet = smoothstep(0.24, 0.46, uv.x) * (1.0 - 0.8 * smoothstep(0.56, 0.66, uv.x) * smoothstep(1.0, 0.9, near)); c = mix(c * ${look.calm.toFixed(2)}, c, max(quiet, step(5.0, shape)));
  ${look.finish}
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 160.0, 1.0);
}`;

const SOFTEN = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D from; uniform vec2 way;
void main(){
  vec4 c = texture(from, uv) * 0.1964;
  c += (texture(from, uv + way * 1.411) + texture(from, uv - way * 1.411)) * 0.2969;
  c += (texture(from, uv + way * 3.294) + texture(from, uv - way * 3.294)) * 0.0945;
  c += (texture(from, uv + way * 5.176) + texture(from, uv - way * 5.176)) * 0.0104;
  o = c;
}`;

const speck = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const ACROSS = 256;
/** How far the sand reaches from the middle of the figure. */
const FIELD = 3.7;

/** A picture of plain numbers, four for each point. */
function numbers(stage: Stage, w: number, h: number, data: Float32Array): WebGLTexture {
  const { gl } = stage;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, data);
  return tex;
}

/** A home for every grain the card can see, the far ones first, so near grains are painted over them. */
function settle(eye: Eye, shape: number, gap: number): Float32Array {
  const homes: number[] = [];
  const len = Math.hypot(eye.high, eye.ahead);
  const [ahead, down] = [eye.ahead / len, -eye.high / len];
  // the plate's row under a height on the card
  const row = (v: number) => {
    const s = (v - eye.at[1]) * 2 * eye.half;
    const k = eye.high / Math.max(1e-3, -(down + s * ahead));
    return { y: (ahead - s * down) * k - eye.ahead, far: k };
  };
  const [top, foot] = [row(1.06), row(-0.12)];
  const rows = Math.ceil((top.y - foot.y) / gap);
  let n = 0;
  for (let i = 0; i < rows; i++) {
    const y = top.y - (i / rows) * (top.y - foot.y);
    const far = foot.far + ((y - foot.y) / (top.y - foot.y)) * (top.far - foot.far);
    const side = 2 * eye.half * shape * far;
    const [left, right] = [-(eye.at[0] + 0.04) * side, (1.04 - eye.at[0]) * side];
    for (let x = left; x < right; x += gap, n++)
      // the figure stands in a round field; beyond it only a few lost grains lie
      if (Math.hypot(x, y) < FIELD || speck(n + 0.13) < 0.012)
        homes.push(
          x + gap * speck(n),
          y + gap * (speck(n + 0.31) - 0.5),
          speck(n + 0.57),
          speck(n + 0.83)
        );
  }
  return new Float32Array(homes);
}

export function sandOn(stage: Stage, look: Look): ReturnType<OpenScene> {
  const { gl } = stage;
  const { width: w, height: h } = stage.canvas;
  const narrow = stage.shape < 5;
  const eye: Eye = narrow
    ? { high: 3.9, ahead: 7.6, half: 0.122, at: [0.52, 0.52] }
    : { high: 3.7, ahead: 8.4, half: 0.076, at: [0.57, 0.5] };
  const data = settle(eye, stage.shape, narrow ? 0.05 : 0.0275);
  const many = data.length / 4;
  const down = Math.ceil(many / ACROSS);
  const all = new Float32Array(ACROSS * down * 4);
  all.set(data);
  const homes = numbers(stage, ACROSS, down, all);
  const ways = new Float32Array(WAVES * 4);
  const waves = numbers(stage, WAVES, 1, ways);
  const travel = stage.target(ACROSS, down);
  const step = stage.program(TRAVEL);
  const figure = stage.program(STILL);
  const still = stage.target(w / 3, h / 2);
  // how wide a ridge is, and how large a grain in it
  const wide = narrow ? 0.085 : 0.056;
  const cell = (narrow ? 0.0195 : 0.0125) * (narrow ? 1 : Math.min(1.25, Math.max(0.8, 1920 / w)));
  const grain = stage.program(shade(look), GRAIN(look));
  const soften = stage.program(SOFTEN);
  const picture = stage.program(PICTURE(look));
  const grains = stage.target(w, h);
  const low = [stage.target(w / 6, h / 4), stage.target(w / 6, h / 4)] as const;

  // a grain is one point, as large as it looks; its numbers are read from the two pictures
  const bare = gl.createVertexArray();
  const cam = [eye.high, eye.ahead, eye.half, Math.hypot(eye.high, eye.ahead)];
  const heap = (to: Target, t: number, near: number, program: Program) => {
    stage.into(to);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const pass of [0, 1]) {
      program.use({
        homes,
        travel: travel.tex,
        cam,
        at: eye.at,
        shape: stage.shape,
        t,
        size: narrow ? 0.021 : 0.0125,
        blur: narrow ? 0.12 : 0.17,
        dot1: 1 / h,
        tall: h,
        sharp: 0.55,
        light: look.light,
        pass,
        reach: 2.0 + 1.5 * near,
      });
      gl.bindVertexArray(bare);
      gl.drawArrays(gl.POINTS, 0, many);
    }
    gl.disable(gl.BLEND);
  };
  return Promise.resolve({
    paint({ t, near }) {
      // on a small card the last figure is drawn larger, so it stays calm
      wavesAt(t, near, narrow ? 0.86 - 0.26 * near * near : 0.95, ways);
      gl.bindTexture(gl.TEXTURE_2D, waves);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, WAVES, 1, gl.RGBA, gl.FLOAT, ways);
      step.use({ homes, waves, t, wide });
      stage.fill(travel);
      figure.use({ waves, cam, at: eye.at, shape: stage.shape });
      stage.fill(still);
      heap(grains, t, near, grain);
      soften.use({ from: grains.tex, way: [1.2 / low[0].w, 0] });
      stage.fill(low[0]);
      soften.use({ from: low[0].tex, way: [0, 1.6 / low[0].h] });
      stage.fill(low[1]);
      picture.use({
        grains: grains.tex,
        low: low[1].tex,
        still: still.tex,
        wide,
        cell,
        light: look.light,
        reach: 2.0 + 1.5 * near,
        cam,
        at: eye.at,
        shape: stage.shape,
        t,
        near,
      });
      stage.fill(null);
    },
  });
}
