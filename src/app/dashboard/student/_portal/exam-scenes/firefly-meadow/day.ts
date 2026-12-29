// The same meadow on a June morning, the sun behind the flowers. A week before the exam one or two butterflies go
// from bloom to bloom; more come every day, and on exam day the air is full of them, near and far.
import { NOISE, type OpenScene } from "../stage";
import { butterflies } from "./butterflies";
import { FIELD, frameOf, loadField, wind } from "./field";

const PICTURE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D land, wings, shade; uniform float t, near;
${NOISE}
${FIELD}
// sky, hills and woods
vec3 behind(vec2 p, float sun){
  // a morning sky low down: nearly white, warmer toward the sun at the right
  vec3 c = mix(vec3(0.86, 0.93, 0.98), vec3(0.36, 0.61, 0.93), smoothstep(0.008, 0.050, p.y) * (1.0 - 0.45 * sun));
  float cloud = smoothstep(0.42, 0.72, fbm(vec2(p.x * 6.0 - t * 0.007, p.y * 52.0 + 1.0)));
  c = mix(c, vec3(1.02, 1.0, 0.97), cloud * 0.75) + vec3(0.20, 0.13, 0.03) * sun;
  // hills and woods in the haze, too far for the lens to draw sharp
  float hill = 0.0085 + 0.0135 * noise(vec2(p.x * 4.6 + 0.6, 3.0)) + 0.0035 * noise(vec2(p.x * 15.0, 8.0));
  c = mix(c, vec3(0.44, 0.60, 0.72) + vec3(0.22, 0.14, 0.02) * sun, smoothstep(0.0016, -0.0016, p.y - hill) * 0.85);
  // rounded crowns of every size, higher where the wood is old
  float old = smoothstep(0.30, 0.75, noise(vec2(p.x * 5.5, 15.0)));
  float wood = 0.0022 + 0.0095 * old + (0.0050 * sqrt(noise(vec2(p.x * 62.0, 1.0))) + 0.0022 * noise(vec2(p.x * 170.0, 6.0))) * (0.45 + 0.55 * old);
  float leaf = noise(p * vec2(190.0, 300.0)) * 0.6 + noise(p * vec2(420.0, 640.0)) * 0.4;
  vec3 trees = mix(vec3(0.17, 0.28, 0.20), vec3(0.36, 0.47, 0.24), smoothstep(0.35, 0.7, leaf) * (0.4 + 0.6 * sun)) + vec3(0.10, 0.12, 0.13);
  c = mix(c, trees, smoothstep(0.0013, -0.0013, p.y - wood) * 0.90);
  float mist = exp(-pow((p.y + 0.002) / 0.0075, 2.0)) * (0.45 + 0.55 * fbm(vec2(p.x * 9.0 - t * 0.018, p.y * 70.0)));
  c = mix(c, vec3(0.90, 0.94, 0.92) + vec3(0.12, 0.08, 0.0) * sun, mist * 0.4);
  return c;
}
void main(){
  vec2 p = frame.xy + uv * frame.zw;
  float sun = exp(-pow((p.x - 0.46) / 0.36, 2.0));
  vec2 at = onPlate(uv); vec4 plate = texture(land, at); plate.a *= step(at.y, 0.998);
  vec3 c = plate.a < 0.996 ? behind(p, sun) : vec3(0.0);
  vec3 ground = pow(plate.rgb, vec3(2.35)) * 2.5;
  // young grass in low sun is greener and warmer than the even light of the render leaves it
  ground = max(mix(vec3(dot(ground, vec3(0.3, 0.59, 0.11))), ground, 1.22), 0.0) * vec3(0.95, 1.07, 0.94);
  // the shadows of clouds go over the grass, light and wide
  float lit = texture(breeze, uv).b;
  ground *= mix(vec3(0.84, 0.90, 1.0), vec3(1.22, 1.15, 0.98), lit);
  ground *= 1.0 - texture(shade, uv).r;
  // air between us and the far flowers
  ground = mix(ground, vec3(0.82, 0.88, 0.84) + vec3(0.12, 0.08, 0.0) * sun, smoothstep(-0.055, 0.004, p.y) * 0.10);
  c = mix(c, ground, plate.a);

  vec4 fly = texture(wings, uv);
  c = c * (1.0 - fly.a) + fly.rgb;
  c += vec3(0.05, 0.037, 0.015) * sun;

  c = 1.0 - exp(-c * 1.95);
  c = pow(c, vec3(1.0 / 1.85));
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 180.0, 1.0);
}`;

export const open: OpenScene = async (stage) => {
  const [{ land, form }, pattern] = await Promise.all([
    loadField(stage, "day"),
    stage.picture(
      `/exam-scenes/firefly-meadow/wings${stage.canvas.width > 1300 ? "" : "-small"}.webp`
    ),
  ]);
  const { width: w, height: h } = stage.canvas;
  const frame = frameOf(stage.shape);
  const picture = stage.program(PICTURE);
  const wings = stage.target(w, h);
  const shade = stage.target(w / 3, h / 3);
  const blow = wind(stage, frame);
  const fly = butterflies(stage, frame, { land, form, pattern });
  return {
    paint({ t, near }) {
      const breeze = blow(t);
      fly({ wings, shade }, breeze, t, near);
      picture.use({
        land,
        breeze,
        wings: wings.tex,
        shade: shade.tex,
        frame,
        t,
        near,
      });
      stage.fill(null);
    },
  };
};
