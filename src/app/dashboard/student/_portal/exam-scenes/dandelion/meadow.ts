// What the two halves of the scene share: the clock on its stem, the seeds in focus, those too near for the lens,
// another clock further back, and the soft meadow behind them all.
import { NOISE, type OpenScene } from "../stage";
import { mesh } from "../bloom/mesh";
import { MOST, place, type Clock } from "./seeds";
import { parachutes, type Light } from "./parachute";

export interface Half {
  light: "night" | "day";
  seeds: Light;
  /** Where sun or moon stands on a wide card and on a narrow one, in card heights from the left and the bottom. */
  sun: { wide: readonly [number, number]; narrow: readonly [number, number] };
  /** The shader's own part: vec3 field(vec2 uv) and vec3 film(vec2 at, vec3 c). */
  paint: string;
}

const SOFT = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D from; uniform vec2 one;
void main(){ vec4 s = vec4(0.0); for (int i = 0; i < 30; i++) { float r = sqrt((float(i) + 0.5) / 30.0), a = float(i) * 2.39996; s += texture(from, uv + vec2(cos(a), sin(a)) * r * one); } o = s / 30.0; }`;

// the stem, and the small pitted head the seeds sit on
const HEAD_AT = `#version 300 es
in vec2 corner; out vec2 q; uniform vec3 clock; uniform float shape;
void main(){ q = vec2(corner.x * 0.3, corner.y > 0.0 ? 0.32 : -(clock.y / clock.z) - 0.1); vec2 p = clock.xy + q * clock.z; gl_Position = vec4(p * vec2(2.0 / shape, 2.0) - 1.0, 0.0, 1.0); }`;
const HEAD = `#version 300 es
precision highp float; in vec2 q; out vec4 o; uniform vec3 clock, beam, sky; uniform float pixel, sway;
${NOISE}
void main(){
  float px = pixel / clock.z; vec4 c = vec4(0.0);
  // the stem: a hollow tube, lit through at its rims
  float x = q.x - sway * q.y * q.y - 0.02 * sin(q.y * 2.0), wide = 0.055, e = x / wide;
  if (q.y < 0.0) { float a = smoothstep(wide + px, wide - px, abs(x)); vec3 green = mix(vec3(0.30, 0.42, 0.13), vec3(0.42, 0.26, 0.17), smoothstep(-0.2, -1.2, q.y) * 0.6);
    vec3 s = green * (sky * (0.5 + 0.5 * sqrt(max(0.0, 1.0 - e * e))) + beam * (0.10 + 0.55 * pow(abs(e), 3.0) + 0.18 * smoothstep(0.2, 0.9, e))) * (0.85 + 0.3 * noise(vec2(e * 6.0, q.y * 9.0))); c = vec4(s, 1.0) * a; }
  // the bracts turned down under the head
  float r = length(q * vec2(1.0, 1.12)), a = smoothstep(0.185 + px, 0.185 - px, r);
  vec2 g = q * 46.0; g.x += 0.5 * mod(floor(g.y), 2.0); float pit = smoothstep(0.42, 0.18, length(fract(g) - 0.5));
  vec3 bone = mix(vec3(0.60, 0.55, 0.36), vec3(0.34, 0.24, 0.13), pit); vec3 n = vec3(q / 0.185, sqrt(max(0.0, 1.0 - r * r / 0.0342)));
  vec3 h = bone * (sky * (0.6 + 0.4 * n.y) + beam * (0.08 + 0.7 * pow(1.0 - n.z, 2.0))) * (0.8 + 0.4 * noise(q * 60.0));
  c = mix(c, vec4(h, 1.0), a); if (c.a < 0.003) discard; o = c;
}`;

const picture = (half: Half) => `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D seeds, close, back, meadow; uniform float t, near, shape; uniform vec2 sun;
${NOISE}
vec3 bokeh(vec2 q){
  q += 0.003 * vec2(sin(q.y * 9.0 + t * 0.41) + sin(q.x * 15.0 - t * 0.29), sin(q.x * 12.0 + t * 0.33));
  float wide = 0.97, tall = min(1.0, 3.52 / shape); vec3 c = texture(meadow, vec2(mix(0.5, q.x, wide), mix(0.5, q.y, tall))).rgb; return c * c;
}
${half.paint}
void main(){
  vec2 at = uv * vec2(shape, 1.0); vec3 c = field(uv);
  vec4 f = texture(back, uv) * 0.8; c = c * (1.0 - f.a) + f.rgb;
  // on a narrow card the button lies over the seeds, and its words have to be read
  float quiet = shape < 5.0 ? 1.0 - 0.4 * smoothstep(0.56, 0.64, uv.x) * smoothstep(0.36, 0.22, abs(uv.y - 0.5)) * (1.0 - smoothstep(0.88, 1.0, near)) : 1.0;
  f = texture(seeds, uv) * quiet; c = c * (1.0 - f.a) + f.rgb;
  f = texture(close, uv) * quiet; c = c * (1.0 - f.a) + f.rgb;
  o = vec4(film(at, c) + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 160.0, 1.0);
}`;

export const openMeadow = (half: Half): OpenScene => {
  return async (stage) => {
    const { gl, shape } = stage;
    const { width: w, height: h } = stage.canvas;
    const meadow = await stage.picture(
      `/exam-scenes/dandelion/meadow-${half.light}.webp`,
      "mirror"
    );
    const phone = shape < 5;
    const clock: Clock = phone
      ? { x: 1.72, y: 0.4, radius: 0.6 }
      : { x: 4.35, y: 0.38, radius: 0.7 };
    const sun = phone ? half.sun.narrow : half.sun.wide;
    const all = parachutes(stage, MOST, half.seeds);
    const sharp = stage.target(w, h);
    const small = [0, 1, 2, 3].map(() => stage.target(w / 4, h / 4));
    const seeds = new Float32Array(all.seeds.length);
    const close = new Float32Array(all.seeds.length);
    const soft = stage.program(SOFT);
    const paint = stage.program(picture(half));
    const head = stage.program(HEAD, HEAD_AT, ["corner"]);
    const quad = mesh(
      stage,
      [{ data: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), size: 2 }],
      new Uint32Array([0, 1, 2, 0, 2, 3])
    );
    /** One clock: the seeds behind its head, the head on its stem, the seeds before it. */
    const draw = (to: typeof sharp, at: Clock, t: number, near: number) => {
      const { behind, before, close: many } = place(seeds, close, at, shape, t, near);
      all.seeds.set(seeds.subarray(0, behind * 12));
      all.draw(to, behind, sun, true);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const { beam, sky } = half.seeds;
      const sway = 0.05 + 0.02 * Math.sin(t * 0.53);
      head.use({ clock: [at.x, at.y, at.radius], beam, sky, shape, pixel: 1 / to.h, sway });
      quad.draw();
      gl.disable(gl.BLEND);
      all.seeds.set(seeds.subarray(behind * 12, (behind + before) * 12));
      all.draw(to, before, sun, false);
      return many;
    };
    const blur = (from: (typeof small)[0], to: (typeof small)[0], size: number) => {
      soft.use({ from: from.tex, one: [size / shape, size] });
      stage.fill(to);
    };
    return {
      paint({ t, near }) {
        const other: Clock = phone
          ? { x: 3.05, y: 0.6, radius: 0.33 }
          : { x: 6.75, y: 0.4, radius: 0.38 };
        draw(small[0], other, t + 50, 0.3 + 0.3 * near);
        blur(small[0], small[1], 0.085);
        const many = draw(sharp, clock, t, near);
        all.seeds.set(close.subarray(0, many * 12));
        all.draw(small[2], many, sun, true);
        blur(small[2], small[3], 0.045);
        paint.use({
          seeds: sharp.tex,
          close: small[3].tex,
          back: small[1].tex,
          meadow,
          t,
          near,
          shape,
          sun,
        });
        stage.fill(null);
      },
    };
  };
};
