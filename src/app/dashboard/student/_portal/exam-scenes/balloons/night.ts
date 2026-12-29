// The same lake an hour earlier, before the sun. The balloons hang dark over the water until a burner opens; then one
// after another they light up from inside like lanterns, and the lake shows each of them upside down.
import type { OpenScene } from "../stage";
import { fleet } from "./fleet";
import { LAKE, loadLake, viewFor } from "./lake";

const PICTURE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D balloons, glow; uniform float t, near, dot1;
${LAKE}
vec3 dawn(vec2 at){
  float up = (at.y - SHORE) / 0.80;
  vec3 c = heaven(at, 0.0) * vec3(0.95, 0.88, 1.02);
  float thin = fbm(vec2(at.x * 6.0 - t * 0.006, up * 10.0 + at.x * 2.0));
  c += vec3(0.115, 0.050, 0.045) * smoothstep(0.42, 0.78, thin) * exp(-pow((at.x - 0.72) / 0.34, 2.0)) * smoothstep(0.02, 0.3, up);
  // every day the sun is a little nearer to coming up
  c += vec3(0.62, 0.250, 0.085) * near * exp(-max(up, 0.0) * 4.2) * exp(-pow((at.x - 0.70) / 0.30, 2.0));
  return c * mix(0.85, 1.12, near) * mix(0.62, 1.0, exp(-pow((at.x - 0.72) / 0.45, 2.0)));
}
// the last stars, high up, away from the light
float stars(vec2 at){
  vec2 p = look(at) * 72.0, i = floor(p); float r = hash(i); if (r < 0.80) return 0.0;
  float d = length(p - i - 0.2 - 0.6 * vec2(hash(i + 3.1), hash(i + 7.7))) / (72.0 * dot1);
  return pow((r - 0.80) / 0.20, 5.0) * exp(-d * d) * smoothstep(0.35, 0.95, (at.y - SHORE) / 0.80) * (0.75 + 0.25 * sin(t * (1.5 + 3.0 * r) + r * 80.0));
}
vec3 lit(vec4 plate, vec2 at, vec2 q){
  vec3 c = pow(plate.rgb, vec3(1.6)) * mix(vec3(0.30, 0.36, 0.50), vec3(0.46, 0.44, 0.52), near);
  c += pow(plate.rgb, vec3(1.3)) * texture(glow, q).rgb * 0.9;
  float side = exp(-pow((at.x - 0.70) / 0.32, 2.0)), low = exp(-max(at.y - SHORE, 0.0) / 0.085);
  float mist = (0.08 + 0.50 * low * (0.45 + 0.55 * side)) * (0.55 + 0.75 * fbm(vec2(at.x * 9.0 - t * 0.016, at.y * 17.0)));
  return mix(c, mix(vec3(0.050, 0.070, 0.120), vec3(0.215, 0.145, 0.150), side) + texture(glow, q).rgb * 0.25, clamp(mist, 0.0, 0.8));
}
vec3 over(vec2 at, vec2 q){
  vec3 c = dawn(at); vec4 plate = texture(land, at);
  c = mix(c, lit(plate, at, q), plate.a * step(SHORE - 0.02, at.y));
  vec4 b = texture(balloons, q); return c * (1.0 - b.a) + b.rgb;
}
void main(){
  vec2 at = plateAt(uv); vec4 plate = texture(land, at); vec3 c;
  if (at.y > SHORE + 0.004 || plate.a > 0.996) {
    c = at.y > SHORE ? dawn(at) + stars(at) * vec3(0.85, 0.92, 1.0) : vec3(0.0); c = mix(c, lit(plate, at, uv), plate.a);
  } else {
    vec2 move = waves(at, t); float down = SHORE - at.y; c = vec3(0.0);
    for (int k = 0; k < 5; k++) {
      float s = 1.0 + (float(k) - 2.0) * 0.17;
      vec2 up = vec2(at.x + move.x * s, SHORE + max(down * 2.3 * s + move.y * s, 0.002)); c += over(up, onCard(up));
    }
    c = c * 0.2 * mix(0.95, 0.70, clamp(down / SHORE, 0.0, 1.0)) + vec3(0.003, 0.007, 0.016);
    c = mix(c, lit(plate, at, uv), plate.a);
  }
  vec4 b = texture(balloons, uv); c = c * (1.0 - b.a) + b.rgb;
  // the damp air round a lit balloon shines a little too
  c += texture(glow, uv).rgb * 0.16;
  float top = max(c.r, max(c.g, c.b)); c = mix(c, vec3(top) * vec3(1.0, 0.93, 0.80), 0.35 * smoothstep(0.8, 2.6, top));
  c = 1.0 - exp(-c * 1.9);
  c = pow(c, vec3(0.80));
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 130.0, 1.0);
}`;

const SOFTEN = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D from; uniform vec2 way; uniform float dusk;
void main(){
  vec3 c = vec3(0.0); float sum = 0.0;
  for (int k = -6; k <= 6; k++) { float w = exp(-float(k * k) / 14.0); c += max(textureLod(from, uv + way * float(k), 0.0).rgb - dusk, 0.0) * w; sum += w; }
  o = vec4(c / sum, 1.0);
}`;

export const open: OpenScene = async (stage) => {
  const lake = await loadLake(stage, "night");
  const { width: w, height: h } = stage.canvas;
  const view = viewFor(stage.shape);
  const picture = stage.program(PICTURE);
  const soften = stage.program(SOFTEN);
  const balloons = stage.target(w, h);
  const [small, glow] = [stage.target(w / 6, h / 6), stage.target(w / 6, h / 6)];
  const fly = fleet(stage, {
    sun: [0.62, 0.05, 0.78],
    sunlight: [0.42, 0.22, 0.15],
    above: [0.075, 0.105, 0.2],
    below: [0.05, 0.05, 0.075],
    air: [0.17, 0.135, 0.17],
    inner: 1.55,
    haze: 0.6,
  });
  return {
    paint({ t, near }) {
      fly(balloons, t, near);
      soften.use({ from: balloons.tex, way: [1.1 / small.w, 0], dusk: 0.16 });
      stage.fill(small);
      soften.use({ from: small.tex, way: [0, 1.1 / small.h], dusk: 0 });
      stage.fill(glow);
      picture.use({
        ...lake,
        balloons: balloons.tex,
        glow: glow.tex,
        ...view,
        t,
        near,
        dot1: (0.85 * view.crop[2] * 1.2988) / w,
      });
      stage.fill(null);
    },
  };
};
