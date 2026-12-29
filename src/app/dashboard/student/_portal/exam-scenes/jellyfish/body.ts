// A jellyfish as it is built: a thin clear bell with its canals, its four horseshoes and its scalloped rim, four long
// frilled arms under it, and a fringe of fine tentacles. Every part is a real surface in space that bends with the
// swimming; its skin holds almost nothing, so it shows where you look along it and hardly at all where you look
// through it. That alone makes the bright outline and the folds of the arms.
import type { Stage } from "../stage";

export const ARMS = 4;
export const THREADS = 34;

/** Where every part of the animal is. A corner is `a`: how far along, and which ribbon it is on and where across it. */
const PLACE = `#version 300 es
precision highp float;
in vec2 a;
uniform float shape, kind, beat, size, lean, tilt, spin, sway, hung, seed, dot1; uniform vec2 at, drag;
out vec2 on; out vec3 face; out float id, thin;
const float PI = 3.14159265;
float h1(float n){ return fract(sin(n * 127.1 + seed * 74.7) * 43758.5453); }
// one beat: a quick squeeze, then a hung slow opening. What is further out along the animal follows later
float squeeze(float late){ float p = fract(beat - late); return smoothstep(0.0, 0.24, p) * (1.0 - smoothstep(0.20, 0.95, p)); }
vec3 bell(float u, float phi){
  float c = squeeze(u * 0.10), edge = squeeze(0.13);
  float open = u * (1.62 + 0.10 * c);
  float r = sin(open) * mix(1.0, 0.74, c * smoothstep(0.1, 0.9, u));
  float y = cos(open) * mix(0.62, 0.86, c) - 0.05;
  // the rim curls in after the squeeze and flares as it opens; it hangs in small lobes
  float rim = smoothstep(0.72, 1.0, u);
  r += rim * (0.07 - 0.24 * edge); y -= rim * rim * (0.10 + 0.13 * edge);
  float lobes = cos(phi * 16.0); r += rim * rim * 0.028 * lobes; y -= rim * rim * 0.040 * lobes;
  r *= 1.0 + 0.030 * sin(phi * 3.0 + seed + sway) * u + 0.018 * sin(phi * 5.0 - sway * 1.3 + seed) * u;
  return vec3(r * cos(phi), y, r * sin(phi));
}
// what hangs under it lags behind: it is where the bell was a moment ago, and the water moves it
vec3 trail(vec3 root, float s, float l, float k){
  float late = s * 0.85;
  float pull = squeeze(0.12 + late) - 0.35;
  vec3 p = root; p.y -= s * l * (1.0 + 0.07 * pull * (1.0 - s));
  float w = 0.30 * s * (0.4 + s);
  p.x += w * (sin(sway * 0.9 - s * 4.2 + k) * 0.55 + 0.30 * sin(sway * 1.7 - s * 8.0 + k * 2.3)) + root.x * 0.10 * pull * sin(min(s * 5.0, PI));
  p.z += w * (cos(sway * 0.8 - s * 3.6 + k * 1.7) * 0.55); return p;
}
vec3 arm(float s, float v, float k){
  float phi = (k + 0.5) * PI * 0.5; vec3 out_ = vec3(cos(phi), 0.0, sin(phi)), across = vec3(-sin(phi), 0.0, cos(phi));
  float l = hung * (0.80 + 0.35 * h1(k + 3.0));
  vec3 p = trail(out_ * 0.13 + vec3(0.0, 0.30, 0.0), s, l, k * 1.9 + seed);
  float wide = 0.23 * smoothstep(0.0, 0.12, s) * pow(1.0 - s, 0.8) + 0.010;
  // the frill: the edge is much longer than the middle, so it has to fold
  float edge = v * v; float ruffle = sin(s * 43.0 + 2.0 * sin(s * 11.0 + k) + k * 2.0 + v * 1.7 - sway * 0.7) + 0.55 * sin(s * 79.0 + 3.0 * sin(s * 17.0) + k + v * 2.6 + sway * 0.4);
  p += across * wide * v * (1.0 + 0.22 * sin(s * 31.0 + k * 3.0)) + out_ * wide * edge * ruffle * 0.42 + vec3(0.0, wide * edge * 0.30 * sin(s * 61.0 + v * 2.0 + k), 0.0);
  float turn = s * 5.0 + k + 0.4 * sin(sway * 0.6 + k); p.xz += wide * v * 0.6 * vec2(sin(turn), cos(turn)); return p;
}
vec3 thread(float s, float k){
  float phi = (k + 0.35 * h1(k)) / ${THREADS}.0 * 2.0 * PI; vec3 root = bell(0.985, phi);
  float l = hung * (0.35 + 0.95 * h1(k + 9.0) * h1(k + 4.0) + 0.2); vec3 p = trail(root, s, l, h1(k + 1.0) * 2.6 + phi * 0.5 + seed);
  // each has its own slow curls, looser toward its end
  float own = h1(k + 5.0) * 6.283; p.xz *= 1.0 - 0.45 * smoothstep(0.0, 0.8, s) * h1(k + 2.0);
  p.x += s * (0.10 + 0.16 * h1(k + 7.0)) * sin(s * (5.0 + 7.0 * h1(k + 6.0)) + own - sway * 0.8);
  p.y += s * 0.05 * sin(s * 13.0 + own * 2.0 - sway); p.z += s * 0.16 * cos(s * 6.0 + own - sway * 0.7); return p;
}
mat3 pose(){
  float a_ = cos(spin), b = sin(spin), c = cos(tilt), d = sin(tilt), e = cos(lean), f = sin(lean);
  return mat3(e, f, 0.0, -f, e, 0.0, 0.0, 0.0, 1.0) * mat3(1.0, 0.0, 0.0, 0.0, c, d, 0.0, -d, c) * mat3(a_, 0.0, -b, 0.0, 1.0, 0.0, b, 0.0, a_);
}
void main(){
  mat3 turn = pose(); vec3 p; thin = 1.0; id = floor(a.y); float v = (fract(a.y) - 0.25) * 4.0 - 1.0; on = vec2(a.x, v); face = vec3(0.0, 0.0, 1.0);
  float hang = 0.0;
  if (kind < 0.5) {
    float phi = a.y * 2.0 * PI; on = vec2(a.x, phi); p = turn * bell(a.x, phi);
    vec3 du = turn * bell(a.x + 0.01, phi) - p, dv = turn * bell(max(a.x, 0.02), phi + 0.02) - turn * bell(max(a.x, 0.02), phi);
    face = normalize(cross(du, dv) + 1e-7);
  } else if (kind < 1.5) {
    p = turn * arm(a.x, v, id); vec3 du = turn * arm(a.x + 0.004, v, id) - p, dv = turn * arm(a.x, v + 0.06, id) - p;
    face = normalize(cross(du, dv) + 1e-7); hang = a.x * hung;
  } else {
    p = turn * thread(a.x, id); vec2 along = normalize((turn * thread(a.x + 0.02, id) - p).xy + 1e-6);
    // never thinner than a pixel: a finer thread is only fainter
    float wide = size * 0.0085 * (1.0 - 0.6 * a.x); float shown = max(wide, dot1); thin = wide / shown;
    p.xy += vec2(-along.y, along.x) * v * shown / size; hang = a.x * hung;
  }
  // far down, the arms and the threads hang the way the water leaves them
  vec2 q = at + p.xy * size + drag * hang * hang * size;
  gl_Position = vec4(q / vec2(shape, 1.0) * 2.0 - 1.0, 0.0, 1.0);
}`;

