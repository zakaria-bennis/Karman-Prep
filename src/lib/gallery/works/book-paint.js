/* The book's sun: its fire, its crown and the air around it. */
import { VERT } from "./form";
import { PRE } from "./paint";
import { HEAD } from "./soft";

/** How many pieces it breaks into. */
export const SHARDS = 40;
/* every piece of the sun has its own place and its own turn */
export const SUN_VERT = VERT.replace(
  "void main() {",
  `uniform vec4 uPut[${SHARDS}], uSpin[${SHARDS}];
vec3 spun(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {`
).replace(
  "vec4 at = vec4(position, 1.0);\n  vec3 n = normal;",
  `int k_ = int(tone.z + 0.5);
  vec4 at = vec4(spun(uSpin[k_], position) * uPut[k_].w + uPut[k_].xyz, 1.0);
  vec3 n = spun(uSpin[k_], normal);`
);

/* A sun: by night one sees the fire of it, by day only its light. */
export const SUN = /* glsl */ `${PRE}
uniform float uLit, uWhole;
void main() {
  vec3 v = normalize(uEyeAt - vAt), n = normalize(vN);
  if (dot(n, v) < -0.25) n = -n;
  vec3 p = vRest;
  float t = uTime * 0.16, face = vTone.y, skin = smoothstep(0.75, 1.0, face), wall = 1.0 - smoothstep(0.0, 0.3, face);
  vec3 w = p + 0.16 * (vec3(rough3(p * 4.0 + t), rough3(p * 4.0 + 9.0 - t), rough3(p * 4.0 + 17.0)) - 0.5);
  float big = rough3(w * 3.2 + vec3(0.0, t, 0.0)), cell = 1.0 - abs(rough3(w * 11.0 - vec3(t * 0.7, 0.0, t)) * 2.0 - 1.0), fine = rough3(w * 30.0 + t) * 0.6 + rough3(w * 62.0 - t * 1.5) * 0.4;
  float heat = 0.20 + 0.30 * smoothstep(0.2, 0.8, big) + 0.26 * cell * cell + 0.34 * fine * (0.6 + 0.8 * big);
  vec3 m = normalize(n + 0.10 * skin * (vec3(rough3(w * 15.0), rough3(w * 15.0 + 5.0), rough3(w * 15.0 + 11.0)) - 0.5));
  float nv = max(dot(m, v), 0.0);
  /* night */
  /* painted as the eye sees fire: white gold where it is hottest, orange at the rim, no grey anywhere */
  float hot = clamp(heat * 0.95 + 0.42 * pow(nv, 1.3) - 0.16, 0.0, 1.0);
  vec3 night = mix(vec3(0.86, 0.23, 0.02), vec3(1.0, 0.50, 0.06), smoothstep(0.10, 0.42, hot));
  night = mix(night, vec3(1.0, 0.76, 0.24), smoothstep(0.38, 0.66, hot));
  night = mix(night, vec3(1.0, 0.95, 0.70), smoothstep(0.62, 1.0, hot));
  night = mix(night, mix(vec3(1.0, 0.55, 0.08), vec3(1.0, 0.88, 0.45), fine), wall * 0.9 + (1.0 - wall) * (1.0 - skin) * 0.5);
  /* day: too bright to see what it is made of; white at the middle, warm toward the rim, where it melts into its own light */
  float full = smoothstep(0.50, 0.80, uLit), core = smoothstep(0.02, 0.60, nv);
  vec3 noon = mix(vec3(1.0, 0.955, 0.80), vec3(1.0, 0.99, 0.95), core);
  /* its pieces glow from inside: white where they broke, gold on their skin */
  float deep_ = clamp(0.55 * hot + 0.85 * pow(nv, 1.1) - 0.04 + 0.10 * (fine - 0.5), 0.0, 1.0);
  vec3 bit = mix(vec3(1.0, 0.85, 0.50), vec3(1.0, 0.92, 0.66), smoothstep(0.02, 0.40, deep_));
  bit = mix(bit, vec3(1.0, 0.975, 0.86), smoothstep(0.26, 0.70, deep_));
  bit = mix(bit, vec3(1.0, 0.985, 0.90), max(wall, (1.0 - wall) * (1.0 - skin)) * 0.92);
  noon = mix(bit, noon, uWhole);
  noon = mix(noon * vec3(1.0, 0.86, 0.62), noon, full);
  if (uDay < 0.001) noon = night;
  float lit_ = clamp(uLit, 0.0, 1.0), flash = max(uLit - 1.0, 0.0);
  night = night * mix(vec3(0.42, 0.20, 0.10), vec3(1.0), lit_ * lit_) + flash * vec3(0.5, 0.45, 0.35);
  if (uRaw > 0.5) gl_FragColor = vec4(mix(night * night * 1.6, noon * noon * 1.4, uDay), 1.0);
  else gl_FragColor = vec4(clamp(mix(night, noon * mix(0.80, 1.0, lit_) + flash * vec3(0.3, 0.2, 0.08), uDay), 0.0, 1.0) + (grainy(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

/* What licks round its edge, and the light it throws into the air: long soft rays that turn slowly. */
export const CORONA = /* glsl */ `${HEAD}
uniform vec3 uIs; /* how much there is, how whole it is, how hard it flashes */
void main() {
  vec2 q = (vTone.xy - 0.5) * 7.0;
  float d = length(q), out_ = max(d - 0.97, 0.0), in_ = mix(1.0, 0.16 + 0.84 * smoothstep(0.72, 1.02, d), uIs.y);
  vec2 a = q / max(d, 1e-4);
  float lick = rough3(vec3(a * 3.4, d * 1.3 - uTime * 0.42)) * 0.65 + rough3(vec3(a * 9.0, d * 3.0 - uTime * 0.8)) * 0.35;
  float flame = (pow(lick, 2.6) * 5.0 * exp(-out_ * (4.6 - 1.6 * uIs.z)) + exp(-out_ * 9.0) * 0.55) * smoothstep(0.35, 1.0, uIs.y);
  float ray = pow(rough3(vec3(a * 4.6, uTime * 0.05)) * 0.6 + rough3(vec3(a * 11.0, 7.0 - uTime * 0.07)) * 0.4, 3.0) * 3.0;
  float far_ = smoothstep(3.5, 1.2, d);
  float glow = (mix(exp(-d * d * 1.1), exp(-out_ * 1.5), smoothstep(0.5, 1.0, uIs.y)) * mix(0.62, 0.34, uIs.y) + ray * exp(-out_ * 0.95) * smoothstep(0.1, 1.3, d) * (0.30 + 0.9 * uIs.z)) * far_;
  float much = (flame * 0.62 + glow * 1.15) * uIs.x * in_;
  /* light over light: it never goes grey, only whiter */
  float s_ = 1.0 - exp(-much * 1.35);
  vec3 night = mix(vec3(0.80, 0.17, 0.015), vec3(1.0, 0.46, 0.05), smoothstep(0.05, 0.45, s_));
  night = mix(night, vec3(1.0, 0.86, 0.46), smoothstep(0.45, 0.95, s_)) * s_;
  /* by day the rim has no line: the light goes on where the disc ends, and thins out far into the sky */
  float ball = smoothstep(0.5, 1.0, uIs.y), rim_ = 0.99 * exp(-pow(out_ * (3.4 - 1.2 * uIs.z), 1.25)) * ball;
  float wide = far_ * mix(1.15 * exp(-dot(q + vec2(0.0, 0.42), q + vec2(0.0, 0.42)) * 0.62), exp(-out_ * 1.05) * (0.60 + 0.45 * ray) * (0.62 + 0.3 * uIs.z), ball);
  float ad = (1.0 - (1.0 - rim_) * (1.0 - min(wide, 0.95))) * min(uIs.x * mix(1.35, 1.0, ball), 1.0);
  vec3 noon = mix(vec3(1.0, 0.80, 0.50), mix(vec3(1.0, 0.89, 0.64), vec3(1.0, 0.955, 0.80), smoothstep(0.60, 0.97, ad)), smoothstep(0.10, 0.60, ad)) * ad;
  float an = s_ * 0.55;
  vec3 c = mix(night, noon, uDay);
  gl_FragColor = vec4(uRaw > 0.5 ? c * c * 1.5 : c, mix(an, ad, uDay));
}`;

/* The frame behind them opens on the sky of that page: as dark or as bright as their two suns make it. */
export const AIR = /* glsl */ `${HEAD}
uniform vec3 uSunA, uSunB, uGlows; /* where each stands; how bright each is, and the flash */
uniform sampler2D uFar;
float veil(vec2 p, float t) {
  vec3 w = vec3(p.x * 0.8 - t * 0.012, p.y * 2.3, t * 0.008);
  w.xy += 0.9 * (vec2(rough3(w * 1.3), rough3(w * 1.3 + 9.0)) - 0.5);
  return rough3(w * 1.7) * 0.6 + rough3(w * 4.3 + 3.0) * 0.28 + rough3(w * 11.0) * 0.12;
}
float shine(vec2 p, vec3 s, float k) { float d = length(p - s.xy); return k * (exp(-d * 2.3) * 0.75 + 0.25 * exp(-d * 0.8)); }
void main() {
  vec2 p = vBay.xy;
  float a = shine(p, uSunA, uGlows.x), b = shine(p, uSunB, uGlows.y * (1.0 + 0.6 * uGlows.z)), lit_ = a + b;
  float low = smoothstep(2.6, 1.15, p.y), cloud = smoothstep(0.40, 0.72, veil(p, uTime)), hair = smoothstep(0.35, 0.85, veil(p * 2.1 + 5.0, uTime * 1.4));
  /* the clouds are lit from where the sun stands: brighter on the side that looks at it */
  vec2 to = normalize(mix(uSunA.xy, uSunB.xy, b / max(lit_, 1e-3)) - p);
  float side = clamp((veil(p, uTime) - veil(p + to * 0.05, uTime)) * 9.0 + 0.5, 0.0, 1.0);
  vec3 night = mix(vec3(0.006, 0.009, 0.022), vec3(0.016, 0.019, 0.036), low) * (0.8 + 0.6 * cloud);
  night += lit_ * mix(vec3(0.20, 0.050, 0.010), vec3(0.50, 0.19, 0.030), clamp(lit_ * 1.4, 0.0, 1.0)) * (0.50 + 0.35 * low);
  night += lit_ * cloud * (0.15 + 1.3 * side * side) * vec3(0.95, 0.36, 0.07) * 0.75 + lit_ * hair * vec3(0.5, 0.18, 0.03) * 0.22;
  vec3 dull = mix(vec3(0.155, 0.180, 0.205), vec3(0.30, 0.31, 0.315), low) * (0.72 + 0.50 * cloud * (0.4 + side)) - 0.03 * hair;
  vec3 fair = mix(vec3(0.085, 0.27, 0.60), vec3(0.95, 0.72, 0.42), clamp(low * 0.8 + exp(-length(p - uSunB.xy) * 2.0) * 0.35, 0.0, 1.0));
  fair += cloud * (0.30 + 0.75 * side) * vec3(0.62, 0.53, 0.42) * 0.75 + hair * 0.06;
  /* the clouds beside a sun stand in its light, and more so on the side that looks at it */
  float close_ = uGlows.x * exp(-dot(p - uSunA.xy, p - uSunA.xy) * 5.0) + uGlows.y * exp(-dot(p - uSunB.xy, p - uSunB.xy) * 3.6);
  vec3 noon = mix(dull, fair, clamp(lit_ * 1.9, 0.0, 1.0)) + lit_ * vec3(0.34, 0.21, 0.07);
  noon += close_ * vec3(1.0, 0.72, 0.36) * (0.45 + cloud * (0.35 + 1.5 * side));
  float front = mix(uSpan.x - 0.12, uSpan.y + 0.55, uWake), up_ = vBay.y + (rough3(vBay * 5.0) - 0.5) * 0.30;
  vec2 edge = vec2(1.0 - abs(vTone.x * 2.0 - 1.0), 1.0 - abs(vTone.y * 2.0 - 1.0));
  float shade = mix(0.55, 1.0, smoothstep(0.0, 0.05, min(edge.x, edge.y)));
  vec3 c = mix(night, noon, uDay) * shade;
  float under = front - up_;
  c += step(0.0005, uWake) * step(uWake, 0.9995) * exp(-max(under, 0.0) * 22.0) * vec3(1.0, 0.62, 0.24) * 0.8;
  float seen = smoothstep(front + 0.03, front - 0.03, up_);
  vec3 shown = uRaw > 0.5 ? c : film(c);
  shown = max(mix(vec3(dot(shown, vec3(0.25, 0.60, 0.15))), shown, mix(1.45, 1.30, uDay)), 0.0);
  gl_FragColor = vec4((clamp(shown, 0.0, 1.0) + (grainy(gl_FragCoord.xy) - 0.5) / 255.0) * seen, seen);
}`;
