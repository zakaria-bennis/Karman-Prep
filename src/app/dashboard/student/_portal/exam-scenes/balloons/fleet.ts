// Which balloons are up, and where: composed by hand, the first ones where the card is free of words, the far ones
// small and pale over the valley. They drift, rise and sink a little, and turn slowly.
import type { Stage, Target } from "../stage";
import { BALLOON, FOOT } from "./balloon";

/** Across the card, how high the middle of its envelope is (0 to 1 each), how tall that is, its pattern and its dye. */
type Place = readonly [number, number, number, number, number];
const WIDE: readonly Place[] = [
  [0.565, 0.6, 0.6, 0, 0],
  [0.69, 0.655, 0.34, 2, 4],
  [0.482, 0.68, 0.27, 1, 1],
  [0.752, 0.47, 0.23, 3, 3],
  [0.632, 0.42, 0.18, 4, 5],
  [0.41, 0.56, 0.5, 5, 3],
  [0.8, 0.66, 0.54, 1, 0],
  [0.524, 0.385, 0.12, 0, 1],
  [0.655, 0.88, 0.16, 0, 7],
  [0.716, 0.345, 0.105, 2, 0],
  [0.45, 0.88, 0.14, 3, 0],
  [0.61, 0.8, 0.12, 5, 1],
  [0.345, 0.76, 0.24, 2, 1],
  [0.842, 0.43, 0.15, 0, 3],
  [0.765, 0.89, 0.12, 3, 1],
  [0.285, 0.58, 0.17, 1, 5],
  [0.776, 0.35, 0.085, 0, 4],
  [0.545, 0.32, 0.065, 1, 1],
  [0.592, 0.335, 0.08, 3, 0],
  [0.873, 0.33, 0.09, 5, 4],
  [0.66, 0.31, 0.055, 0, 0],
  [0.2, 0.8, 0.26, 3, 4],
  [0.1, 0.6, 0.15, 0, 1],
  [0.372, 0.4, 0.1, 4, 0],
  [0.735, 0.82, 0.1, 1, 3],
  [0.503, 0.5, 0.085, 2, 5],
  [0.682, 0.45, 0.075, 5, 0],
  [0.857, 0.76, 0.3, 4, 1],
];
const NARROW: readonly Place[] = [
  [0.475, 0.6, 0.5, 0, 0],
  [0.645, 0.86, 0.2, 2, 4],
  [0.36, 0.8, 0.24, 1, 1],
  [0.72, 0.89, 0.16, 5, 3],
  [0.555, 0.42, 0.17, 3, 3],
  [0.87, 0.85, 0.24, 1, 0],
  [0.375, 0.45, 0.17, 4, 5],
  [0.3, 0.88, 0.16, 0, 7],
  [0.6, 0.42, 0.09, 0, 1],
  [0.52, 0.93, 0.13, 5, 1],
  [0.585, 0.29, 0.085, 1, 1],
  [0.78, 0.3, 0.075, 2, 0],
  [0.415, 0.3, 0.09, 3, 0],
  [0.9, 0.31, 0.08, 0, 3],
  [0.35, 0.32, 0.06, 5, 0],
  [0.66, 0.93, 0.08, 3, 1],
  [0.2, 0.78, 0.12, 2, 5],
  [0.08, 0.86, 0.17, 3, 4],
  [0.592, 0.7, 0.38, 5, 3],
  [0.392, 0.47, 0.35, 4, 1],
  [0.795, 0.88, 0.18, 4, 1],
  [0.955, 0.87, 0.2, 3, 5],
  [0.655, 0.2, 0.1, 1, 0],
  [0.845, 0.2, 0.09, 0, 4],
  [0.5, 0.24, 0.1, 4, 1],
  [0.44, 0.9, 0.13, 2, 0],
];
const EACH = 12;

