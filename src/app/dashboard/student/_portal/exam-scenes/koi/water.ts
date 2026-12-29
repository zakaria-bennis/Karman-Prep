// The pond's surface: many small waves over each other, each running at its own true speed, so the pattern never comes
// round again. The surface bends what is under it, and it gathers the light into the bright net on the bed: a sheet of
// light is laid on the water, every corner of it goes where the water sends it, and where it is folded it is brighter.
import type { Stage } from "../stage";
import { mesh } from "./mesh";

const TURN = 2 * Math.PI;

interface Wave {
  kx: number;
  ky: number;
  /** How much it lifts the surface, and its speed in turns a second. */
  high: number;
  pace: number;
}

/** Sixteen waves, from longer than the card is high to a quarter of that, coming from all sides. */
const WAVES: readonly Wave[] = Array.from({ length: 16 }, (_, i) => {
  const long = 1.7 * Math.pow(0.88, i);
  const way = 0.6 + i * 2.399;
  const k = TURN / long;
  return {
    kx: k * Math.cos(way),
    ky: k * Math.sin(way),
    high: 0.0072 * Math.pow(long, 1.32),
    pace: Math.sqrt(k * 1.1) / TURN,
  };
});

const phases = (t: number, from: number): number[] =>
  WAVES.slice(from, from + 4).map(({ pace }, i) => {
    const turns = t * pace + (from + i) * 0.377;
    return (turns - Math.floor(turns)) * TURN;
  });

const f = (x: number) => x.toFixed(5);
const SURFACE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform float shape; uniform vec4 p0, p1, p2, p3;
void main(){
  vec2 p = (uv * 1.4 - 0.2) * vec2(shape, 1.0); vec3 s = vec3(0.0); float a;
  ${WAVES.map(({ kx, ky, high }, i) => `a = dot(p, vec2(${f(kx)}, ${f(ky)})) - p${i >> 2}[${i % 4}]; s += vec3(${f(kx * high)} * cos(a), ${f(ky * high)} * cos(a), ${f(high)} * sin(a));`).join("\n  ")}
  o = vec4(s, 1.0);
}`;

const SHEET = `#version 300 es
precision highp float;
in vec2 a; uniform sampler2D surface; uniform float shape, deep; out vec2 was, now;
void main(){
  vec2 lean = textureLod(surface, a, 0.0).xy;
  was = (a * 1.4 - 0.2) * vec2(shape, 1.0); now = was - lean * deep;
  gl_Position = vec4(now / vec2(shape, 1.0) * 2.0 - 1.0, 0.0, 1.0);
}`;
const GATHER = `#version 300 es
precision highp float; in vec2 was, now; out vec4 o;
void main(){
  float before = length(cross(vec3(dFdx(was), 0.0), vec3(dFdy(was), 0.0)));
  float after = length(cross(vec3(dFdx(now), 0.0), vec3(dFdy(now), 0.0)));
  o = vec4(vec3(min(before / max(after, 1e-9), 9.0)), 1.0);
}`;

/** For the shaders: the surface under a point of the card (how it leans, and its height). */
export const SURFACE_AT = `
uniform sampler2D surface;
vec3 surfaceAt(vec2 uv){ return texture(surface, (uv + 0.2) / 1.4).xyz; }
`;

export function water(stage: Stage) {
  const { gl } = stage;
  const { width: w, height: h } = stage.canvas;
  const paint = stage.program(SURFACE);
  const gather = stage.program(GATHER, SHEET);
  const surface = stage.target(w / 4, h / 4);
  const net = stage.target(w / 2, h / 2);
  const down = 44;
  const over = Math.round(down * Math.min(7, stage.shape * 0.8));
  const sheet = mesh(stage, over, down, 0);

  return {
    surface: surface.tex,
    net: net.tex,
    paint(t: number, deep: number) {
      const { shape } = stage;
      paint.use({
        shape,
        p0: phases(t, 0),
        p1: phases(t, 4),
        p2: phases(t, 8),
        p3: phases(t, 12),
      });
      stage.fill(surface);
      stage.into(net);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gather.use({ surface: surface.tex, shape, deep });
      sheet();
      gl.disable(gl.BLEND);
    },
  };
}
