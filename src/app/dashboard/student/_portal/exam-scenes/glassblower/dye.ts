// The colored glass in the wall, unrolled: along the pipe across, once round it up. Rods of cobalt, sea green, rose and
// amber are laid on the drop and drawn into swirls by the turning, with threads of white glass between them.
import { NOISE, type Stage } from "../stage";
import { FIELD } from "./shape";

const PAINT = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
${NOISE}
void main(){
  float x = ${FIELD.from.toFixed(2)} + uv.x * ${FIELD.long.toFixed(2)}, a = uv.y * 6.28319; vec2 round_ = vec2(cos(a), sin(a));
  float waves = noise(round_ * 1.6 + x * vec2(1.4, 1.1) + 9.0) - 0.5, twist = a * 3.0 + x * 4.6 + waves * 5.0;
  float band = 0.5 + 0.5 * sin(twist), other = 0.5 + 0.5 * sin(twist * 2.0 + 1.3 + waves * 4.0), k = 0.5 + 0.5 * sin(a + x * 2.1 + waves * 3.0);
  // what each color of glass takes out of the light
  vec3 blue = vec3(6.5, 3.4, 0.35), green = vec3(6.0, 0.7, 1.6), rose = vec3(0.4, 5.6, 2.4), amber = vec3(0.15, 1.9, 7.0);
  vec3 c = mix(mix(blue, green, smoothstep(0.15, 0.55, k)), mix(rose, amber, smoothstep(0.35, 0.8, other)), smoothstep(0.42, 0.66, k));
  // drawn out, a color runs in fine streaks
  float streak = 0.72 + 0.56 * noise(vec2(twist * 7.0, x * 1.5) + round_);
  float edge = smoothstep(0.34, 0.72, band) * streak, thread = smoothstep(0.965, 0.995, sin(twist * 2.0 + 0.6)) + 0.7 * smoothstep(0.975, 0.998, sin(twist * 3.0 + 2.4 + waves));
  thread *= smoothstep(0.0, 0.3, band);
  // small bubbles that stayed in the glass
  vec2 g = vec2(x * 15.0, uv.y * 30.0), i = floor(g); float r = hash(i + 5.0);
  if (r > 0.84) { float d = length(g - i - 0.3 - 0.4 * vec2(hash(i + 1.0), hash(i + 2.0))) / (0.09 + 0.13 * hash(i + 3.0)); thread += 0.8 * smoothstep(0.35, 0.0, abs(d - 0.8)) + 0.6 * smoothstep(0.4, 0.0, d); }
  o = vec4(c * edge + vec3(0.30, 0.16, 0.22), min(thread, 1.0));
}`;

export function dyed(stage: Stage): WebGLTexture {
  const to = stage.target(1024, 512);
  stage.program(PAINT).use({});
  stage.fill(to);
  return to.tex;
}
