/*
 * The lake's surface. What it mirrors is a second view of the whole place, taken from under the water looking
 * up (scene.ts); here each point of the surface looks up where its own small waves would send the eye. Calm
 * water is a mirror, softened and drawn out downward by waves too small to see one by one. Where a breath of
 * wind lies on it, the surface is rough and takes the colour of the higher sky: the cat's-paws that wander
 * across. Straight down it is clear (the shore shows through); at a low angle it is nearly all mirror.
 */
import { COMMON } from "./paint";

export const WATER_VERT = /* glsl */ `
varying vec3 vW;
void main() {
  vW = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
`;

export const waterFrag = (taps: number) =>
  COMMON +
  /* glsl */ `
varying vec3 vW;
uniform sampler2D uMirrored, uWaves, uStones;
uniform mat4 uMirrorView;
uniform vec4 uWave[3], uPaw[2];
uniform float uFar, uNear;
vec2 turn(vec2 p, float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)) * p; }
vec3 mirrored(vec3 r, float lod) {
  vec4 p = uMirrorView * vec4(r, 0.);
  vec2 uv = clamp(p.xy / p.w * .5 + .5, .002, .998);
  return textureLod(uMirrored, uv, lod).rgb;
}
void main() {
  vec3 V = vW - cameraPosition;
  float dist = length(V);
  V /= dist;
  float q = -vW.z - edge(vW.x + uFar), alpha = 1.;
  if (q < 9.) {
    float lap = .012 * sin(uTime * .9 + vW.x * .7) + .008 * sin(uTime * .53 - vW.x * 1.9);
    float deep = lap - bed(q) - texture2D(uStones, vec2(vW.x + uNear, vW.z) / 7.).b * .13;
    alpha = smoothstep(0., .035, deep);
    if (alpha <= 0.) discard;
  }

  /* breaths of wind, longer across than away */
  vec4 p1 = texture2D(uNoise, vW.xz * vec2(1. / 900., 1. / 420.) + uPaw[0].xy);
  vec4 p2 = texture2D(uNoise, vW.xz * vec2(1. / 260., 1. / 150.) + uPaw[0].zw + p1.rg * .15);
  vec4 p3 = texture2D(uNoise, vW.xz * vec2(1. / 47., 1. / 30.) + uPaw[1].xy + p2.rg * .1);
  float wind = smoothstep(.44, .68, p1.r * .62 + p2.r * .34 + (p3.g - .5) * .22);
  wind *= mix(.55, 1., uDay) * smoothstep(8., 60., dist);

  /* waves big enough to see, each layer on its own way */
  vec2 s0 = texture2D(uWaves, turn(vW.xz, .0) * .045 + uWave[0].zw).rg - .502;
  vec2 s1 = turn(texture2D(uWaves, turn(vW.xz, .7) * .135 + uWave[1].zw).rg - .502, -.7);
  vec2 s2 = turn(texture2D(uWaves, turn(vW.xz, -.5) * .43 + uWave[2].xy).rg - .502, .5);
  float size = .010 + .058 * wind;
  vec2 slope = (s0 * .55 + s1 * .8 + s2 * (.55 + wind)) * 2.6 * size;
  /* and those too small or too far to see, which blur the mirror instead */
  float rough = size * (.16 + .62 * smoothstep(12., 260., dist)) + .0012;
  /* at night the eye, like a camera, gathers light for longer: the mirror is drawn out further */
  rough += (1. - uDay) * .012;

  float low = max(-V.y, .0004);
  /* near the edge of sight only the sides that face the eye are seen */
  slope.y = slope.y * smoothstep(0., .12, low + size * .5) ;
  float lift = rough * .55 * (1. - smoothstep(.0, .25, low));
  float jitter = grain(gl_FragCoord.xy) - .5;
  vec3 sum = vec3(0.);
  float weight = 0.;
  for (int i = 0; i < ${taps}; i++) {
    float t = ((float(i) + .5 + jitter * .55) / ${taps}. - .5) * 2.;
    float g = exp(-t * t * 1.6);
    vec3 N = normalize(vec3(-slope.x, 1., -slope.y + lift + t * rough * 1.7));
    vec3 R = reflect(V, N);
    R.y = abs(R.y) + .0008;
    sum += mirrored(R, clamp(log2(1. + rough * mix(120., 60., uDay)), 0., 4.)) * g;
    weight += g;
  }
  vec3 seen = sum / weight;

  float facing = clamp(low + slope.y * .6 + rough * .9, 0., 1.);
  float F = .02 + .98 * pow(1. - facing, 5.);
  /* a shade more mirror than nature gives, so the peaks lie on the water */
  F = mix(F, .02 + .98 * pow(1. - facing, 3.6), .75) * .97 * alpha;
  /* mist and distance lie on the water as they do on the land */
  vec3 col = seen;
  col = air(col, vec3(V.x, .03, V.z), dist * .8, 0.);
  /* light adds up before the eye squeezes it: what is mirrored goes on top, and dims what shows through */
  gl_FragColor = give(col * F, 1.);
  float bright = dot(gl_FragColor.rgb, vec3(.3, .59, .11));
  gl_FragColor.a = 1. - (1. - F) * (1. - .6 * bright);
}
`;
