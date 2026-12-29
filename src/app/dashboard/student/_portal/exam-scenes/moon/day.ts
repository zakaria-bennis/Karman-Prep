// The moon by day: pale as a petal in a light blue sky, its seas the blue of the air before them, with thin white cloud
// going past over a bright sea. It is a sliver a week before the exam, and whole on the day.
import type { OpenScene } from "../stage";
import { loadSea, SEA, seen, sightOf } from "./sea";

const PICTURE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
${SEA}
vec3 sky(vec2 q){
  float h = clamp((q.y - level()) / (1.0 - level()), 0.0, 1.0);
  vec3 c = mix(vec3(0.62, 0.81, 0.96), vec3(0.19, 0.43, 0.82), smoothstep(-0.05, 0.95, h));
  c += vec3(0.20, 0.13, 0.05) * exp(-h * 4.0);
  // all the air between us and it lies over the moon, so it can only be brighter than the sky, never darker
  if (length(offMoon(q)) < 1.06) { vec3 m = moonAt(q, 1.2); c += vec3(0.80, 0.70, 0.54) * m.r * m.g * 0.95; }
  // the cloud leaves the moon a little room
  float thick = veil(q) * mix(0.45, 1.0, smoothstep(0.7, 3.2, length(offMoon(q))));
  vec3 white = mix(vec3(0.98, 0.99, 1.02), vec3(1.10, 1.05, 0.98), smoothstep(0.2, 0.9, thick));
  return mix(c, white, thick * 0.74);
}
vec3 stone(vec4 plate, vec2 q){
  vec3 c = pow(plate.rgb, vec3(1.7)) * vec3(2.35, 2.15, 1.85);
  float low = exp(-max(q.y - level(), 0.0) / 0.13);
  float mist = 0.20 + 0.50 * low * (0.45 + 0.55 * fbm(vec2(q.x * 9.0 - t * 0.015, q.y * 12.0)));
  return mix(c, vec3(0.80, 0.90, 0.98), mist);
}
void main(){
  vec4 plate = rock(uv); vec3 c;
  if (uv.y > level() || plate.a > 0.996) {
    c = plate.a < 0.996 ? sky(uv) : vec3(0.0);
  } else {
    float down = level() - uv.y, wave = swell(uv); c = vec3(0.0);
    for (int k = 0; k < 4; k++) {
      float s = 1.0 + (float(k) - 1.5) * 0.35;
      vec2 up = vec2(uv.x + wave * 0.010 / shape * s, level() + max(down * 1.7 * s + wave * 0.07 * s * smoothstep(0.0, 0.06, down), 0.002));
      vec4 r = rock(up); c += mix(sky(up), stone(r, up), r.a);
    }
    c *= 0.25; float deep = down / level();
    c = mix(c, vec3(0.10, 0.42, 0.52), 0.18 + 0.30 * deep);
    // the sun behind us glints on the waves
    c += vec3(1.0, 0.97, 0.9) * smoothstep(0.42, 0.95, wave) * 0.42;
  }
  c = mix(c, stone(plate, uv), plate.a);
  c = 1.0 - exp(-c * 1.75);
  c = pow(c, vec3(1.0 / 1.45));
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 180.0, 1.0);
}`;

export const open: OpenScene = async (stage) => {
  const sea = await loadSea(stage, "day");
  const { shape } = stage;
  const sight = sightOf(shape);
  const picture = stage.program(PICTURE);
  return {
    paint({ t, near }) {
      picture.use({ ...sea, ...seen(sight, shape, near, t, 1 / stage.canvas.height) });
      stage.fill(null);
    },
  };
};