const PAINT = `#version 300 es
precision highp float;
in vec2 on; in vec3 face; in float id, thin; out vec4 o;
uniform float kind, seed, up, veil, glow, beat; uniform vec3 skin, core, edge, frill, lit;
const float PI = 3.14159265;
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec3 c = vec3(0.0); float a = 0.0;
  float flat_ = abs(face.z); float soft_ = smoothstep(0.0, 0.16, flat_); float along = min(1.0 / max(flat_, 0.13), 7.0);
  // light falls from above: the side turned up is brighter
  float top = 0.62 + 0.38 * dot(face * sign(face.y + 1e-5), normalize(vec3(-0.25, 0.9, 0.35)));
  if (kind < 0.5) {
    float u = on.x, phi = on.y; vec2 flatp = u * vec2(cos(phi), sin(phi));
    float cloud = 0.75 + 0.5 * n2(flatp * 7.0 + seed) * n2(flatp * 23.0 + seed * 2.0);
    // the jelly is thick at the crown and thins to the rim
    float skin_ = 0.040 * along * cloud * mix(1.25, 0.6, u) * soft_;
    c += skin * skin_ * top; a += skin_ * 1.1;
    float rimlight = pow(1.0 - flat_, 3.0); rimlight *= soft_; c += edge * rimlight * 0.42 * top; a += rimlight * 0.28;
    // canals run from the middle to the rim and fork on the way
    float p16 = phi / (2.0 * PI) * 16.0; float d = abs(fract(p16) - 0.5) / 16.0 * 2.0 * PI * u;
    float fork = abs(abs(fract(p16 + 0.5) - 0.5) - 0.24 * smoothstep(0.45, 0.8, u)) / 16.0 * 2.0 * PI * u;
    float wander = 0.004 * sin(u * 40.0 + floor(p16) * 3.0);
    float w = fwidth(u) + 0.0065; float canal = exp(-pow((d + wander) / w, 2.0)) * 0.8 + exp(-pow(fork / w, 2.0)) * smoothstep(0.42, 0.55, u) * 0.6;
    canal *= smoothstep(0.24, 0.36, u) * smoothstep(1.0, 0.93, u) * min(1.0, 0.0065 / w * 1.6);
    c += mix(core, edge, 0.5) * canal * 0.085; a += canal * 0.07;
    // muscle: fine rings toward the rim, and the bright band of the rim itself
    float rings = (0.5 + 0.5 * sin(u * 210.0)) * smoothstep(0.62, 0.86, u) * smoothstep(0.99, 0.93, u); c += skin * rings * 0.018 * min(along, 3.0); 
    float band = exp(-pow((u - 0.965) / 0.022, 2.0)); c += edge * band * (0.10 + 0.05 * cos(phi * 16.0)); a += band * 0.12;
    // the four horseshoes, each open toward the middle
    float q = phi / (PI * 0.5); float turn = (fract(q) - 0.5) * PI * 0.5; vec2 m = u * vec2(cos(turn), sin(turn)) - vec2(0.315, 0.0);
    float fold = n2(vec2(atan(m.y, m.x) * 4.0 + 9.0, id + seed)) + 0.6 * n2(flatp * 40.0 + seed);
    float ring = length(m * vec2(1.0, 0.84)); float open = smoothstep(-0.02, -0.10, m.x) * smoothstep(0.10, 0.03, abs(m.y));
    float shoe = exp(-pow((ring - 0.128 - 0.018 * (fold - 0.8)) / (0.020 + 0.022 * fold), 2.0)) * (1.0 - open) * (0.55 + 0.55 * fold);
    float inside = smoothstep(0.17, 0.04, ring);
    c += core * (shoe * 0.40 + inside * 0.05) * glow; a += shoe * 0.42 + inside * 0.05;
    // light from within, gathered at the heart
    c += core * 0.13 * exp(-u * u * 7.0) * glow; a += 0.05 * exp(-u * u * 7.0);
    float speck = smoothstep(0.80, 0.95, n2(flatp * 46.0 + seed)) * smoothstep(0.95, 0.4, u); c += edge * speck * 0.05;
  } else if (kind < 1.5) {
    float s = on.x, v = on.y; float fold = min(along, 4.0) * (0.45 + 0.55 * abs(v)) * smoothstep(0.0, 0.2, flat_ + 0.05) * smoothstep(1.0, 0.86, abs(v));
    float cloud = 0.45 + 0.9 * n2(vec2(s * 46.0, v * 2.5 + id * 7.0 + seed));
    float fade = smoothstep(1.0, 0.45, s) * smoothstep(0.0, 0.05, s); float body = 0.062 * fold * cloud * fade;
    float spine = exp(-v * v * 9.0) * 0.055 * fade;
    c = frill * (body + spine) * top * 1.5 + core * glow * 0.16 * exp(-s * 7.0) * fade; a = (body + spine) * 1.25;
  } else {
    float s = on.x; float soft = smoothstep(1.0, 0.3, abs(on.y)); float fade = smoothstep(1.0, 0.25, s) * smoothstep(0.0, 0.02, s);
    float bead = 0.75 + 0.5 * n2(vec2(s * 120.0, id)); a = soft * fade * thin * 0.34 * bead * (0.35 + 0.9 * h2(vec2(id, 3.7))); c = mix(edge, frill, 0.35) * a * 0.95;
  }
  c *= lit; o = vec4(c * up, clamp(a * veil, 0.0, 0.94) * up);
}`;

