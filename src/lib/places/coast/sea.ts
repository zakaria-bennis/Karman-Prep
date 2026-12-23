/*
 * The coast's sea. Three kinds of wave: the long swell, which bends in around the headlands and arrives at
 * each rock when the baked map says so; small waves worked out afresh for every picture (swell.ts); and a
 * finer copy of those for the ripples. The foam knows how far it is from the rock and how long ago the last
 * swell struck there: it bursts, spreads out, thins into lace and drifts, and every swell is its own size.
 */
import { AIR, HEAD } from "./air";
import { MAP } from "./shape";

/** The long swell: metres from crest to crest, and the way it travels (as in coast-bake.py). */
export const SWELL = { length: 104, x: -0.62246, z: 0.78264 } as const;
const K = (2 * Math.PI) / SWELL.length;
export const BEAT = (2 * Math.PI) / Math.sqrt(9.81 * K);

/** The swell's timing, for everything it touches: the water, the foot of the rock, the spray. */
export const WAVES = /* glsl */ `
uniform sampler2D uPhase, uShore, uWater, uSmall;
uniform float uSwell;
const float TURN = 6.2831853;
const vec2 K = vec2(${(K * SWELL.x).toFixed(7)}, ${(K * SWELL.z).toFixed(7)});
vec2 onMap(vec2 p) { return vec2(p.x / PERIOD, (p.y - (${MAP.z0}.)) / ${MAP.z1 - MAP.z0}.); }
/** Which swell is here: whole numbers are the hollows between them. */
float beat(vec2 p) {
  float bend = (texture2D(uNoise, p * 3. / PERIOD).r - .5) * 2.2;
  return (uSwell - dot(K, p) - texture2D(uPhase, onMap(p)).r + bend) / TURN;
}
/** How big swell number n is at this place along it. */
float size(float n, vec2 p) {
  float along = (p.x * 9. + p.y * 5.) / PERIOD;
  return .30 + 1.15 * texture2D(uNoise, vec2(along, (n + .5) / 64.)).r;
}
float swellAt(vec2 p, float open) {
  float b = beat(p), f = fract(b);
  float c = .5 - .5 * cos(TURN * f);
  float s = size(floor(b), p);
  return (pow(c, 1.7) * s * s * 2.5 - .7) * (.25 + .75 * open);
}
`;

export const SEA_VERT =
  HEAD +
  WAVES +
  /* glsl */ `
varying vec3 vP;
varying vec3 vS;
void main() {
  vec2 p = uCam.xz + position.xz;
  float away = length(position.xz);
  float open = texture2D(uWater, onMap(p)).g;
  float e = 3. + away * .004;
  float h = swellAt(p, open);
  vS = vec3((swellAt(p + vec2(e, 0.), open) - h) / e, h, (swellAt(p + vec2(0., e), open) - h) / e);
  float fade = 1. - smoothstep(2500., 6000., away);
  vS *= fade;
  vP = vec3(p.x, vS.y - away * away / 9.0e6, p.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}
`;

