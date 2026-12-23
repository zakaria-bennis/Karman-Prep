/*
 * How the coast's cliffs, standing rocks and grass are painted. The shape of the rock, where each sun and
 * the sky reach it, and where grass can hold on come from the baked pictures (scripts/dev/coast-bake.py);
 * the close grain, the wet foot of the rock and the air in front of it are drawn here.
 */
import { AIR } from "./air";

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

export const landFrag = (small: boolean) =>
  AIR +
  /* glsl */ `
varying vec3 vP;
varying vec2 vUv;
uniform sampler2D uRock, uLight;
vec3 around(vec3 p, vec3 w, float cells) {
  float s = cells / PERIOD;
  return texture2D(uNoise, p.zy * s).rgb * w.x + texture2D(uNoise, p.xz * s).rgb * w.y + texture2D(uNoise, p.xy * s).rgb * w.z;
}
void main() {
  vec3 R = texture2D(uRock, vUv).rgb;
  vec4 L = texture2D(uLight, vUv);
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
  vec3 f = ${small ? "b" : "around(vP * vec3(1., 1.5, 1.), w, 1130.)"};
  vec3 Nr = normalize(N + ((b - .5) * .7 + (f - .5) * .8 * near) * vec3(1., .7, 1.));

  // rock: layered dark stone, paler and warmer where it is dry and old, streaked by water
  float tone = clamp(R.b + (b.g - .5) * .30 + (f.r - .5) * .34 * (.3 + near), 0., 1.);
  vec3 rock = mix(vec3(.030, .027, .026), vec3(.215, .178, .140), smoothstep(.18, .92, tone));
  rock = mix(rock, rock * vec3(1.12, .92, .74), smoothstep(.45, .75, a.r));
  float streak = texture2D(uNoise, vec2((vP.x + vP.z) * 190. / PERIOD, vP.y * 12. / PERIOD)).g;
  rock *= .78 + .44 * streak;
  rock = mix(rock, vec3(.17, .16, .085), smoothstep(.58, .80, a.g + (f.g - .5) * .5) * .5 * smoothstep(12., 40., vP.y));
  float wet = 1. - smoothstep(2.5, 10., vP.y + (b.r - .5) * 7.);
  rock *= mix(1., .34, wet);

  // grass, thin and dry at the edges, deep where it is sheltered
  float g = smoothstep(.36, .64, L.a + (b.g - .5) * .55 + (f.r - .5) * .4);
  vec3 grass = mix(vec3(.060, .098, .022), vec3(.155, .175, .045), smoothstep(.3, .75, a.g * .6 + b.r * .5));
  grass = mix(grass, vec3(.215, .190, .080), smoothstep(.52, .80, a.r * .5 + b.g * .5 + (f.g - .5) * .3) * .6);
  grass *= .70 + .60 * f.g;
  vec3 body = mix(rock, grass, g);
  vec3 Ng = normalize(mix(Nr, normalize(N + (b - .5) * .35 + (f - .5) * .3 * near), g));

  float cloud = mix(1., smoothstep(.30, .58, texture2D(uNoise, vP.xz * 2. / PERIOD + vec2(fract(uTime * .0021), fract(uTime * -.0009))).r), .55);
  float sun = max(dot(Ng, SUN), 0.) * smoothstep(.1, .9, L.r) * cloud;
  float rim = max(dot(Ng, LOW) * .85 + .15, 0.) * L.g;
  vec3 day = vec3(3.9, 3.35, 2.65) * sun + vec3(.34, .50, .80) * L.b * (.62 + .38 * Ng.y) * 1.25;
  day += vec3(.12, .16, .15) * max(-Ng.z, 0.) * L.b * 1.2; // off the water
  vec3 night = vec3(3.1, 1.02, .32) * rim + vec3(.30, .235, .47) * L.b * (.66 + .34 * Ng.y);
  night += vec3(.20, .11, .16) * L.b * max(-Ng.z, 0.);
  vec3 c = body * mix(night, day, uDay);
  // light through the blades against the sun
  c += g * grass * mix(vec3(1.5, .55, .16) * L.g, vec3(.5, .6, .15) * sun, uDay) * pow(max(dot(V, mix(LOW, SUN, uDay)), 0.), 3.);
  // wet rock shines
  float shine = pow(max(dot(reflect(V, Nr), mix(LOW, SUN, uDay)), 0.), 18.) * wet;
  c += shine * mix(vec3(1.2, .45, .16) * L.g, vec3(1.6, 1.5, 1.3) * sun, uDay) * .5;

  // spray hangs at the foot of the cliffs
  float veil = exp(-max(vP.y, 0.) / 13.) * smoothstep(.25, .8, texture2D(uNoise, vec2(vP.x * 9. / PERIOD + fract(uTime * .0011), vP.y * .004 - fract(uTime * .003))).r + .15);
  veil *= smoothstep(120., 900., dist);
  c = mix(c, mix(vec3(.40, .24, .29) + vec3(.35, .14, .04) * L.g, vec3(.72, .82, .92), uDay), veil * .42);
  gl_FragColor = vec4(finish(air(c, vP, V, dist)), 1.);
}
`;
