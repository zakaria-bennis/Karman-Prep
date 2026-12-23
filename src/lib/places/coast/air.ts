/*
 * What the coast's land, sea and sky share, in the graphics card's own language: the two lights, the sky
 * they make, the air between here and there, and the last step from light to picture.
 *
 * uDay goes from 0 (the sun just gone under the horizon, dark mode) to 1 (a bright morning, light mode).
 */

const GLOW = (22 * Math.PI) / 180;
/** Where the sun went down (out to sea, a little to the left) and where it stands in the morning. */
const v3 = (x: number, y: number, z: number) => {
  const m = Math.hypot(x, y, z);
  return `vec3(${(x / m).toFixed(5)}, ${(y / m).toFixed(5)}, ${(z / m).toFixed(5)})`;
};

/** What every shader here can read. */
export const HEAD = /* glsl */ `
precision highp float;
uniform float uTime, uDay;
uniform vec3 uCam;
uniform sampler2D uNoise;
const float PERIOD = 3072.;
const vec3 LOW = ${v3(Math.cos(GLOW), 0.045, -Math.sin(GLOW))};
const vec3 SUN = ${v3(-0.3, 0.62, -0.72)};
`;

export const AIR =
  HEAD +
  /* glsl */ `
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }

vec3 skyNight(vec3 d) {
  float side = dot(normalize(d.xz + 1e-5), normalize(LOW.xz));
  float y = max(d.y, 0.);
  float toward = smoothstep(-.7, 1., side);
  vec3 band = mix(vec3(.150, .070, .150), vec3(.74, .225, .075), toward * toward);
  vec3 rose = mix(vec3(.085, .050, .140), vec3(.300, .098, .140), toward);
  vec3 high = mix(vec3(.030, .029, .098), vec3(.070, .048, .150), toward);
  vec3 c = mix(band, rose, smoothstep(.0, .11, y));
  c = mix(c, high, smoothstep(.06, .32, y));
  c = mix(c, vec3(.018, .020, .066), smoothstep(.30, .90, y));
  // the brightest part sits right on the horizon and spreads along it, as it does once the sun is gone
  float g = max(dot(normalize(vec3(d.x, y * 2.1 + .03, d.z)), LOW), 0.);
  float lie = max(0., 1. - y * 5.);
  c += vec3(1.25, .43, .10) * (pow(g, 26.) * .20 + pow(g, 240.) * .75 * lie);
  return c;
}
vec3 skyDay(vec3 d) {
  float y = max(d.y, 0.);
  vec3 c = mix(vec3(.52, .72, .92), vec3(.19, .43, .84), smoothstep(-.02, .24, y));
  c = mix(c, vec3(.075, .22, .60), smoothstep(.16, .85, y));
  float g = max(dot(d, SUN), 0.);
  return c + vec3(1., .85, .65) * pow(g, 6.) * .22;
}
vec3 sky(vec3 d) { return mix(skyNight(d), skyDay(d), uDay); }

vec3 finish(vec3 c) {
  c *= mix(.86, .92, uDay);
  c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  c = mix(c, c * c * (3. - 2. * c), .22);
  return clamp(mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.06), 0., 1.) + (grain(gl_FragCoord.xy) - .5) / 255.;
}

/** The air: far things take the colour of the sky behind them, soonest low down over the water. */
vec3 air(vec3 c, vec3 p, vec3 V, float dist) {
  float low = exp(-max(p.y, 0.) / 60.);
  float thick = dist * mix(.00030, .00010, uDay) * (.55 + .75 * low);
  float a = 1. - exp(-thick - pow(dist / mix(5200., 8200., uDay), 2.));
  vec3 behind = sky(normalize(vec3(V.x, max(V.y, .012), V.z)));
  vec3 near = mix(vec3(.150, .095, .185), vec3(.38, .56, .80), uDay);
  return mix(c, mix(near, behind, smoothstep(300., 3200., dist)), a);
}
`;

export const SKY_VERT = /* glsl */ `
varying vec3 vD;
void main() {
  vD = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}
`;

export const SKY_FRAG =
  AIR +
  /* glsl */ `
varying vec3 vD;
float cloudAt(vec2 q) {
  vec2 w = vec2(fract(uTime * .00022), fract(uTime * .00009));
  float a = texture2D(uNoise, q * vec2(.040, .062) + w).r;
  float b = texture2D(uNoise, q * vec2(.105, .19) + w * 2. + a * .22).g;
  float e = texture2D(uNoise, q * vec2(.33, .66) + w * 5. + b * .12).r;
  return a * .62 + b * .30 + e * .17;
}
void main() {
  vec3 d = normalize(vD), c = sky(d);
  float y = max(d.y, 0.);
  // high thin cloud, drawn out by the wind, on a sheet far overhead; its edges toward the sun are lit
  vec2 q = d.xz / (y + .10);
  vec2 L = mix(LOW, SUN, uDay).xz * .16;
  float m = cloudAt(q), lit = clamp(.5 + (m - cloudAt(q + L)) * 3.2, 0., 1.);
  float cloud = smoothstep(mix(.50, .54, uDay), .82, m) * smoothstep(.012, .075, y);
  float toward = pow(max(dot(d, LOW) * .5 + .5, 0.), 9.);
  vec3 dusk = mix(vec3(.065, .046, .115), mix(vec3(.21, .085, .165), vec3(.95, .25, .10), toward), lit * (1. - .6 * smoothstep(.1, .55, y)));
  vec3 noon = mix(vec3(.62, .72, .86), vec3(1.25, 1.22, 1.17), lit);
  c = mix(c, mix(dusk, noon, uDay), cloud * mix(.85, .80, uDay));
  gl_FragColor = vec4(finish(c), 1.);
}
`;
