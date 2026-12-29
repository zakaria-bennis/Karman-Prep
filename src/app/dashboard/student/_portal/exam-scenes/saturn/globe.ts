// Saturn itself, for both halves: a ray for every point of the card, met with the flattened globe, the plane of the
// rings and the moons. Each throws its true shadow on the others.
import { RINGS } from "./rings";

export interface Eye {
  /** How far from Saturn's middle, in its radii. */
  far: number;
  /** Round Saturn, and above the plane of the rings, in radians. */
  round: number;
  above: number;
  /** How the card is tilted against the rings, in radians. */
  roll: number;
  /** Half the card's height, as a slope. */
  half: number;
  /** Where Saturn's middle stands on the card, from its middle, in half heights. */
  at: readonly [number, number];
}

type Three = readonly [number, number, number];
const cross = (a: Three, b: Three): Three => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** The uniforms of a view. Saturn's axis is z. */
export function seenFrom(e: Eye, shape: number) {
  const out: Three = [
    Math.cos(e.above) * Math.cos(e.round),
    Math.cos(e.above) * Math.sin(e.round),
    Math.sin(e.above),
  ];
  const ahead: Three = [-out[0], -out[1], -out[2]];
  const flat: Three = [-Math.sin(e.round), Math.cos(e.round), 0];
  const over = cross(flat, ahead);
  const [c, s] = [Math.cos(e.roll), Math.sin(e.roll)];
  const mix = (i: 0 | 1 | 2, a: number, b: number) => flat[i] * a + over[i] * b;
  return {
    eye: out.map((v) => v * e.far),
    ahead,
    right: [mix(0, c, s), mix(1, c, s), mix(2, c, s)],
    up: [mix(0, -s, c), mix(1, -s, c), mix(2, -s, c)],
    lens: [e.half * shape, e.half, e.at[0] * e.half, e.at[1] * e.half],
  };
}

/** Needs NOISE before it. `saturn(uv, ...)` gives the light, and how much of what lies behind shows through. */
export const SATURN = `
uniform sampler2D rings; uniform vec3 eye, ahead, right, up, sun; uniform vec4 lens; uniform float spin;
const float FLAT = 0.902;
vec3 rayAt(vec2 uv){ vec2 p = (uv * 2.0 - 1.0) * lens.xy - lens.zw; return normalize(ahead + right * p.x + up * p.y); }
vec4 ringAt(float r, float blur){
  vec4 c = textureLod(rings, vec2((r - ${RINGS.from.toFixed(5)}) / ${(RINGS.to - RINGS.from).toFixed(5)}, 0.5), blur);
  return r > ${RINGS.from.toFixed(5)} && r < ${RINGS.to.toFixed(5)} ? c : vec4(0.0);
}
float thick(float stops){ return -log(max(1.0 - stops, 0.004)); }
/* how much sun reaches a point past the rings */
float pastRings(vec3 p, float blur){
  float k = -p.z / sun.z; if (k < 0.0) return 1.0;
  float r = length(p.xy + sun.xy * k); return exp(-thick(ringAt(r, blur).a) / abs(sun.z) * 0.8);
}
/* how much sun reaches a point past the globe: its edge is soft, and lit a little by air */
float pastGlobe(vec3 p){
  vec3 q = p / vec3(1.0, 1.0, FLAT), d = sun / vec3(1.0, 1.0, FLAT); float k = -dot(q, d) / dot(d, d);
  if (k < 0.0) return 1.0; return smoothstep(0.985, 1.022, length(q + d * k));
}
/* the cloud tops: soft bands of butter, straw and tan, drawn out by the winds */
vec3 clouds(vec3 n, float fine){
  float lat = asin(clamp(n.z, -1.0, 1.0)), lon = atan(n.y, n.x);
  vec2 q = vec2(cos(lon + spin), sin(lon + spin)) * 3.0;
  float swirl = noise(q * 1.3 + vec2(lat * 9.0, 3.0)) - 0.5, small = noise(q * 5.0 + vec2(lat * 31.0, 9.0)) - 0.5;
  float y = lat * 57.3 + swirl * 0.9 + small * 0.35 * fine;
  float wide = noise(vec2(y * 0.115 + 3.3, 1.7)), mid = noise(vec2(y * 0.38, 7.1)), thin = noise(vec2(y * 1.25, 4.2)), hair = noise(vec2(y * 4.1, 2.9)), silk = noise(vec2(y * 9.7, 6.3));
  float b = wide * 0.50 + mid * 0.27 + mix(0.5, thin, fine) * 0.23 + mix(0.5, hair, fine) * 0.17 + (silk - 0.5) * 0.11 * fine;
  vec3 c = mix(vec3(0.60, 0.385, 0.185), vec3(0.88, 0.68, 0.40), smoothstep(0.34, 0.72, b));
  c = mix(c, vec3(1.0, 0.84, 0.58), smoothstep(9.5, 3.0, abs(y - 0.5)) * 0.62);
  c = mix(c, vec3(0.50, 0.43, 0.32), smoothstep(48.0, 78.0, abs(y)) * 0.7);
  return c * (1.0 + 0.09 * (swirl + small));
}
/* light on the globe at the point p, seen along d; open_ lets light into the rings' shadow */
vec3 globe(vec3 p, vec3 d, float blur, float open_){
  vec3 n = normalize(p / vec3(1.0, 1.0, FLAT * FLAT)); float s = dot(n, sun), v = max(-dot(n, d), 0.0);
  float lit = smoothstep(-0.05, 0.12, s) * pow(max(s, 0.0) + 0.012, 0.82) * pow(v + 0.02, 0.22);
  vec3 c = clouds(normalize(p), smoothstep(0.02, 0.004, blur));
  float shade = pastRings(p, clamp(log2(blur * 4096.0 * 1.4 / max(v, 0.15)) , 1.0, 9.0)); shade = mix(shade, 1.0, open_);
  // in the rings' shadow only the blue of the high air is left
  vec3 l = c * lit * mix(vec3(0.030, 0.034, 0.042), vec3(1.0), shade);
  // the lit rings shine back on the dark side
  l += c * vec3(0.020, 0.018, 0.015) * smoothstep(-1.0, 0.4, s) * (1.0 - 0.5 * abs(n.z));
  return l;
}
/* the ring at a point: what it sends us, and what passes through it */
vec4 ringLight(vec3 p, vec3 d, float blur){
  float r = length(p.xy); vec4 c = ringAt(r, blur); float deep = thick(c.a);
  float m = max(abs(d.z), 0.02), m0 = abs(sun.z);
  float back = (1.0 - exp(-deep * (1.0 / m + 1.0 / m0))) * m0 / (m + m0);
  float shade = pastGlobe(p);
  return vec4(c.rgb * back * mix(0.006, 1.0, shade), exp(-deep / m));
}
`;
