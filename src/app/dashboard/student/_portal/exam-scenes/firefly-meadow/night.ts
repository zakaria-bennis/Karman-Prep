// A June meadow after sunset. A week before the exam a few fireflies blink over the grass; every day more come up,
// until on exam day hundreds hang from the near flowers to the far trees. Each keeps its own slow time, and each
// lights the petals and stems round it.
import { NOISE, type OpenScene } from "../stage";
import { FIELD, frameOf, loadField, wind } from "./field";
import { swarm } from "./fireflies";

const PICTURE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D land, form, lit, glow, haze; uniform float t, near, quiet;
${NOISE}
${FIELD}
// the last of the evening: a low warm band, green over it, then the blue of the night
vec3 dusk(vec2 p){
  float h = max(p.y, 0.0), side = exp(-pow((p.x - 0.10) / 0.34, 2.0));
  vec3 c = mix(vec3(0.052, 0.112, 0.205), vec3(0.011, 0.030, 0.098), smoothstep(0.004, 0.050, h));
  c += (vec3(0.260, 0.135, 0.070) * exp(-max(h - 0.010, 0.0) / 0.0085) + vec3(0.080, 0.105, 0.110) * exp(-max(h - 0.008, 0.0) / 0.019)) * (0.30 + 0.70 * side);
  float cloud = fbm(vec2(p.x * 6.0 - t * 0.005, p.y * 80.0 + 3.0));
  return c * mix(1.0, 0.82, smoothstep(0.45, 0.80, cloud));
}
// woods and hills far behind the flowers, too far for the lens to draw sharp
vec3 behind(vec2 p){
  vec3 c = dusk(p);
  float hill = 0.0085 + 0.0135 * noise(vec2(p.x * 4.6 + 0.6, 3.0)) + 0.0035 * noise(vec2(p.x * 15.0, 8.0));
  c = mix(c, vec3(0.030, 0.060, 0.112), smoothstep(0.0016, -0.0016, p.y - hill));
  // rounded crowns of every size, higher where the wood is old
  float old = smoothstep(0.30, 0.75, noise(vec2(p.x * 5.5, 15.0)));
  float wood = 0.0022 + 0.0095 * old + (0.0050 * sqrt(noise(vec2(p.x * 62.0, 1.0))) + 0.0022 * noise(vec2(p.x * 170.0, 6.0))) * (0.45 + 0.55 * old);
  vec3 trees = vec3(0.0085, 0.0190, 0.0330) * (0.8 + 0.5 * noise(p * vec2(160.0, 260.0)));
  c = mix(c, trees, smoothstep(0.0013, -0.0013, p.y - wood) * 0.94);
  // mist gathers low where the meadow ends
  float mist = exp(-pow((p.y + 0.001) / 0.0060, 2.0)) * (0.35 + 0.65 * fbm(vec2(p.x * 11.0 - t * 0.022, p.y * 90.0)));
  c += mist * (vec3(0.018, 0.027, 0.034) + texture(haze, uv).rgb * 0.7);
  return c;
}
void main(){
  vec2 p = frame.xy + uv * frame.zw;
  vec2 at = onPlate(uv); vec4 plate = texture(land, at); plate.a *= step(at.y, 0.998);
  vec3 c = plate.a < 0.996 ? behind(p) : vec3(0.0);
  vec3 own = plate.rgb * plate.rgb;
  // the sky lights what stands up into it; deep among the stems it is dark
  float up = smoothstep(-0.066, 0.010, p.y);
  float gray = dot(own, vec3(0.3, 0.59, 0.11));
  // by so little light the eye sees hardly any color
  vec3 ground = mix(vec3(gray), own, 0.70) * mix(vec3(0.050, 0.092, 0.150), vec3(0.150, 0.240, 0.420), up);
  vec3 lamp = texture(lit, uv).rgb; float deep = farOf(texture(form, at).b);
  // a pool of light on the soft grass behind is as wide as it is out of focus, and shows more
  ground += own * lamp / (1.0 + 0.42 * lamp.r) * (1.0 + 3.0 * smoothstep(2.2, 6.0, deep));
  // night air lies between the far flowers and us, and takes the light of what flies in it
  float air = 1.0 - exp(-max(deep - 2.2, 0.0) / 14.0);
  vec3 cool = mix(vec3(0.022, 0.054, 0.108), vec3(0.052, 0.078, 0.128), exp(-pow((p.x - 0.10) / 0.28, 2.0)) * 0.6);
  ground = mix(ground, cool + texture(haze, uv).rgb * 1.5, air * 0.66);
  c = mix(c, ground, plate.a);
  // a week before, the evening is not so late yet
  c *= mix(1.45, 1.0, near);
  c += texture(glow, uv).rgb + texture(haze, uv).rgb;
  // the words stand in the quieter part of the meadow, and until the day itself so does the button
  float words = smoothstep(0.40, 0.24, uv.x), button = smoothstep(quiet - 0.05, quiet + 0.05, uv.x) * (1.0 - smoothstep(0.86, 0.97, near));
  c *= 1.0 - max(words * 0.58, button * 0.32);

  float top = max(c.r, max(c.g, c.b)); c = mix(c, vec3(top) * vec3(1.0, 0.89, 0.60), 0.62 * smoothstep(0.7, 2.4, top));
  c = 1.0 - exp(-c * 2.5);
  c = pow(c, vec3(0.74));
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 130.0, 1.0);
}`;

export const open: OpenScene = async (stage) => {
  const { land, form } = await loadField(stage, "night");
  const { width: w, height: h } = stage.canvas;
  const frame = frameOf(stage.shape);
  const picture = stage.program(PICTURE);
  const lit = stage.target(w / 4, h / 4);
  const glow = stage.target(w, h);
  const haze = stage.target(w / 8, h / 8);
  const blow = wind(stage, frame);
  const fly = swarm(stage, frame, form);
  return {
    paint({ t, near }) {
      const breeze = blow(t);
      fly({ lit, glow, haze }, breeze, t, near, land);
      picture.use({
        breeze,
        land,
        form,
        lit: lit.tex,
        glow: glow.tex,
        haze: haze.tex,
        frame,
        t,
        near,
        quiet: stage.shape < 5 ? 0.6 : 0.8,
      });
      stage.fill(null);
    },
  };
};
