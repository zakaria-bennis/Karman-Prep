// One dandelion seed: a parachute of fine hairs, each with finer ones along it, a thread, and the seed that hangs from
// it. The hairs are drawn once into a picture in four variants; every seed wears one of them on a shallow dish.
import type { Stage, Target } from "../stage";
import { mesh } from "../bloom/mesh";

/** Numbers that say where one seed is: hub (3), radius of its parachute; axis (3), spin; brightness, cover, how far out
 *  of focus, length of its thread. */
export const NUMBERS = 12;
const SIZE = 1024;
const AROUND = 18;
const OUT = [0.02, 0.4, 0.72, 1.02];

const chance = (seed: number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

/** Draws the four parachutes, white on clear, seen from above. */
function hairs(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("no pen");
  const next = chance(2024);
  const half = SIZE / 4;
  pen.lineCap = "round";
  for (let k = 0; k < 4; k++) {
    const cx = half * (1 + 2 * (k % 2));
    const cy = half * (1 + 2 * Math.floor(k / 2));
    const many = 74 + k * 5;
    for (let i = 0; i < many; i++) {
      const a = ((i + (next() - 0.5) * 1.1) / many) * Math.PI * 2;
      const long = half * (0.8 + 0.16 * next()) * (next() < 0.07 ? 0.7 : 1);
      const bend = (next() - 0.5) * 0.24;
      const at = (v: number) => {
        const b = a + bend * v * v;
        return [cx + Math.cos(b) * long * v, cy + Math.sin(b) * long * v] as const;
      };
      // the hair itself, thinner toward its end
      for (let j = 0; j < 8; j++) {
        pen.strokeStyle = `rgb(255 255 255 / ${0.95 - 0.05 * j})`;
        pen.lineWidth = 2.7 - 0.2 * j;
        pen.beginPath();
        pen.moveTo(...at(0.02 + j * 0.1225));
        pen.lineTo(...at(0.02 + (j + 1) * 0.1225));
        pen.stroke();
      }
      // and the down along it
      pen.lineWidth = 1;
      for (let j = 0; j < 26; j++) {
        const v = 0.2 + 0.8 * next();
        const [x, y] = at(v);
        const to = a + (next() < 0.5 ? -1 : 1) * (0.5 + 0.5 * next());
        const reach = half * (0.022 + 0.03 * next());
        pen.strokeStyle = `rgb(255 255 255 / ${0.22 + 0.3 * next()})`;
        pen.beginPath();
        pen.moveTo(x, y);
        pen.lineTo(x + Math.cos(to) * reach, y + Math.sin(to) * reach);
        pen.stroke();
      }
    }
    const hub = pen.createRadialGradient(cx, cy, 0, cx, cy, half * 0.09);
    hub.addColorStop(0, "rgb(255 255 255 / 1)");
    hub.addColorStop(1, "rgb(255 255 255 / 0)");
    pen.fillStyle = hub;
    pen.fillRect(cx - half * 0.1, cy - half * 0.1, half * 0.2, half * 0.2);
  }
  return canvas;
}

function picture(stage: Stage): WebGLTexture {
  const { gl } = stage;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, covers(hairs()));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  // seen aslant the hairs stay hairs
  const slant = gl.getExtension("EXT_texture_filter_anisotropic");
  if (slant) gl.texParameterf(gl.TEXTURE_2D, slant.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return tex;
}

/** The drawing on black, so its cover can be read from one channel. */
function covers(drawn: HTMLCanvasElement): HTMLCanvasElement {
  const pen = drawn.getContext("2d");
  if (pen) {
    pen.globalCompositeOperation = "destination-over";
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, SIZE, SIZE);
  }
  return drawn;
}

