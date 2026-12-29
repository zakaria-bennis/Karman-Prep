// A murmuration: one great shape of thousands of starlings that folds, thins and thickens. Where every bird is
// follows from the time alone, so the flock is whole in its first picture and the same on every screen. Each bird has
// a place in a sheet that turns within itself; the sheet twists, bends and is pinched, and waves of closeness run
// through it. Where it is seen edge on, or a wave folds it over, the birds stand dark together, as in life.
import type { Stage, Target } from "../stage";

/** How many fly on exam day. */
const MANY = 12000;
/** ... and on a narrow card, where as many would be one dark cloth. */
const FEWER = 6500;

const BIRD_AT = `#version 300 es
precision highp float;
in vec4 seat; in vec4 own;
flat out float room; flat out vec2 left, right, nose, tail; flat out vec2 look; flat out float fat;
uniform float t, size, grow; uniform vec2 card, middle, spread;
/* where a bird is, in heights of the card, z toward us */
vec3 fly(float t){
  float turn = seat.y + t * 0.13 * (1.25 - 0.45 * seat.x);
  float u = seat.x * cos(turn), v = seat.x * sin(turn), w = seat.z;
  // waves of closeness; where they are strongest the sheet folds over itself
  u += 0.120 * sin(u * 6.2 - t * 0.62 + v * 1.3) + 0.045 * sin(u * 15.0 + t * 0.95 + v * 4.0);
  v += 0.110 * sin(v * 5.3 + u * 3.1 - t * 0.71 + 1.0) + 0.040 * sin(v * 13.0 - u * 9.0 + t * 1.1);
  float twist = 0.55 + 1.15 * sin(t * 0.121 + 0.7) * u + 0.75 * sin(u * 2.3 - t * 0.247) + 0.5 * sin(t * 0.173);
  float c = cos(twist), s = sin(twist);
  float y = v * c - w * 0.34 * s, z = v * s + w * 0.34 * c;
  // thick here and thin there, and never for long
  float neck = 0.62 + 0.40 * sin(u * 3.3 - t * 0.31 + 0.9 * sin(t * 0.137)) + 0.16 * sin(u * 7.1 + t * 0.43);
  float spine = 0.31 * sin(u * 2.2 + t * 0.233 + 0.4) + 0.16 * sin(u * 4.4 - t * 0.371 + 1.9);
  float x = u * (1.0 + 0.13 * sin(t * 0.193)) + 0.16 * y * sin(u * 2.6 - t * 0.29) + 0.05 * sin(t * 0.21);
  y = y * neck + spine;
  // nobody keeps the line to a hair, and a few always hang behind
  vec3 loose = vec3(sin(t * 0.9 * own.y + own.x * 40.0), sin(t * 1.1 * own.x + own.y * 50.0), sin(t * own.z + own.x * 20.0));
  float stray = 0.012 + 0.16 * pow(own.z, 9.0) + (1.0 - grow) * 0.05;
  return vec3(x, y, z) + loose * stray;
}
vec2 onCard(vec3 p){ return middle + p.xy * spread * (1.0 + 0.10 * p.z); }
void main(){
  vec3 p = fly(t), q = fly(t + 0.05);
  vec2 here = onCard(p) * card.y; vec2 gone = (onCard(q) - onCard(p));
  float way = atan(gone.y * 1.0, gone.x * 1.0);
  float speed = length(gone);
  // near ones are larger; seen nearly from the side, so they are longer than high
  float big = size * (1.0 + 0.45 * p.z) * (0.82 + 0.36 * own.w);
  vec3 along = normalize(vec3(cos(way), sin(way) * 0.75, 0.55 * sin(own.x * 9.0 + t * 0.2)));
  float bank = 0.9 * sin(t * 0.62 + seat.x * 5.0 + seat.y) + 0.5;
  vec3 side = normalize(vec3(-along.y * 0.4, 0.30 * bank, 1.0)); side = normalize(side - along * dot(side, along));
  vec3 up = cross(side, along); up *= sign(up.y + 1e-4);
  float beat = t * (26.0 + 8.0 * own.x) + own.y * 60.0;
  float flap = smoothstep(-0.55, 0.1, sin(t * 1.3 * (0.6 + own.x) + own.w * 40.0)) * sin(beat) * 0.95 + 0.12;
  vec3 reach = side * cos(flap) + up * sin(flap), other = -side * cos(flap) + up * sin(flap);
  right = (reach * 1.0 - along * 0.30).xy * big; left = (other * 1.0 - along * 0.30).xy * big;
  nose = along.xy * 0.42 * big; tail = -along.xy * 0.48 * big;
  fat = 0.15 * big;
  room = big * 1.15 + 1.5;
  float alive = step(own.w * 0.0 + seat.w, grow);
  gl_PointSize = 2.0 * room;
  look = vec2(p.z, big);
  gl_Position = vec4(here / card * 2.0 - 1.0, 0.0, 1.0);
  if (alive < 0.5) gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
}`;

