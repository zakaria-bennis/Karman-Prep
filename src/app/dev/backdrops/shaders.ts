// The two moving directions' shaders (/dev/backdrops, options round of 2026-12-05).
import { NOISE } from "./gl";

/** C, "Dusk sky": a living sky with everything game-like taken out. No ground, trees, water, stars or
 *  flying camera: only clouds moving slowly across a deep sky, lit from below by a sun just under the
 *  horizon (a blue morning sky by day). Drawn flat on the screen, so nothing is stretched. */
export const CLOUDS = `
precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform float u_dark;
${NOISE}
float dens(vec2 p, float t){
  vec2 q = vec2(fbm(p * 0.5 + vec2(t * 0.010, 0.0)), fbm(p * 0.5 + vec2(5.2, 1.3 - t * 0.006)));
  float f = fbm(p + q * 1.3 + vec2(t * 0.022, t * 0.004));
  return clamp((f - 0.37) * 2.6, 0.0, 1.0);
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float y = uv.y + 0.5;
  // blue hour: the sun is just under the horizon, low and to the right; by day it is mid-morning
  vec2 sun = vec2(0.70, -0.62);
  vec3 skyTop = mix(vec3(0.36, 0.53, 0.80), vec3(0.020, 0.032, 0.080), u_dark);
  vec3 skyMid = mix(vec3(0.62, 0.74, 0.90), vec3(0.060, 0.085, 0.170), u_dark);
  vec3 skyLow = mix(vec3(0.97, 0.93, 0.86), vec3(0.30, 0.25, 0.30), u_dark);
  vec3 sunCol = mix(vec3(1.0, 0.93, 0.80), vec3(1.0, 0.74, 0.50), u_dark);
  vec3 col = mix(skyLow, skyMid, smoothstep(0.0, 0.45, y));
  col = mix(col, skyTop, smoothstep(0.35, 1.0, y));
  float sd = length((uv - sun) * vec2(0.7, 1.0));
  col += sunCol * exp(-sd * 2.4) * mix(0.25, 0.30, u_dark);
  // the clouds: density here, and how much cloud lies between here and the sun (its shadow)
  vec2 p = uv * vec2(2.6, 5.2) + vec2(0.0, 1.0);
  float d = dens(p, t);
  vec2 toSun = normalize(sun - uv) * vec2(2.6, 5.2);
  float sh = 0.0;
  for (int i = 1; i <= 5; i++) sh += dens(p + toSun * 0.03 * float(i), t);
  float trans = exp(-sh * 0.9);
  float alpha = 1.0 - exp(-d * 4.0);
  vec3 dark = mix(vec3(0.62, 0.67, 0.77), vec3(0.13, 0.14, 0.23), u_dark);
  vec3 lit = mix(vec3(1.04, 1.01, 0.97), vec3(0.86, 0.56, 0.50), u_dark);
  float near = exp(-sd * 0.75);
  vec3 cloud = mix(dark, lit, trans * (0.45 + 0.55 * near));
  // thin edges glow when the light is behind them
  cloud += sunCol * (1.0 - alpha) * alpha * 2.0 * near * mix(0.35, 0.45, u_dark);
  // fewer clouds high up, where the words are
  float keep = (1.0 - smoothstep(0.45, 1.0, y)) * 0.75 + 0.25;
  col = mix(col, cloud, alpha * keep);
  float v = 1.0 - smoothstep(0.3, 1.35, length(uv * vec2(0.72, 1.0)));
  col *= mix(0.84, 1.0, v);
  gl_FragColor = vec4(col, 1.0);
}
`;

/** E, "Window light": soft sunlight (by day) or moonlight (at night) falling through a window onto a wall,
 *  with the shadows of leaves outside moving a little in the wind. The round spots are the sun's own
 *  image through gaps in the leaves, as under a real tree. */
export const WINDOW = `
precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform float u_dark;
${NOISE}
vec2 hash2(vec2 p){ return vec2(hash(p), hash(p + 17.3)); }
float spots(vec2 p, float r){
  vec2 i = floor(p), f = fract(p);
  float m = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 o = hash2(i + g);
    m = min(m, length(g + o - f) - r * (0.55 + 0.45 * hash(i + g + 3.1)));
  }
  return 1.0 - smoothstep(-0.10, 0.10, m);
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time;
  // the wall: a soft vertical light and a darker floor-ward corner
  vec3 wallHi = mix(vec3(0.94, 0.89, 0.81), vec3(0.090, 0.110, 0.165), u_dark);
  vec3 wallLo = mix(vec3(0.83, 0.77, 0.69), vec3(0.050, 0.060, 0.095), u_dark);
  vec3 col = mix(wallLo, wallHi, smoothstep(-0.7, 0.6, uv.y - uv.x * 0.25));
  // the patch of light, thrown at an angle (sheared), with the window's cross
  vec2 w = vec2(uv.x + uv.y * 0.58 - 0.18, uv.y + 0.02);
  vec2 half_ = vec2(0.58, 0.40);
  float soft = 0.035;
  float patch = smoothstep(-soft, soft, half_.x - abs(w.x)) * smoothstep(-soft, soft, half_.y - abs(w.y));
  float bar = 0.018;
  float cross_ = smoothstep(bar - soft * 0.6, bar + soft * 0.6, abs(w.x)) *
                 smoothstep(bar - soft * 0.6, bar + soft * 0.6, abs(w.y));
  // wind: slow sways with the odd gust
  float gust = 0.5 + 0.5 * sin(t * 0.11) * sin(t * 0.07 + 1.3);
  vec2 sway = vec2(sin(t * 0.37) + 0.5 * sin(t * 0.83 + 1.7), cos(t * 0.29) * 0.6) * (0.012 + 0.03 * gust);
  vec2 lp = w * 4.5 + sway;
  float canopy = fbm(lp * 1.3 + fbm(lp * 0.6 + t * 0.01) * 0.9);
  float gaps = smoothstep(0.50, 0.62, canopy);
  float near = smoothstep(0.44, 0.56, canopy);
  float dots = spots(vec2(lp.x * 2.2, lp.y * 2.8) + sway * 3.0, 0.16 + 0.10 * noise(lp * 2.0)) * near * (1.0 - gaps);
  float light = patch * cross_ * clamp(gaps * 0.85 + dots * 0.45, 0.0, 1.0);
  vec3 sunCol = mix(vec3(1.00, 0.86, 0.62), vec3(0.62, 0.70, 0.88), u_dark);
  float power = mix(0.30, 0.34, u_dark);
  col += sunCol * light * power;
  // a little light bounces off the patch into the room
  col += sunCol * patch * mix(0.035, 0.018, u_dark);
  float v = 1.0 - smoothstep(0.2, 1.3, length(uv * vec2(0.75, 1.0)));
  col *= mix(0.86, 1.0, v);
  gl_FragColor = vec4(col, 1.0);
}
`;