export const seaFrag = (small: boolean) =>
  AIR +
  WAVES +
  /* glsl */ `
varying vec3 vP;
varying vec3 vS;
uniform sampler2D uFoam;
const float BEAT = ${BEAT.toFixed(4)};
float lace(vec2 p) {
  float a = texture2D(uFoam, p * 46. / PERIOD).r;
  ${small ? "return a;" : "float b = texture2D(uFoam, vec2(p.x * 121. + p.y * 37., p.y * 121. - p.x * 37.) / PERIOD).r;\n  return a * .62 + b * .38;"}
}
void main() {
  vec2 p = vP.xz;
  vec3 V = vP - uCam;
  float dist = length(V);
  V /= dist;
  vec2 m = onMap(p);
  float r = texture2D(uShore, m).r, d = 256. * r * r;
  vec4 W = texture2D(uWater, m);
  float inside = step(m.y, 1.) * smoothstep(0., .04, m.y);
  W = mix(vec4(1., 1., 1., 1.), W, inside);
  d = mix(256., d, inside);
  float deep = 60. * W.r * W.r, open = W.g;

  // which way the rock lies
  vec2 e = vec2(4. / PERIOD, 4. / ${MAP.z1 - MAP.z0}.);
  float rx = texture2D(uShore, m + vec2(e.x, 0.)).r, rz = texture2D(uShore, m + vec2(0., e.y)).r;
  vec2 out_ = vec2(rx * rx - r * r, rz * rz - r * r) * 64.;
  out_ /= max(length(out_), .35);

  // slopes, finest first to go with distance
  vec4 s1 = texture2D(uSmall, p * 13. / PERIOD);
  vec4 s2 = texture2D(uSmall, vec2(p.x * 65. + p.y * 23., p.y * 65. - p.x * 23.) / PERIOD);
  float lee = .45 + .55 * open;
  vec2 sl = s1.ba * lee + vec2(s2.b * 65. - s2.a * 23., s2.a * 65. + s2.b * 23.) / 68.95 * .55;
  float pinch = clamp(1. - s1.g * .9, .55, 1.6);
  sl = vS.xz * 1.15 + sl / pinch;
  vec3 N = normalize(vec3(-sl.x, 1., -sl.y));
  float face = max(dot(-V, N), .0);
  float rough = smoothstep(150., 2600., dist);
  float fres = .02 + .98 * pow(1. - max(face, .02 + .10 * rough), 5.) * mix(1., .80, rough);

  // what the water mirrors: the sky, or the cliff where one stands in the way
  vec3 Rf = reflect(V, N);
  Rf.y = abs(Rf.y) + .05 * rough + .01;
  Rf = normalize(Rf);
  vec3 mirror = sky(Rf);
  float to = max(dot(normalize(Rf.xz), -out_), 0.);
  float wall = (1. - smoothstep(.5, 1.25, Rf.y / max(length(Rf.xz), .05) * (d + 4.) / max(to, .05) / 85.)) * smoothstep(.1, .45, to);
  mirror = mix(mirror, mix(vec3(.058, .046, .098), vec3(.085, .095, .085), uDay), wall * .85 * (1. - smoothstep(15., 95., d)));

  // what comes back up out of the water
  float cloud = mix(1., smoothstep(.30, .58, texture2D(uNoise, p * 2. / PERIOD + vec2(fract(uTime * .0021), fract(uTime * -.0009))).r), .35);
  float sun = W.b * cloud;
  float path = deep * (1. + 1. / max(sqrt(1. - (1. - V.y * V.y) * .565), .3));
  vec3 left = exp(-vec3(.40, .062, .050) * path * .62);
  vec2 bed = p - V.xz / max(-V.y, .25) * min(deep, 12.) * .5 + sl * 3.;
  float reef = smoothstep(.40, .62, texture2D(uNoise, bed * 34. / PERIOD).r * .6 + texture2D(uNoise, bed * 95. / PERIOD).g * .45);
  vec3 floor_ = mix(vec3(.50, .46, .34), vec3(.055, .060, .045), reef);
  vec3 lit = mix(vec3(.17, .125, .21) * W.a, vec3(2.3, 2.15, 1.85) * sun + vec3(.35, .50, .75) * W.a, uDay);
  vec3 blue = mix(vec3(.0045, .0290, .0620), vec3(.010, .100, .115), exp(-deep * .10));
  vec3 body = (floor_ * left * .62 + blue * (1. - left.b * .8)) * lit;

  // light comes through where a crest is thin
  float thin = clamp(vS.y * .30 + s1.r * .55, 0., 1.6) * (.4 + .6 * clamp(length(sl) * 3., 0., 1.));
  vec3 L = mix(LOW, SUN, uDay);
  float through = pow(max(dot(normalize(V.xz), normalize(L.xz)) * .5 + .5, 0.), 2.);
  body += thin * mix(vec3(.012, .017, .026) * (.4 + through), vec3(.012, .115, .110) * (.5 + through) * sun, uDay);
  vec3 c = mix(body, mirror, fres);
  // the sun itself on the water, by day
  float spark = pow(max(dot(normalize(Rf), SUN), 0.), 220.) * 5. + pow(max(dot(Rf, SUN), 0.), 24.) * .10;
  c += vec3(1., .92, .78) * spark * sun * uDay * fres * 6.;

  // foam: the last three swells to strike the nearest rock, each with its own size, lace and age
  float foam = 0., milk = 0.;
  if (d < 90.) {
    float b = beat(p), rockB = b - d * .0125 - .5;
    float n = floor(rockB), age = (rockB - n) * BEAT;
    float rag = (texture2D(uNoise, p * 60. / PERIOD).g - .5);
    for (int j = 0; j < ${small ? 2 : 3}; j++) {
      float t = age + float(j) * BEAT, id = n - float(j);
      float s = size(id, p) * (.55 + .65 * open);
      float reach = s * s * (9. + 46. * (1. - exp(-t / 2.6)));
      float body_ = 1. - smoothstep(reach * .45, reach, d + rag * (8. + reach * .5));
      float left_ = body_ * exp(-t / 6.5) * min(1., t * 2.5) * min(1.3, s + .5);
      vec2 slide = out_ * (9. * (1. - exp(-t / 3.)) - 2.5 * sin(TURN * t / BEAT) * exp(-t / 9.));
      float web = lace(p - slide + vec2(id * 37., id * 91.));
      // thin lace first, solid white only where the water is still boiling
      float cover = clamp(left_, 0., 1.);
      foam += (.55 * smoothstep(1. - cover, 1.28 - cover * .7, web) + .55 * smoothstep(1.12 - cover, 1.75 - cover * .95, web)) * smoothstep(.0, .14, left_);
      milk += left_;
    }
    // a line of white water where the swell trips over the shallows
    float f = fract(b) - .5, crest = smoothstep(-.02, .015, f) * exp(-max(f, 0.) * 9.);
    float trip = (1. - smoothstep(1.5, 5.5, deep)) * open * smoothstep(.75, 1.15, size(floor(b), p));
    foam += trip * crest * smoothstep(.62 - crest * .35, .85, lace(p + out_ * f * 20. + floor(b) * 53.) + rag * .3);
    foam += (1. - smoothstep(.0, 2.6, d + rag * 3.)) * .7;
  }
  // a few small crests turn over out at sea
  float cap = smoothstep(.62, 1.05, s1.g + vS.y * .10) * open;
  foam += cap * smoothstep(.45, .75, lace(p + 11.)) * .55 * (1. - smoothstep(500., 1800., dist));
  foam = clamp(foam, 0., 1.);
  vec3 churned = mix(vec3(.10, .075, .115), vec3(.10, .36, .37) * (.35 + .65 * sun), uDay);
  c = mix(c, churned, clamp(milk, 0., 1.) * .42);
  vec3 white = mix(vec3(.31, .235, .37) * (.35 + .65 * W.a) + vec3(.26, .095, .03) * (1. - wall * .5), vec3(.40, .50, .62) * W.a + vec3(.52, .47, .40) * sun, uDay);
  white *= .70 + .42 * smoothstep(.2, 1., foam);
  white *= .82 + .3 * clamp(dot(N, L) * 1.2, 0., 1.);
  c = mix(c, white, foam * .93);
  gl_FragColor = vec4(finish(air(c, vP, V, dist)), 1.);
}
`;