const SHAPE_AT = `#version 300 es
precision highp float;
in vec4 spot; in vec4 own; in vec4 cloth_;
out vec2 q; flat out vec4 how; flat out vec4 what; flat out float high;
uniform vec2 card;
void main(){
  vec2 c = vec2(gl_VertexID % 2, gl_VertexID / 2);
  // room for the envelope and all that hangs under it
  q = vec2(mix(-0.47, 0.47, c.x), mix(${(FOOT - 0.03).toFixed(3)}, 1.05, c.y));
  how = own; what = cloth_; high = spot.y;
  vec2 lean = vec2(q.x * cos(spot.w) - (q.y - 0.5) * sin(spot.w), (q.y - 0.5) * cos(spot.w) + q.x * sin(spot.w));
  gl_Position = vec4((vec2(spot.x * card.x / card.y, spot.y) + lean * spot.z) / vec2(card.x / card.y, 1.0) * 2.0 - 1.0, 0.0, 1.0);
}`;
const SHAPE = `#version 300 es
precision highp float;
in vec2 q; flat in vec4 how; flat in vec4 what; flat in float high; out vec4 o;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
${BALLOON}
void main(){
  o = balloon(q, how.y, how.x, what.xy, how.z, what.z);
  // the farther off, the more morning air before it
  o.rgb = mix(o.rgb, air * o.a, what.w);
  o *= how.w;
}`;

export interface Weather {
  /** Where the sun stands from the balloons: sideways, up, away from us. */
  sun: readonly [number, number, number];
  sunlight: readonly [number, number, number];
  above: readonly [number, number, number];
  below: readonly [number, number, number];
  air: readonly [number, number, number];
  /** How brightly the burners show through the cloth. */
  inner: number;
  /** How much air stands before the farthest. */
  haze: number;
}

/** A burner's flame: a breath of three seconds or so, then a while of nothing; each balloon in its own turn. */
export function burning(t: number, i: number): number {
  const every = 7.5 + ((i * 2.37) % 4);
  const at = (t + i * 2.9 + 1.4) % every;
  const up = Math.min(1, at / 0.35);
  // cloth and air stay warm in between; the first balloon, which is alone at first, never goes quite dark
  const ember = i === 0 ? 0.32 : 0.07;
  const flame =
    at < 2.8 ? up * (0.9 + 0.1 * Math.sin(t * 23 + i) * up) : Math.exp(-(at - 2.8) / 0.7);
  return ember + (1 - ember) * flame;
}

export function fleet(stage: Stage, weather: Weather) {
  const { gl, canvas } = stage;
  const places = stage.shape < 5 ? NARROW : WIDE;
  const shape = stage.program(SHAPE, SHAPE_AT, ["spot", "own", "cloth_"]);
  // the smallest first: they are the farthest
  const order = places.map((_, i) => i).sort((a, b) => places[a][2] - places[b][2]);
  const numbers = new Float32Array(places.length * EACH);
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, numbers.byteLength, gl.DYNAMIC_DRAW);
  for (const at of [0, 1, 2]) {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 4, gl.FLOAT, false, EACH * 4, at * 16);
    gl.vertexAttribDivisor(at, 1);
  }
  return (to: Target, t: number, near: number) => {
    const grown = Math.min(1, Math.max(0, (near - 1 / 7) * (7 / 6)));
    // a narrow card is soon full, so there most of them wait for the day itself
    const count = 1 + (places.length - 1) * grown ** (stage.shape < 5 ? 2.3 : 1.35);
    const roam = stage.shape < 5 ? 0.036 : 0.3 / stage.shape;
    let n = 0;
    for (const i of order) {
      const here = Math.min(1, Math.max(0, count - i));
      if (here <= 0) continue;
      const [x, y, size, pattern, dye] = places[i];
      const { sin } = Math;
      const near_ = 0.25 + size;
      const sway = sin(t * 0.043 + i * 1.9) * 0.6 + sin(t * 0.071 + i * 4.1) * 0.4;
      const lift = sin(t * 0.058 + i * 2.7) * 0.6 + sin(t * 0.097 + i) * 0.4;
      // a new one comes up from a little lower
      const rise = (1 - here) ** 2 * -0.12;
      const px = size * canvas.height;
      numbers.set(
        [
          x + sway * near_ * roam,
          y + lift * near_ * 0.045 + rise,
          size,
          sin(t * 0.31 + i * 2.2) * 0.012,
          t * (0.025 + 0.02 * ((i * 0.37) % 1)) * (i % 3 === 1 ? -1 : 1) + i * 1.7,
          0.1 + 0.2 * (y - 0.3),
          burning(t, i),
          Math.min(1, here * 1.6),
          pattern,
          dye,
          1 / px,
          weather.haze * Math.min(1, Math.max(0, 1.08 - size * 2.6)) ** 1.5,
        ],
        n * EACH
      );
      n++;
    }
    stage.into(to);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const { haze: _, ...light } = weather;
    shape.use({ ...light, card: [canvas.width, canvas.height] });
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, numbers, 0, n * EACH);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.disable(gl.BLEND);
  };
}
