/* Thatched farmhouses in the snow country of Honshu, windows lit, while it snows (scripts/dev/snow-village-scene.py, which
 * prints where the smoke leaves the ridges). Wind: hardly any, a third of a metre a second to the right: flakes nearly fall
 * straight, smoke stands, mist creeps the same way. */
import { loadPlate } from "@/lib/places/plate";
import { SNOWFALL } from "@/lib/places/winter";

/** Ridges with a hearth under them: metres to the right, ahead and above the eye. */
const CHIMNEYS = [
  [-15.6, 58.1, -2.2],
  [-5.2, 89.9, -2.5],
  [25.3, 87.4, -0.9],
  [-43.1, 100.0, -4.4],
  [28.7, 138.3, 0.8],
  [-34.1, 139.6, -0.3],
];

const shader = /* glsl */ `
${SNOWFALL}
vec2 stir(vec2 at, float far) { return at; }
// smoke goes up almost straight in the cold, widens, wavers, and thins out over the roofs
float smoke(vec3 dir, float far, vec3 from, float own) {
  if (far < from.y - 6.) return 0.;
  vec3 p = dir / dir.y * from.y - from;
  if (p.z < 0. || p.z > 26. || abs(p.x) > 14.) return 0.;
  float wind = p.z * p.z * .012 * (.6 + .8 * noise(vec2(uTime * .0040, own)));
  float bend = (noise(vec2(p.z * .024 - uTime * .0190, own)) - .5) * (.35 * p.z);
  float wide = .24 + .115 * p.z;
  float x = (p.x * DOWNWIND - wind - bend) / wide; // it leans to the side the snow goes
  float curl = noise(vec2(x * .10 + own, p.z * .050 - uTime * .0270)) * .6 + noise(vec2(x * .24 - own, p.z * .13 - uTime * .0520)) * .4;
  return exp(-x * x * 1.3) * smoothstep(.22, .66, curl) * exp(-p.z / 9.) * smoothstep(0., .5, p.z) * smoothstep(26., 16., p.z);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // thin mist lies between the trees above the village and moves along the slope
  float roll = noise(vec2(at.x * 1.5 - uTime * .0048, at.y * 2.2 + uTime * .0016)) * .6 + noise(vec2(at.x * 4.3 - uTime * .0090, at.y * 5. + .3)) * .4;
  float mist = smoothstep(170., 700., far) * (1. - step(50000., far)) * smoothstep(.34, .72, roll);
  light = mix(light, mix(vec3(.030, .042, .060), vec3(.62, .63, .70), uLight), mist * .38);
  // someone passes before a lamp, a fire sinks and is fed: every window has its own slow life
  float warm = smoothstep(1.5, 3.2, light.r / max(light.b, 1e-3)) * step(far, 240.) * smoothstep(.10, .5, light.r);
  light *= 1. + warm * (noise(vec2(floor(at.x * 60.) * .13 + uTime * .013, floor(at.y * 40.) * .17)) - .5) * .7;
  float all = 0.;
${CHIMNEYS.map((c, k) => `  all += (1. - all) * smoke(dir, far, vec3(${c.map((v) => v.toFixed(1)).join(", ")}), ${(k * 0.37 + 0.1).toFixed(2)});`).join("\n")}
  light = mix(light, mix(vec3(.075, .088, .112), vec3(.80, .77, .79), uLight), min(all, 1.) * .72);
  return mix(light, SNOW_LIGHT, snowfall(dir, far, .8));
}
`;

export const load = loadPlate("snow-village", { shader, drift: [0.35, 0.25, 0.1] });
