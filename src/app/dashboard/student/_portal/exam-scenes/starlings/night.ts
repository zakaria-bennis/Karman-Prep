// Starlings over the water in the last glow after sunset. A few dozen are there a week before the exam; every
// evening more join them, and on exam day thousands move as one great shape before the light.
import type { OpenScene } from "../stage";
import { flightOf, flock } from "./flock";
import { cardOf, loadPlace, PLACE } from "./water";

const PICTURE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D birds; uniform float t, near;
${PLACE}
// what stands over the water at a point: sky, birds, shore
vec3 over(vec2 q, float soft){
  vec3 c = skyAt(q) * vec3(1.55, 1.42, 1.50);
  // thin high cloud catches the light from under the horizon
  float h = (q.y - edge) / (1.0 - edge);
  float veil = fbm(vec2(q.x * 5.0 - t * 0.006, h * 9.0 + q.x * 2.0)) * smoothstep(0.10, 0.5, h);
  c += vec3(0.30, 0.115, 0.045) * smoothstep(0.42, 0.80, veil) * exp(-pow((q.x - 0.60) / 0.34, 2.0)) * (0.7 + 0.5 * near);
  float glow = exp(-pow((q.x - 0.58) / 0.30, 2.0)) * exp(-h * 3.0); c += vec3(0.66, 0.245, 0.055) * glow;
  vec4 b = textureLod(birds, q, soft);
  c = mix(c, vec3(0.014, 0.014, 0.022) + c * 0.05, min(b.a * 0.94, 1.0));
  vec4 land = shoreAt(q);
  vec3 dark = land.rgb * vec3(0.030, 0.034, 0.050) + c * 0.015;
  // mist lies along the far bank and takes the glow
  float mist = smoothstep(0.0, 0.02, q.y - edge) * exp(-max(q.y - edge, 0.0) / 0.045);
  if (mist > 0.02) mist *= 0.45 + 0.55 * fbm(vec2(q.x * 9.0 - t * 0.02, q.y * 30.0));
  c = mix(c, dark, land.a);
  return mix(c, vec3(0.36, 0.17, 0.085) * (0.35 + 0.9 * exp(-pow((q.x - 0.58) / 0.30, 2.0))), mist * 0.42);
}
void main(){
  vec3 c;
  if (uv.y > edge) c = over(uv, 0.0);
  else {
    float down = edge - uv.y; vec2 move = ripple(uv, t); c = vec3(0.0);
    for (int k = 0; k < 4; k++) {
      float s = 1.0 + (float(k) - 1.5) * 0.2;
      vec2 q = vec2(uv.x + move.x * s, edge + max(down * 3.0 * s + move.y * (0.6 + 0.4 * s), 0.001));
      c += over(q, 0.0);
    }
    c *= 0.25 * vec3(1.12, 1.02, 0.98) * mix(1.0, 0.78, clamp(down / edge, 0.0, 1.0)); c += vec3(0.004, 0.008, 0.018);
  }
  // on a narrow card the words stand before the sky, which is darker there anyway, far from the glow
  if (shape < 5.0) c *= mix(0.2, 1.0, smoothstep(0.16, 0.52, uv.x));
  c = 1.0 - exp(-c * 1.75);
  c = pow(c, vec3(0.80));
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 130.0, 1.0);
}`;

export const open: OpenScene = async (stage) => {
  const place = await loadPlace(stage, "night");
  const { width: w, height: h } = stage.canvas;
  const { shape } = stage;
  const card = cardOf(shape);
  const picture = stage.program(PICTURE);
  const birds = stage.target(w, h);
  const gather = flock(stage, flightOf(shape, h));
  return {
    paint({ t, near }) {
      gather(birds, t + 195, near);
      picture.use({
        ...place,
        birds: birds.tex,
        edge: card.edge,
        part: card.part,
        heaven: card.sky,
        shape,
        t,
        near,
      });
      stage.fill(null);
    },
  };
};
