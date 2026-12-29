// What drifts between us and the pond: pollen near us, small or large as it is near the focus or not, and behind it
// the round soft coins that sun or moon make of ripples far out of focus.
import type { Stage, Target } from "../stage";
import { mesh } from "./mesh";

const POLLEN = 74;
const COINS = 46;
const PLACE = `#version 300 es
in vec2 corner; in vec4 by; out vec2 q; out float strong; flat out float coin;
uniform float t, near, shape, pixel;
void main(){
  q = corner; coin = step(1.5, by.w); vec2 at; float size;
  if (coin > 0.5) {
    at = by.xy * vec2(1.1, 1.2) - vec2(0.05, 0.1) + 0.012 * vec2(sin(t * 0.13 + by.z * 50.0), cos(t * 0.11 + by.z * 90.0)); size = 0.035 + 0.055 * by.z * by.z;
    float on = 0.5 + 0.5 * sin(t * (0.22 + 0.4 * by.z) + by.z * 80.0); strong = on * on * (0.4 + 0.6 * by.y);
  } else {
    // each has its own slow way and comes round again outside the card
    float deep = by.w; vec2 go = vec2(0.010 + 0.012 * by.z, 0.012 + 0.016 * by.x) * mix(0.6, 1.5, deep) * vec2(8.9458 / shape * 0.4, 1.0);
    at = fract(by.xy + go * t * 0.5) * vec2(1.1, 1.3) - vec2(0.05, 0.15);
    at += vec2(0.012, 0.05) * vec2(sin(t * (0.19 + by.z * 0.2) + by.z * 60.0), cos(t * (0.23 + by.x * 0.2) + by.y * 60.0));
    size = max(pixel * 1.3, 0.004 + 0.022 * pow(deep, 5.0));
    strong = step(by.z, 0.35 + 0.65 * near) * mix(1.0, 0.30, pow(deep, 3.0)) * (0.55 + 0.45 * sin(t * (0.4 + by.z) + by.x * 40.0));
  }
  gl_Position = vec4((at + corner * size * vec2(1.0 / shape, 1.0)) * 2.0 - 1.0, 0.0, 1.0);
}`;
const PAINT = `#version 300 es
precision highp float; in vec2 q; in float strong; flat in float coin; out vec4 o; uniform vec3 tint;
void main(){
  float r = length(q);
  if (coin > 0.5) o = vec4(0.0, 0.0, 0.0, strong * smoothstep(1.0, 0.86, r) * (0.7 + 0.5 * smoothstep(0.55, 0.95, r)));
  else o = vec4(tint * strong * smoothstep(1.0, 0.45, r), 0.0);
}`;

/** Gives the picture of all of it: pollen in its color, the coins in its alpha. */
export function specks(stage: Stage, tint: readonly [number, number, number]) {
  let s = 311;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const by = new Float32Array((POLLEN + COINS) * 4);
  for (let i = 0; i < POLLEN + COINS; i++)
    by.set([next(), next(), next(), i < POLLEN ? next() : 2], i * 4);
  const quads = mesh(
    stage,
    [
      { data: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), size: 2 },
      { data: by, size: 4, each: true },
    ],
    new Uint32Array([0, 1, 2, 0, 2, 3])
  );
  const paint = stage.program(PAINT, PLACE, ["corner", "by"]);
  const to = stage.target(stage.canvas.width / 2, stage.canvas.height / 2);
  return (t: number, near: number): Target => {
    const { gl } = stage;
    stage.into(to);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    paint.use({ t, near, tint, shape: stage.shape, pixel: 1 / to.h });
    quads.draw(POLLEN + COINS);
    gl.disable(gl.BLEND);
    return to;
  };
}
