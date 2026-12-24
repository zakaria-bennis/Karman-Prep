/*
 * How the sand of the recall sculpture is painted (sand.ts): raised from its height pictures, lit by the hall like
 * everything else that moves, with a low light from the side so that every furrow shows.
 */
import { LIVE_LIGHT, SHARED } from "./paint";

const HEIGHT = /* glsl */ `
uniform sampler2D uHigh;
uniform float uTray, uFrom, uTurned, uWind, uPath;
const float TWO_PI = 6.2831853;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cloud(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
/* how much of the groove is there after n rounds: scripts/dev/gallery/sand.py, worn() */
float worn(float n) { return n <= 1.0 ? 0.0 : (1.0 - pow(0.52, n - 1.0)) / (1.0 - pow(0.52, 4.0)); }
float groove(vec3 m, float n) { return n < 0.5 ? 0.0 : mix(m.x, m.y, worn(min(n, 5.0))); }
/* the sand's height at a place, in meters */
float high(vec2 p, float blur) {
  vec3 m = textureLod(uHigh, p / (2.0 * uTray) + 0.5, blur).rgb * 0.01;
  /* how often the tool has passed here, and whether it is just passing */
  float g = (uTurned - mod(atan(p.y, p.x) - uFrom, TWO_PI)) / TWO_PI;
  float n = max(floor(g) + 1.0, 0.0), just = n < 0.5 ? 1.0 : smoothstep(0.0, uPath > 0.5 ? 0.02 : 0.006, fract(g));
  /* the wind takes hold in one place sooner than in the next */
  float gone = smoothstep(0.0, 1.0, uWind * 1.6 - 0.6 * cloud(p * 9.0 + 3.0));
  if (uPath < 0.5) return mix(m.x * (n < 1.5 ? min(n, 1.0) * just : 1.0), m.y, gone);
  float now = mix(groove(m, n - 1.0), groove(m, n), just);
  /* the ball makes its path new again */
  float again = clamp(n - 6.0 + just, 0.0, 2.0) * 0.5;
  return mix(now, mix(m.z, m.y, again * 0.85), gone);
}
`;

export const SAND_VERT = /* glsl */ `
precision highp float;
uniform mat3 uTurn;
${HEIGHT}
varying vec3 vAt;
varying vec2 vPlace;
void main() {
  /* the sheet lies in the tray: right is x, up the slope is away */
  vec4 local = modelMatrix * vec4(position, 1.0);
  vPlace = position.xz * vec2(uTray, -uTray);
  local.xyz += uTurn * vec3(0.0, high(vPlace, 1.0), 0.0);
  vAt = local.xyz;
  gl_Position = projectionMatrix * viewMatrix * local;
}
`;