/** One animal at one moment. */
export interface Jelly {
  at: readonly [number, number];
  /** Half its bell's width, in heights of the card. */
  size: number;
  /** Where it is in its beat, 0 to 1. */
  beat: number;
  lean: number;
  tilt: number;
  spin: number;
  sway: number;
  /** How long what hangs under it is, against its bell. */
  hung: number;
  seed: number;
  drag: readonly [number, number];
  up: number;
}

export interface Skin {
  skin: readonly number[];
  core: readonly number[];
  edge: readonly number[];
  frill: readonly number[];
  /** How much it hides of the water behind it. */
  veil: number;
  glow: number;
}

export function jellies(stage: Stage) {
  const { gl } = stage;
  const paint = stage.program(PAINT, PLACE);
  /** `ribbons` strips, each so many steps long and across; a bell is one strip closed round. */
  const strips = (ribbons: number, along: number, across: number, round = false) => {
    const corners: number[] = [];
    const order: number[] = [];
    for (let r = 0; r < ribbons; r++) {
      const first = corners.length / 2;
      for (let j = 0; j <= across; j++)
        for (let i = 0; i <= along; i++)
          corners.push(i / along, round ? j / across : r + 0.25 + (0.5 * j) / across);
      for (let j = 0; j < across; j++)
        for (let i = 0; i < along; i++) {
          const a = first + j * (along + 1) + i;
          const b = a + along + 1;
          order.push(a, a + 1, b, b, a + 1, b + 1);
        }
    }
    const net = gl.createVertexArray();
    gl.bindVertexArray(net);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW);
    return () => {
      gl.bindVertexArray(net);
      gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0);
    };
  };
  const parts = [
    [2, strips(THREADS, 18, 1)],
    [1, strips(ARMS, 84, 5)],
    [0, strips(1, 20, 80, true)],
  ] as const;
  // a small one needs fewer corners to be as smooth
  const small = [
    [2, strips(22, 10, 1)],
    [1, strips(ARMS, 44, 3)],
    [0, strips(1, 11, 48, true)],
  ] as const;

  /** Paints one into the picture in use; `tall` is that picture's height in pixels. */
  return (jelly: Jelly, skin: Skin, lit: readonly number[], tall: number) => {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const [kind, draw] of jelly.size * tall > 48 ? parts : small) {
      paint.use({ ...jelly, ...skin, lit, kind, shape: stage.shape, dot1: 0.62 / tall });
      draw();
    }
    gl.disable(gl.BLEND);
  };
}