const TURN = `
uniform float shape;
vec4 card(vec3 p){ return vec4(p.xy * vec2(2.0 / shape, 2.0) - 1.0, 0.0, 1.0); }
void sides(vec3 axis, float spin, out vec3 a, out vec3 b){
  a = normalize(cross(axis, abs(axis.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))); b = cross(axis, a);
  float c = cos(spin), s = sin(spin); vec3 k = a * c + b * s; b = b * c - a * s; a = k;
}`;
const DISH = `#version 300 es
in vec2 corner; in vec4 hub, axis, how;
out vec2 at; out float r; out vec3 n; flat out vec4 state; flat out float which; out vec2 place;
${TURN}
void main(){
  vec3 a, b; sides(axis.xyz, axis.w, a, b); r = corner.x; vec2 q = r * vec2(cos(corner.y), sin(corner.y));
  // the hairs rise from the hub like the ribs of an umbrella blown a little inside out
  vec3 p = hub.xyz + hub.w * (a * q.x + b * q.y + axis.xyz * (0.34 * r * r - 0.05 * r));
  which = mod(floor(axis.w * 7.0), 4.0); at = (vec2(mod(which, 2.0), floor(which * 0.5)) + 0.5 + 0.5 * q * 0.98) * 0.5;
  n = normalize(axis.xyz - 0.6 * r * (a * cos(corner.y) + b * sin(corner.y))); state = how; place = p.xy; gl_Position = card(p);
}`;
const DISH_PAINT = `#version 300 es
precision highp float; in vec2 at, place; in float r; in vec3 n; flat in vec4 state; flat in float which; out vec4 o;
uniform sampler2D hairs; uniform vec3 beam, sky; uniform vec2 sun;
void main(){
  float k = texture(hairs, at, state.z).r; k = pow(k, mix(1.25, 1.0, min(1.0, state.z)));
  vec2 d = place - sun; float toward = exp(-dot(d, d) * 0.16);
  // a hair lit from behind is brightest aslant, and near the light
  float slant = 1.0 - abs(normalize(n).z); vec3 c = sky + beam * (0.30 + 1.0 * toward) * (0.36 + 1.3 * slant * slant);
  float a = min(1.0, k * state.y); o = vec4(c * state.x, 1.0) * a;
}`;
const THREAD = `#version 300 es
in vec2 corner; in vec4 hub, axis, how;
out float along, over, wide; flat out vec4 state; flat out float big; out vec2 place;
${TURN}
uniform float pixel;
void main(){
  along = corner.y; float seed = hub.w * 0.50, whole = how.w + seed, d = along * whole; big = whole;
  vec3 p = hub.xyz - axis.xyz * d; vec2 way = axis.xy; float l = length(way); way = l > 1e-3 ? way / l : vec2(0.0, 1.0);
  // a thread, and at its end the seed: a small ribbed spindle
  float s = clamp((d - how.w) / seed, 0.0, 1.0); wide = hub.w * (0.009 + 0.040 * smoothstep(0.0, 0.45, s) * smoothstep(1.02, 0.62, s));
  float soft = pixel * (0.8 + how.z * 1.5); float reach = wide + soft; over = corner.x * reach / max(wide, soft * 0.6); 
  p.xy += vec2(-way.y, way.x) * corner.x * reach; state = how; state.y *= min(1.0, wide / (soft * 0.6)); along = s; place = p.xy; gl_Position = card(p);
}`;
const THREAD_PAINT = `#version 300 es
precision highp float; in float along, over, wide; in vec2 place; flat in vec4 state; flat in float big; out vec4 o;
uniform vec3 beam, sky, husk; uniform vec2 sun;
void main(){
  float a = smoothstep(1.25, 0.6, abs(over)) * state.y; vec2 d = place - sun; float toward = exp(-dot(d, d) * 0.16);
  float ribs = 0.84 + 0.16 * sin(over * 7.0); vec3 thread = (sky + beam * (0.3 + 0.6 * toward)) * vec3(0.80, 0.78, 0.62);
  vec3 seed = husk * (sky * 1.2 + beam * (0.25 + 0.9 * smoothstep(0.3, 1.0, abs(over)))) * ribs;
  o = vec4(mix(thread, seed, smoothstep(0.02, 0.16, along)) * state.x, 1.0) * a;
}`;

export interface Light {
  /** The color of the light from behind, and of the air all round. */
  beam: readonly [number, number, number];
  sky: readonly [number, number, number];
  husk: readonly [number, number, number];
}

/** Draws many seeds, the first in the list behind. */
export function parachutes(stage: Stage, most: number, light: Light) {
  const { gl } = stage;
  const { shape } = stage;
  const seeds = new Float32Array(most * NUMBERS);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.DYNAMIC_DRAW);
  const dish: number[] = [];
  const dishFaces: number[] = [];
  const row = AROUND + 1;
  OUT.forEach((r, j) => {
    for (let i = 0; i <= AROUND; i++) {
      dish.push(r, (i / AROUND) * Math.PI * 2);
      const a = j * row + i;
      if (j && i < AROUND) dishFaces.push(a - row, a, a + 1, a - row, a + 1, a - row + 1);
    }
  });
  const thread: number[] = [];
  const threadFaces: number[] = [];
  for (let j = 0; j <= 14; j++) {
    // most of the steps are in the seed
    const v = j < 3 ? j * 0.2 : 0.4 + ((j - 2) / 12) * 0.6;
    thread.push(-1, v, 1, v);
    const a = j * 2;
    if (j) threadFaces.push(a - 2, a - 1, a, a - 1, a + 1, a);
  }
  const make = (corners: number[], faces: number[]) =>
    mesh(
      stage,
      [
        { data: new Float32Array(corners), size: 2 },
        ...Array.from({ length: 3 }, () => ({ data: seeds, size: 4, each: true, live: true })),
      ],
      new Uint32Array(faces)
    );
  const [dishes, threads] = [make(dish, dishFaces), make(thread, threadFaces)];
  const tex = picture(stage);
  const inputs = ["corner", "hub", "axis", "how"];
  const paintDish = stage.program(DISH_PAINT, DISH, inputs);
  const paintThread = stage.program(THREAD_PAINT, THREAD, inputs);
  const lists = [0, 1, 2].map(() => new Float32Array(most * 4));
  return {
    seeds,
    draw(to: Target, count: number, sun: readonly [number, number], clear: boolean) {
      for (let i = 0; i < count; i++)
        for (let k = 0; k < 12; k++) lists[k >> 2][i * 4 + (k & 3)] = seeds[i * NUMBERS + k];
      for (const thing of [dishes, threads]) lists.forEach((list, k) => thing.set(k + 1, list));
      stage.into(to);
      if (clear) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      paintThread.use({ ...light, sun, shape, pixel: 1 / to.h });
      threads.draw(count);
      paintDish.use({ ...light, sun, shape, hairs: tex });
      dishes.draw(count);
      gl.disable(gl.BLEND);
    },
  };
}
