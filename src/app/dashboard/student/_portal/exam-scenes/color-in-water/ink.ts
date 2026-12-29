// Ink falling through still water. How it falls was worked out beforehand, in three dimensions (color-in-water-flow.py):
// sixteen moments of it, each a picture of how much ink stands at every point, and how it is moving there. Here it is
// carried from one moment to the next along its own motion. Every pour lives its slow life, thins out into the water
// as real ink does, and by then the next has come down beside it.
import type { Stage, Target } from "../stage";

export interface Pour {
  /** Where it falls, in heights of the card: sideways, and how high its middle stands at the middle of its life. */
  at: readonly [number, number];
  /** How large: the width of the tank it was worked out in, in heights of the card. */
  size: number;
  /** 0 is a single drop, 1 several close together. */
  kind: 0 | 1;
  dye: number;
  /** When it comes on the way to exam day, 0 to 1. */
  from: number;
  /** Seconds from one fall to the next, and where in that it begins. */
  every: number;
  begins: number;
  /** How far behind it is, 0 to 1: further is softer and paler. */
  far: number;
  strong: number;
}

const PLACE = `#version 300 es
precision highp float; in vec2 a; uniform vec2 at, flip; uniform float shape, size; out vec2 q;
void main(){
  // the thread it hangs from goes on up, out of the picture
  vec2 p = a * vec2(0.5, a.y > 0.0 ? 1.4 : 0.5); q = vec2(0.5 + p.x, 0.5 - p.y);
  vec2 w = at + size * mat2(flip.x, flip.y, -flip.y, flip.x) * p;
  gl_Position = vec4(w / vec2(shape, 1.0) * 2.0 - 1.0, 0.0, 1.0);
}`;

const PAINT = `#version 300 es
precision highp float; in vec2 q; out vec4 o;
uniform sampler2D ink, way; uniform float moment, soft, strong, mirror, sinks, t, seed, thread; uniform vec3 dye;
vec2 cell(vec2 p, float k){ vec2 c = vec2(mod(k, 4.0), floor(k / 4.0)); p = clamp(p, 0.006, 0.994); return vec2((c.x + p.x) / 4.0, 1.0 - (c.y + p.y) / 4.0); }
float inkAt(vec2 p, float k){ float c = texture(ink, cell(p, k), soft).r; c = max(0.0, c - 0.012); return c * c * 34.0 * smoothstep(0.0, 0.05, min(p.x, 1.0 - p.x)) * smoothstep(1.0, 0.95, p.y); }
vec2 wayAt(vec2 p, float k){ return (texture(way, cell(clamp(p, 0.02, 0.98), k)).rg - 0.502) * 1.8 * 0.225 - vec2(0.0, sinks); }
void main(){
  vec2 p = vec2(mirror > 0.0 ? q.x : 1.0 - q.x, q.y);
  // the water of the tank turns a little too, so nothing in it stands quite still
  p += 0.010 * vec2(sin(p.y * 7.0 + t * 0.21 + seed), sin(p.x * 6.0 - t * 0.17 + seed)) * smoothstep(0.0, 0.4, p.y);
  float k = min(floor(moment), 14.0), f = moment - k;
  vec2 va = wayAt(p, k), vb = wayAt(p, k + 1.0);
  // follow the motion back, twice, so a curl is followed round and not cut across
  va = wayAt(p - va * f * 0.5, k); vb = wayAt(p + vb * (1.0 - f) * 0.5, k + 1.0);
  float d = mix(inkAt(p - va * f, k), inkAt(p + vb * (1.0 - f), k + 1.0), smoothstep(0.0, 1.0, f));
  // a single drop still hangs on the fine thread it came down on, until that has thinned away
  float sway = 0.5 + 0.005 * sin(q.y * 9.0 + t * 0.23 + seed) + 0.003 * sin(q.y * 23.0 - t * 0.31);
  float line = (p.x - sway) / 0.0042; d += thread * exp(-line * line) * smoothstep(0.46, 0.26, p.y) * (0.75 + 0.25 * sin(q.y * 31.0 + seed));
  d *= strong; o = vec4(dye * d, d);
}`;

const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const speck = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/** How far the window sinks in the tank from one moment to the next, for each kind (color-in-water-pack.py). */
const SINKS = [0.0489, 0.0533] as const;

export async function inks(stage: Stage) {
  const { gl, shape } = stage;
  const small = stage.canvas.width > 1300 ? "" : "-small";
  const at = (name: string) => stage.picture(`/exam-scenes/color-in-water/${name}.webp`);
  const [drop, cloud, dropWay, cloudWay] = await Promise.all(
    [`drop${small}`, `cloud${small}`, "drop-way", "cloud-way"].map(at)
  );
  const pictures = [
    { ink: drop, way: dropWay },
    { ink: cloud, way: cloudWay },
  ] as const;
  const paint = stage.program(PAINT, PLACE);
  const square = gl.createVertexArray();
  gl.bindVertexArray(square);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const corners = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
  gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  /** Lays all the ink of this moment into `to`: how much of each dye's color, and how much ink, over each other. */
  return (
    to: Target,
    pours: readonly Pour[],
    dyes: readonly (readonly number[])[],
    t: number,
    near: number
  ) => {
    stage.into(to);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(square);
    pours.forEach((pour, i) => {
      const here = smooth(pour.from, pour.from + 0.12, near);
      if (here === 0) return;
      // two falls take turns: one thins out while the other comes
      for (const turn of [0, 1]) {
        const lives = t / (2 * pour.every) + pour.begins + turn * 0.5;
        const life = lives - Math.floor(lives);
        // it comes down from above, slower and slower; of its own time each is there a little longer than half
        const age = life / 0.64;
        if (age >= 1) continue;
        const shown = smooth(0, 0.12, age) * smooth(1, 0.74, age);
        const own = i * 7.3 + turn * 3.1 + Math.floor(lives) * 1.7;
        const tilt = (speck(own) - 0.5) * 0.3;
        const sideways = (speck(own + 1) - 0.5) * 0.3 * pour.size * 0.3;
        paint.use({
          ...pictures[pour.kind],
          at: [
            pour.at[0] + sideways,
            pour.at[1] + pour.size * (0.12 * (0.5 - age) + 0.6 * (1 - age) ** 5),
          ],
          flip: [Math.cos(tilt), Math.sin(tilt)],
          mirror: speck(own + 2) - 0.5,
          shape,
          size: pour.size,
          moment: 14.98 * (0.06 + 0.94 * age),
          soft: pour.far * 2.6 - 0.3,
          strong: shown * here * pour.strong,
          sinks: SINKS[pour.kind],
          dye: dyes[pour.dye],
          t,
          thread: pour.kind === 0 ? 7 * smooth(0.95, 0.35, age) : 0,
          seed: own % 6.28,
        });
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
    });
    gl.disable(gl.BLEND);
  };
}
