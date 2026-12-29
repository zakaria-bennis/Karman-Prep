// Balloons over a lake as the sun comes up behind the hills. One is in the air a week before the exam; every
// morning more rise, and on exam day the sky is full of them, from close by to far down the valley.
import type { OpenScene } from "../stage";
import { fleet } from "./fleet";
import { LAKE, loadLake, viewFor } from "./lake";

const PICTURE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D balloons; uniform float t, near;
${LAKE}
vec3 sky_(vec2 at){
  float up = (at.y - SHORE) / 0.80; float side = exp(-pow((at.x - 0.80) / 0.42, 2.0));
  vec3 c = heaven(at, 0.012 * sin(t * 0.011));
  c = mix(vec3(1.08, 0.88, 0.66), vec3(0.34, 0.60, 0.96), smoothstep(-0.10, 0.85, up - side * 0.22)) * (0.58 + 0.72 * dot(c, vec3(0.3, 0.59, 0.11)));
  return c + vec3(0.42, 0.25, 0.09) * side * exp(-up * 2.2);
}
vec3 lit(vec4 plate, vec2 at){
  vec3 c = pow(plate.rgb, vec3(1.7)) * vec3(2.1, 2.15, 1.85);
  // sun and the shadows of small clouds go over the slopes
  c *= mix(vec3(0.80, 0.90, 1.08), vec3(1.25, 1.12, 0.92), smoothstep(0.30, 0.65, fbm(vec2(at.x * 5.0 - t * 0.02, at.y * 6.0))));
  // morning mist lies in the valley, thickest over the water
  float side = exp(-pow((at.x - 0.66) / 0.34, 2.0)), low = exp(-max(at.y - SHORE, 0.0) / 0.15);
  float mist = 0.08 + low * (0.12 + 0.40 * side) + 0.12 * side;
  mist += low * 0.34 * (fbm(vec2(at.x * 9.0 - t * 0.016, at.y * 17.0)) - 0.45);
  return mix(c, vec3(1.02, 0.94, 0.86), clamp(mist, 0.0, 0.92));
}
vec3 over(vec2 at, vec2 q){
  vec3 c = sky_(at); vec4 plate = texture(land, at);
  c = mix(c, lit(plate, at), plate.a * step(SHORE - 0.02, at.y));
  vec4 b = texture(balloons, q); return c * (1.0 - b.a) + b.rgb;
}
void main(){
  vec2 at = plateAt(uv); vec4 plate = texture(land, at); vec3 c;
  if (at.y > SHORE + 0.004 || plate.a > 0.996) {
    c = at.y > SHORE ? sky_(at) : vec3(0.0); c = mix(c, lit(plate, at), plate.a);
  } else {
    vec2 move = waves(at, t); float down = SHORE - at.y; c = vec3(0.0);
    for (int k = 0; k < 4; k++) {
      float s = 1.0 + (float(k) - 1.5) * 0.20;
      vec2 up = vec2(at.x + move.x * s, SHORE + max(down * 2.3 * s + move.y * s, 0.002)); c += over(up, onCard(up));
    }
    c = mix(c * 0.25, vec3(0.55, 0.72, 0.88), 0.16 + 0.10 * clamp(down / SHORE, 0.0, 1.0));
    c = mix(c, lit(plate, at), plate.a);
  }
  vec4 b = texture(balloons, uv); c = c * (1.0 - b.a) + b.rgb;
  c = 1.0 - exp(-c * 2.3);
  c = pow(c, vec3(1.0 / 1.75));
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 180.0, 1.0);
}`;

export const open: OpenScene = async (stage) => {
  const lake = await loadLake(stage, "day");
  const { width: w, height: h } = stage.canvas;
  const view = viewFor(stage.shape);
  const picture = stage.program(PICTURE);
  const balloons = stage.target(w, h);
  const fly = fleet(stage, {
    sun: [0.9, 0.34, 0.27],
    sunlight: [2.9, 2.2, 1.45],
    above: [0.34, 0.46, 0.68],
    below: [0.36, 0.32, 0.27],
    air: [0.92, 0.84, 0.76],
    inner: 0.35,
    haze: 0.62,
  });
  return {
    paint({ t, near }) {
      fly(balloons, t, near);
      picture.use({ ...lake, balloons: balloons.tex, ...view, t, near });
      stage.fill(null);
    },
  };
};
