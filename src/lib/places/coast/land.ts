/*
 * How the coast's cliffs, standing rocks and grass are painted. The shape of the rock, where each sun and
 * the sky reach it, and where grass can hold on come from the baked pictures (scripts/dev/coast-bake.py);
 * the close grain, the wet foot of the rock and the air in front of it are drawn here.
 */
import { AIR } from "./air";
import { BEAT, WAVES } from "./sea";

export const LAND_VERT = /* glsl */ `
varying vec3 vP;
varying vec2 vUv;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.);
  vP = w.xyz;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/** How the stone's surface tilts: its height a little further on, less its height here. */
const SLOPE = /* glsl */ `
  vec2 slope = vec2(stone(vP + vec3(.45, 0., .45), side, k), stone(vP + vec3(0., .45, 0.), side, k)) - s0;
  slope += 1.1 * near * (vec2(stone(vP + vec3(4.2, 0., 4.2), side, k * 3.1), stone(vP + vec3(4., .2, 4.), side, k * 3.1)) - s1);
`;

export const landFrag = (small: boolean) =>
  AIR +
  WAVES +
  /* glsl */ `
varying vec3 vP;
varying vec2 vUv;
uniform sampler2D uRock, uLight;
vec3 around(vec3 p, vec3 w, float cells) {
  float s = cells / PERIOD;
  return texture2D(uNoise, p.zy * s).rgb * w.x + texture2D(uNoise, p.xz * s).rgb * w.y + texture2D(uNoise, p.xy * s).rgb * w.z;
}
float stone(vec3 p, float side, vec2 k) {
  return mix(texture2D(uNoise, p.xy * k).b, texture2D(uNoise, p.zy * k + .37).b, side);
}
void main() {
  vec3 R = texture2D(uRock, vUv).rgb;
  vec4 L = texture2D(uLight, vUv);
  L.b = .19 + .81 * L.b; // light bounces into the deepest hollows too
  vec2 q = R.xy * 2. - 1.;
  vec2 h = vec2(q.x + q.y, q.x - q.y) * .5;
  vec3 N = normalize(vec3(h.x, max(1. - abs(h.x) - abs(h.y), .02), h.y));
  vec3 V = vP - uCam;
  float dist = length(V);
  V /= dist;
  float near = exp(-dist / 420.);
  vec3 w = pow(abs(N), vec3(4.));
  w /= w.x + w.y + w.z;
  vec3 a = around(vP, w, 62.), b = around(vP * vec3(1., 1.8, 1.), w, 260.);
  // the stone's own cracks and blocks, up close and again from afar, laid on the two upright sides
  float side = w.x / (w.x + w.z + .001);
  vec2 k = vec2(110., 150.) / PERIOD;
  float s0 = stone(vP, side, k), s1 = stone(vP + vec3(4., 0., 4.), side, k * 3.1);
  ${small ? "vec2 slope = vec2(0.);" : SLOPE}
  vec3 f = vec3(s1);
  vec3 Nr = normalize(N - vec3(slope.x * (1. - side), slope.y, slope.x * side) * 3.4 * (.35 + .65 * near));

  // rock: dark stone in beds, paler where it is dry and old
  float tone = clamp(R.b * 1.15 - .12 + (s0 - .5) * .55 + (s1 - .5) * .75 * sqrt(near), 0., 1.);
  vec3 rock = mix(vec3(.020, .019, .020), vec3(.168, .148, .127), smoothstep(.12, .98, tone));
  rock = mix(rock, rock * vec3(1.18, .93, .70), smoothstep(.50, .74, a.r) * .8);
  float streak = texture2D(uNoise, vec2((vP.x + vP.z) * 190. / PERIOD, vP.y * 12. / PERIOD)).g;
  rock *= .80 + .40 * streak;
  rock = mix(rock, vec3(.13, .125, .065), smoothstep(.60, .80, a.g + (s1 - .5) * .4) * .4 * smoothstep(12., 40., vP.y));
  float wet = 1. - smoothstep(2.5, 10., vP.y + (b.r - .5) * 7.);
  rock *= mix(1., .34, wet);

  // grass, thin and dry at the edges, deep where it is sheltered
  float g = smoothstep(.36, .64, L.a + (b.g - .5) * .55 + (b.r - .5) * .3);
  float wideG = texture2D(uNoise, vP.zx * 23. / PERIOD + .3).r;
  vec3 grass = mix(vec3(.038, .058, .016), vec3(.108, .118, .036), smoothstep(.32, .72, a.g * .55 + wideG * .35 + b.r * .2));
  grass = mix(grass, vec3(.165, .140, .066), smoothstep(.50, .72, a.r * .35 + wideG * .5 + b.g * .2 + (f.g - .5) * .3) * .6);
  grass *= .70 + .30 * b.g + .3 * texture2D(uNoise, vP.xz * 700. / PERIOD).g;
  vec3 body = mix(rock, grass, g);
  vec3 Ng = normalize(mix(Nr, normalize(N + (b - .5) * .45), g));

  float cloud = mix(1., smoothstep(.30, .58, texture2D(uNoise, vP.xz * 2. / PERIOD + vec2(fract(uTime * .0021), fract(uTime * -.0009))).r), .55);
  float sun = max(dot(Ng, SUN), 0.) * smoothstep(.1, .9, L.r) * cloud;
  float rim = max(dot(Ng, LOW) * .85 + .15, 0.) * L.g;
  vec3 day = vec3(3.9, 3.35, 2.65) * sun + vec3(.34, .50, .80) * L.b * (.62 + .38 * Ng.y) * 1.25;
  day += vec3(.12, .16, .15) * max(-Ng.z, 0.) * L.b * 1.2; // off the water
  vec3 night = vec3(2.7, .80, .22) * rim + vec3(.245, .200, .470) * L.b * (.66 + .34 * Ng.y);
  night += vec3(.17, .10, .20) * L.b * max(-Ng.z, 0.);
  vec3 c = body * mix(night, day, uDay);
  // light through the blades against the sun
  c += g * grass * mix(vec3(1.5, .55, .16) * L.g, vec3(.5, .5, .12) * sun, uDay) * pow(max(dot(V, mix(LOW, SUN, uDay)), 0.), 3.);
  // wet rock shines
  float shine = pow(max(dot(reflect(V, normalize(N * 2. + Nr)), mix(LOW, SUN, uDay)), 0.), 7.) * wet;
  c += shine * mix(vec3(1.2, .45, .16) * L.g, vec3(.5, .47, .42) * sun, uDay) * .4;

  // each swell climbs the rock it strikes, then runs back down in threads
  if (vP.y < 16.) {
    float b = beat(vP.xz) - .5, t = fract(b) * ${BEAT.toFixed(3)};
    float s = size(floor(b), vP.xz) * (.35 + .65 * texture2D(uWater, onMap(vP.xz)).g);
    float top = s * s * 9. * min(1., t * 2.2) * exp(-t / 2.4);
    float rag = texture2D(uNoise, vec2((vP.x + vP.z) * 150., vP.y * 40.) / PERIOD).g;
    float wash = smoothstep(top, top * .35 - .4, vP.y - 1. + (rag - .5) * 5.) * smoothstep(.25 + t * .07, .60 + t * .05, rag + s0 * .35);
    vec3 white = mix(vec3(.26, .19, .32) + vec3(.40, .13, .04) * L.g, vec3(.42, .50, .60) * (.4 + .6 * L.b) + vec3(.5, .46, .4) * sun, uDay);
    c = mix(c, white, wash * .85);
  }

  // spray hangs at the foot of the cliffs
  float veil = exp(-max(vP.y, 0.) / 13.) * smoothstep(.25, .8, texture2D(uNoise, vec2(vP.x * 9. / PERIOD + fract(uTime * .0011), vP.y * .004 - fract(uTime * .003))).r + .15);
  veil *= smoothstep(120., 900., dist);
  c = mix(c, mix(vec3(.20, .125, .20) + vec3(.22, .08, .03) * L.g, vec3(.72, .82, .92), uDay), veil * mix(.42, .26, uDay));
  gl_FragColor = vec4(finish(air(c, vP, V, dist)), 1.);
}
`;