export const SAND_FRAG = /* glsl */ `
${SHARED}
${LIVE_LIGHT}
${HEIGHT}
uniform mat3 uTurn;
uniform vec3 uTool;
varying vec3 vAt;
varying vec2 vPlace;
void main() {
  vec2 p = vPlace;
  float r = length(p);
  float step_ = 2.0 * uTray / 448.0 * 0.9;
  float h = high(p, 0.0);
  vec2 slope = vec2(high(p + vec2(step_, 0.0), 0.0) - high(p - vec2(step_, 0.0), 0.0),
                    high(p + vec2(0.0, step_), 0.0) - high(p - vec2(0.0, step_), 0.0)) / (2.0 * step_);
  /* grains, where the eye is near enough to tell them apart */
  vec2 cell = p * 760.0;
  float close = clamp(1.6 - length(fwidth(cell)) * 0.55, 0.0, 1.0);
  float a = cloud(cell), b = cloud(cell * 0.41 + 17.0);
  slope += (vec2(cloud(cell + vec2(0.6, 0.0)) - a, cloud(cell + vec2(0.0, 0.6)) - a)) * 0.42 * close;
  slope += (vec2(cloud(p * 120.0 + vec2(0.3, 0.0)), cloud(p * 120.0 + vec2(0.0, 0.3))) - cloud(p * 120.0)) * 0.16;
  vec3 n = normalize(vec3(-slope, 1.0));
  /* tray to hall */
  vec3 way = normalize(uTurn * vec3(n.x, n.z, -n.y)), flat_ = normalize(uTurn * vec3(0.0, 1.0, 0.0));

  /* the low light, from the left and above, and what the sand itself keeps from it */
  vec3 low = normalize(vec3(-0.72, 0.5, 0.52));
  float clear = 1.0;
  for (int i = 1; i <= 9; i++) {
    float d = 0.0042 * float(i) * (1.0 + 0.12 * float(i));
    float over = high(p + low.xy * d, 0.0) - (h + low.z / length(low.xy) * d * 1.0);
    clear = min(clear, 1.0 - smoothstep(-0.0012, 0.0016, over));
  }
  float relief = max(dot(n, low), 0.0) / low.z * mix(0.22, 1.0, clear);
  /* a furrow sees less of the room than a ridge */
  float hollow = clamp(1.0 + (h - high(p, 4.0)) * 46.0, 0.45, 1.16) * clamp(1.0 + (h - high(p, 2.2)) * 90.0, 0.6, 1.2);

  vec3 real = vec3(vAt.x, abs(vAt.y), vAt.z);
  float seen = uDay > 0.99 || uRaw > 0.5 ? 1.0 : unshaded(real, flat_);
  vec3 day = sky(uSkyDay, way) * 0.42 + sky(uSkyDay, flat_) * 0.62 * relief;
  vec3 dusk = sky(uSkyDusk, way) + lamp(real, flat_) * seen * (0.2 + 0.8 * relief);
  vec3 lit = mix(dusk, day, uDay) * hollow;

  /* its lip keeps the sky off the edge, and the tool off what lies under it */
  lit *= 0.5 + 0.5 * smoothstep(0.0, 0.05, uTray - r);
  if (uPath > 0.5) {
    vec3 to = uTool - vAt;
    float d2 = dot(to, to);
    lit *= 1.0 - 0.85 * clamp(0.0021 / d2, 0.0, 1.0) * clamp(dot(flat_, to) / sqrt(d2) + 0.15, 0.0, 1.0);
  } else {
    float along = dot(p, uTool.xy), off = abs(p.x * uTool.y - p.y * uTool.x);
    lit *= 1.0 - 0.34 * smoothstep(-0.14, -0.08, along) * smoothstep(0.042, 0.0, off) * (1.0 - 0.6 * uTool.z);
  }
  float here = smoothstep(7.0, 2.6, abs(vAt.x - uHere));
  lit *= mix(mix(0.62, 1.0, here), 1.0, uDay);

  /* pale and dry on top, dark and a little damp below */
  vec3 dry = vec3(0.66, 0.545, 0.4), damp = vec3(0.27, 0.185, 0.115);
  vec3 skin = mix(dry, damp, smoothstep(0.004, 0.019, -h) * 0.9);
  float fleck = hash(floor(cell * 0.8));
  skin *= 1.0 + close * ((b - 0.5) * 0.3 + (a - 0.5) * 0.28);
  skin *= mix(1.0, fleck > 0.965 ? 0.45 : fleck < 0.03 ? 1.5 : 1.0, close);
  skin *= 0.95 + 0.1 * cloud(p * 14.0);
  gl_FragColor = finish(skin * lit);
}
`;

export const GRAINS_VERT = /* glsl */ `
attribute vec4 seed;
uniform float uTray, uApart, uDrift, uGust, uSec, uPixels;
varying float vGlow;
void main() {
  /* each flies a little way with the leaf's wind, hops, and comes to rest */
  float side = seed.w < 0.5 ? -1.0 : 1.0, own = fract(seed.w * 2.0);
  float r = sqrt(seed.x) * uTray * 1.02, a = seed.y * 6.2831853;
  vec2 p = r * vec2(cos(a), sin(a));
  p.x += uDrift * (0.1 + 0.26 * own);
  p.y += 0.02 * sin(uSec * (2.0 + 3.0 * own) + seed.z * 40.0);
  float hop = uGust * (0.006 + 0.05 * seed.z * seed.z) * (0.6 + 0.4 * sin(uSec * 7.0 + own * 50.0));
  vec4 at = modelMatrix * vec4(p.x + side * uApart, hop + 0.002, -p.y, 1.0);
  gl_Position = projectionMatrix * viewMatrix * at;
  gl_PointSize = max(1.0, uPixels * (0.0016 + 0.0018 * own) / gl_Position.w);
  vGlow = uGust * (0.35 + 0.65 * own) * (1.0 - smoothstep(uTray * 0.97, uTray * 1.16, length(p)));
}
`;
export const GRAINS_FRAG = /* glsl */ `
${SHARED}
varying float vGlow;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  vec3 c = vec3(0.7, 0.58, 0.42) * mix(0.62, 1.15, uDay);
  gl_FragColor = vec4(finish(c).rgb, (1.0 - smoothstep(0.5, 1.0, d)) * vGlow * 0.8);
}
`;
