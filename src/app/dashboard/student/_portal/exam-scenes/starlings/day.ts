// The same flock over the same water on a clear, pale morning: the sun is just up behind thin mist, the trees are
// white with frost, and the birds turn silver and dark by turns as they bank.
import type { OpenScene } from "../stage";
import { flightOf, flock } from "./flock";
import { cardOf, loadPlace, PLACE } from "./water";

const PICTURE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D birds; uniform float t, near;
${PLACE}
float sunAt(vec2 q){ vec2 d = vec2((q.x - 0.66) * shape, q.y - edge - 0.16); return dot(d, d); }
vec3 over(vec2 q){
  float h = (q.y - edge) / (1.0 - edge);
  vec3 c = skyAt(q);
  // the clear morning the photograph is of, seen through bright thin air
  c = mix(vec3(1.02, 0.90, 0.74), vec3(0.42, 0.64, 0.92), smoothstep(-0.05, 0.95, h)) * (0.62 + 0.55 * dot(c, vec3(0.3, 0.59, 0.11)));
  float veil = fbm(vec2(q.x * 4.0 - t * 0.005, h * 8.0 + q.x * 2.4 + 2.0));
  c = mix(c, vec3(1.04, 0.97, 0.90), smoothstep(0.40, 0.78, veil) * 0.62 * smoothstep(0.02, 0.45, h));
  float d2 = sunAt(q);
  c += vec3(0.62, 0.36, 0.12) * exp(-sqrt(d2) * 1.25) + vec3(2.6, 2.1, 1.4) * smoothstep(0.0062, 0.0034, d2) + vec3(1.0, 0.68, 0.30) * exp(-d2 * 20.0);
  vec4 land = shoreAt(q);
  vec3 trees = land.rgb * vec3(1.05, 1.02, 1.06) * 1.45 + vec3(0.10, 0.11, 0.13);
  // the farther down the picture's trees stand, the more mist lies before them
  trees = mix(trees, vec3(0.93, 0.86, 0.78), 0.24 + 0.36 * exp(-sqrt(d2) * 2.2));
  c = mix(c, trees, land.a);
  float mist = exp(-max(q.y - edge, 0.0) / 0.075);
  if (mist > 0.02) mist *= 0.40 + 0.60 * fbm(vec2(q.x * 8.0 - t * 0.018, q.y * 24.0));
  c = mix(c, vec3(1.0, 0.93, 0.84), mist * 0.6);
  // the birds are on this side of the far trees
  vec4 b = texture(birds, q); vec3 feather = vec3(0.060, 0.058, 0.075) + c * 0.07;
  return mix(c, feather, min(b.a * 0.86, 1.0));
}
void main(){
  vec3 c;
  if (uv.y > edge) c = over(uv);
  else {
    float down = edge - uv.y; vec2 move = ripple(uv, t); c = vec3(0.0);
    for (int k = 0; k < 4; k++) {
      float s = 1.0 + (float(k) - 1.5) * 0.2;
      c += over(vec2(uv.x + move.x * s, edge + max(down * 3.0 * s + move.y * (0.6 + 0.4 * s), 0.001)));
    }
    c *= 0.25; c = mix(c * vec3(0.92, 0.96, 1.0), vec3(0.62, 0.74, 0.86), 0.10 + 0.16 * down / edge);
  }
  c = 1.0 - exp(-c * 2.35);
  c = pow(c, vec3(1.0 / 1.6));
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 180.0, 1.0);
}`;

export const open: OpenScene = async (stage) => {
  const place = await loadPlace(stage, "day");
  const { width: w, height: h } = stage.canvas;
  const { shape } = stage;
  const card = cardOf(shape);
  const picture = stage.program(PICTURE);
  const birds = stage.target(w, h);
  const gather = flock(stage, flightOf(shape, h));
  return {
    paint({ t, near }) {
      gather(birds, t + 400, near);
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