const BIRD = `#version 300 es
precision highp float;
flat in float room; flat in vec2 left, right, nose, tail; flat in vec2 look; flat in float fat; out vec4 o;
/* how far a point is from a limb that narrows from its root to its tip */
float limb(vec2 p, vec2 a, vec2 b, float wa, float wb){
  vec2 d = b - a; float k = clamp(dot(p - a, d) / max(dot(d, d), 1e-4), 0.0, 1.0);
  return length(p - a - d * k) - mix(wa, wb, k);
}
void main(){
  vec2 at = (gl_PointCoord * 2.0 - 1.0) * vec2(room, -room);
  vec2 root = (nose - tail) * 0.10;
  float d = min(limb(at, tail, nose, fat * 0.55, fat * 0.75), min(limb(at, root, left, fat * 1.15, 0.0), limb(at, root, right, fat * 1.15, 0.0)));
  float a = smoothstep(0.65, -0.65, d) * min(1.0, 0.45 + look.y * 0.11);
  if (a < 0.01) discard;
  o = vec4(a * smoothstep(-1.4, 1.2, look.x), 0.0, 0.0, a);
}`;

/** Numbers that look like chance and are the same every time (a low-discrepancy row, so no clumps by accident). */
function seats(): Float32Array {
  const out = new Float32Array(MANY * 8);
  let a = 7;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let v = Math.imul(a ^ (a >>> 15), 1 | a);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < MANY; i++) {
    const from = Math.sqrt((i * 0.7548776662 + 0.31) % 1);
    out.set(
      [
        from,
        ((i * 0.5698402909) % 1) * 6.2832,
        next() * 2 - 1,
        i / MANY,
        next(),
        next(),
        next(),
        next(),
      ],
      i * 8
    );
  }
  return out;
}

export interface Flight {
  /** Where the flock's middle is, in heights of the card from its lower left. */
  middle: readonly [number, number];
  /** How far it reaches from there on exam day, sideways and up, in heights of the card. */
  spread: readonly [number, number];
  /** A bird's wing on exam day, in points of the canvas. */
  wing: number;
}

/** Where the flock flies: between the words and the button, and on a narrow card also over the button. */
export const flightOf = (shape: number, high: number): Flight =>
  shape < 5
    ? { middle: [0.53 * shape, 0.68], spread: [0.95, 0.42], wing: high * 0.017 }
    : { middle: [0.575 * shape, 0.655], spread: [2.15, 0.4], wing: high * 0.0155 };

export function flock(stage: Stage, { middle, spread, wing }: Flight) {
  const { gl } = stage;
  const most = stage.shape < 5 ? FEWER : MANY;
  const bird = stage.program(BIRD, BIRD_AT, ["seat", "own"]);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, seats(), gl.STATIC_DRAW);
  for (const at of [0, 1]) {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 32, at * 16);
  }
  return (to: Target, t: number, near: number) => {
    // a few dozen at first, then every day several times as many
    const grown = Math.min(1, Math.max(0, (near - 1 / 7) * (7 / 6)));
    const many = Math.min(most, 60 * (most / 60) ** (grown ** 0.8));
    const wide = 0.5 + 0.5 * grown ** 0.6;
    stage.into(to);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    bird.use({
      t,
      grow: many / MANY,
      card: [to.w, to.h],
      middle,
      spread: [spread[0] * wide, spread[1] * (0.8 + 0.2 * grown)],
      size: wing * (1 + 1.5 * (1 - grown) ** 1.6) * (to.w / stage.canvas.width),
    });
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.POINTS, 0, Math.ceil(many));
    gl.disable(gl.BLEND);
  };
}
