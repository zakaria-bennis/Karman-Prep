/* Thatched farmhouses in the snow country of Honshu (scripts/dev/snow-village-scene.py, which prints where the smoke leaves
 * the roofs). In the evening it snows on lit windows; the morning after, the shadows of clouds cross new snow in low sun.
 * Wind: light, half a metre a second at the ground and ten up where the clouds are, to the right: flakes slant a little,
 * smoke leans, mist and shadows go the same way. */
import { loadPlate } from "@/lib/places/plate";
import { CLOUD_SHADOW, SNOWFALL } from "@/lib/places/winter";

/** Roofs with a fire under them: metres to the right, ahead and above the eye; then how much smoke, 0 to 1. */
const CHIMNEYS = [
  [-12.6, 191.2, -39.5, 0.9],
  [-3.0, 260.1, -41.6, 0.6],
  [29.3, 266.7, -39.2, 0.7],
  [51.3, 278.9, -38.3, 0.8],
  [90.1, 385.2, -25.7, 0.75],
];
/** Tall firs that let some snow go now and then: right, ahead, height of the top above the eye, and when (0 to 1). */
const FIRS = [
  [2.5, 212, -26, 0.1],
  [31, 202, -33, 0.45],
  [-37, 252, -31, 0.75],
];

const calls = (all: number[][], write: (c: string, own: string, last: string) => string) =>
  all
    .map((c, k) =>
      write(
        `vec3(${c
          .slice(0, 3)
          .map((v) => v.toFixed(1))
          .join(", ")})`,
        (k * 0.37 + 0.1).toFixed(2),
        c[3].toFixed(2)
      )
    )
    .join("\n");

const shader = /* glsl */ `
${SNOWFALL}
${CLOUD_SHADOW}
vec2 stir(vec2 at, float far) { return at; }
// smoke goes up slowly in the cold, widens, wavers, leans with the wind and thins out over the roofs
float smoke(vec3 dir, float far, vec3 from, float own) {
  if (far < from.y - 6.) return 0.;
  vec3 p = dir / dir.y * from.y - from;
  if (p.z < 0. || p.z > 30. || abs(p.x) > 24.) return 0.;
  float wind = p.z * (.22 + .010 * p.z) * (.75 + .5 * noise(vec2(uTime * .0040, own)));
  float bend = (noise(vec2(p.z * .024 - uTime * .0190, own)) - .5) * (.35 * p.z);
  float wide = .30 + .150 * p.z;
  float x = (p.x * DOWNWIND - wind - bend) / wide;
  float curl = noise(vec2(x * .10 + own, p.z * .050 - uTime * .0420)) * .6 + noise(vec2(x * .24 - own, p.z * .13 - uTime * .1050)) * .4;
  return exp(-x * x * 1.3) * mix(1., smoothstep(.20, .58, curl), smoothstep(.8, 4., p.z)) * exp(-p.z / 15.) * smoothstep(0., .6, p.z) * smoothstep(30., 18., p.z);
}
// a bough lets its snow go: a thin curtain sinks from it, drifts off and is gone within ten seconds
float powder(vec3 dir, float far, vec3 top, float own) {
  if (far < top.y - 4.) return 0.;
  float t = fract(uTime / 47. + own) * 47.;
  if (t > 12.) return 0.;
  vec3 p = dir / dir.y * top.y - top;
  float down = -p.z, front = 1.6 * t;
  float x = (p.x * DOWNWIND - 1.2 - .5 * t) / (.9 + .16 * t);
  float torn = noise(vec2(p.x * .07 + own, down * .030 - uTime * .030)) * .6 + noise(vec2(p.x * .21, down * .09 - uTime * .12)) * .4;
  return exp(-x * x) * smoothstep(-.5, 1.5, down) * smoothstep(front + .5, front - 2.5, down) * smoothstep(13., 8., down) * smoothstep(.30, .68, torn) * smoothstep(12., 4., t);
}
// the snow too far off to see flake by flake: a veil, here thicker and there thinner, that sinks and drifts as they do
float veil(vec3 dir, float far) {
  float all = 0.;
  for (int k = 0; k < 2; k++) {
    float d = 95. + 85. * float(k);
    vec2 p = dir.xz / dir.y * d + vec2(-uTime * .5 * DOWNWIND, uTime * .8);
    float thick = noise(p / vec2(52., 74.) + float(k) * .37) * .62 + noise(p / vec2(21., 33.) + float(k) * .61) * .38;
    all += (1. - all) * step(d, far) * smoothstep(.34, .74, thick) * .085;
  }
  return all;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // the shadows of clouds take the gold off the snow and leave what the sky gives
  if (uLight > 0.) {
    float gold = smoothstep(.80, 1.45, light.r / max(light.b, 1e-3)) * smoothstep(.02, .10, light.r);
    light *= mix(vec3(1.), mix(vec3(.80, .85, .92), vec3(.40, .52, .78), gold), shaded(dir, far, vec2(4.2, 1.) * vec2(DOWNWIND, 1.)) * uLight);
  }
  // thin mist lies between the trees above the village and moves along the slope
  float roll = noise(vec2(at.x * 1.5 * DOWNWIND - uTime * .0022, at.y * 2.2 + uTime * .0004)) * .6 + noise(vec2(at.x * 4.3 * DOWNWIND - uTime * .0042, at.y * 5. + .3)) * .4;
  float mist = smoothstep(300., 900., far) * (1. - step(50000., far)) * smoothstep(.36, .74, roll);
  light = mix(light, mix(vec3(.050, .068, .100), vec3(.66, .68, .78), uLight), mist * mix(.42, .34, uLight));
  // someone passes before a lamp, a fire sinks and is fed: every window has its own slow life
  float warm = smoothstep(2.4, 4.5, light.r / max(light.b, 1e-3)) * step(far, 420.) * smoothstep(.10, .5, light.r) * (1. - uLight);
  light *= 1. + warm * (noise(vec2(floor(at.x * 60.) * .13 + uTime * .013, floor(at.y * 40.) * .17)) - .5) * .7;
  float all = 0., fine = 0.;
${calls(CHIMNEYS, (c, own, much) => `  all += (1. - all) * ${much} * smoke(dir, far, ${c}, ${own});`)}
  light = mix(light, mix(vec3(.205, .228, .285), vec3(.90, .84, .80), uLight), min(all, 1.) * .80);
${calls(FIRS, (c, _, when) => `  fine = max(fine, powder(dir, far, ${c}, ${when}));`)}
  light = mix(light, mix(vec3(.13, .16, .21), vec3(1.05, .94, .84), uLight), fine * .5);
  light = mix(light, vec3(.090, .112, .158), veil(dir, far) * (1. - uLight)); // the sky has cleared by morning
  if (uLight >= 1.) return light;
  float flakes = snowfall(dir, far, 1.);
  flakes += (1. - flakes) * snowfall(dir + dir.y * vec3(.37, 0., .21), far, 1.); // as many again, elsewhere
  return mix(light, SNOW_LIGHT, min(flakes * 1.25, 1.) * (1. - uLight));
}
`;

export const load = loadPlate("snow-village", { shader, drift: [1.2, 0.9, 0.35] });
