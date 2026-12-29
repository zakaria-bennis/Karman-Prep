// The colors a prism draws out of one thin line of sun, worked out from how glass bends each of them: near the glass
// they still lie over each other and make white with a red and a blue edge, further off they part, red at one side,
// violet at the other, each as soft as the line of light is wide.
import type { Stage } from "../stage";

/** The table of colors reaches this far from the glass (card heights), at full spread. */
export const REACH = 8;

const PAINT = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
float g(float x, float mid, float a, float b){ float d = (x - mid) * (x < mid ? a : b); return exp(-0.5 * d * d); }
// how the eye takes one wavelength (Wyman, Sloan and Shirley's fit), as linear screen colors
vec3 seen(float nm){
  float x = 0.362 * g(nm, 442.0, 0.0624, 0.0374) + 1.056 * g(nm, 599.8, 0.0264, 0.0323) - 0.065 * g(nm, 501.1, 0.049, 0.0382);
  float y = 0.821 * g(nm, 568.8, 0.0213, 0.0247) + 0.286 * g(nm, 530.9, 0.0613, 0.0322);
  float z = 1.217 * g(nm, 437.0, 0.0845, 0.0278) + 0.681 * g(nm, 459.0, 0.0385, 0.0725);
  return vec3(3.2406 * x - 1.5372 * y - 0.4986 * z, -0.9689 * x + 1.8758 * y + 0.0415 * z, 0.0557 * x - 0.204 * y + 1.057 * z);
}
void main(){
  float r = uv.x * uv.x * ${REACH.toFixed(1)}, off = (uv.y * 2.0 - 1.0) * (0.10 + 0.22 * r);
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 64; i++) {
    float nm = 400.0 + 290.0 * float(i) / 63.0;
    // glass bends blue more than red (Cauchy's formula), drawn wider than a small room would show it
    float bent = (3.0e5 / (nm * nm) - 1.0) * 0.18; bent = bent > 0.0 ? bent * 0.86 : bent;
    float d = (off - bent * r) / (0.034 + 0.020 * r);
    sum += seen(nm) * exp(-d * d);
  }
  // a color no screen can show is brought in with a little white
  sum -= min(0.0, min(sum.r, min(sum.g, sum.b)));
  o = vec4(sum / 24.0 * pow(1.0 + 7.0 * r, 0.62), 1.0);
}`;

/** The fan as a picture: along it the distance from the glass (its square root), across it the angle. */
export function fanOf(stage: Stage): WebGLTexture {
  const to = stage.target(384, 256);
  stage.program(PAINT).use({});
  stage.fill(to);
  return to.tex;
}

/** `fan(p, from, way, spread)`: the light at a point of the table that comes from a prism at `from`, going `way`. */
export const FAN = `
vec3 fan(sampler2D colors, vec2 p, vec2 from, vec2 way, float spread){
  vec2 d = p - from; float r = dot(d, way), off = dot(d, vec2(-way.y, way.x)); if (r <= 0.0) return vec3(0.0);
  float k = r * spread; vec2 at = vec2(sqrt(k / ${REACH.toFixed(1)}), off / (0.10 + 0.22 * k) * 0.5 + 0.5);
  if (at.y <= 0.0 || at.y >= 1.0) return vec3(0.0);
  return texture(colors, min(at, vec2(0.999))).rgb * smoothstep(0.0, 0.03, r);
}`;
