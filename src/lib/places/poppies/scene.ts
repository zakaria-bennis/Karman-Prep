/* Orange poppies over whole hills in the Antelope Valley, open by day and closed at dusk (scripts/dev/poppies-scene.py).
   Wind: gentle, 3 to 4 m/s, to the right with the clouds, by day and at dusk: it runs through the flowers in waves. The
   bare soil between them lies still. */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
// 1 where a plant stands, 0 on bare soil; farther off the flowers close over it
float grown(vec2 at, float far) { return max(standing(at), smoothstep(10., 20., far)); }
// a poppy on its thin stalk gives way more than the shared breeze's brush does: up to a centimetre close by
vec2 stir(vec2 at, float far) { return at + (breeze(at, far, 45.) - at) * grown(at, far) * 1.5; }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  vec2 p = ground(dir, smoothFar(at), .3);
  light *= 1. - land * shadows(p, 9.) * .30 * uLight * smoothstep(20., 120., far);
  // where a gust passes, a field of flowers turns its paler side
  float wave = noise(vec2(p.x - windward() * uTime * 3.2, p.y * .8) * .012) * .6 + noise(vec2(p.x - windward() * uTime * 3.6, p.y) * .034) * .4;
  light *= 1. + land * grown(at, far) * (smoothstep(.46, .72, wave) - .3) * .13 * smoothstep(6., 30., far) * smoothstep(900., 300., far);
  // the hills carry scrub and thin places that no survey keeps
  float hills = land * smoothstep(700., 1500., far);
  float scrub = noise(at * vec2(7., 15.)) * .6 + noise(at * vec2(13., 27.) + .37) * .4;
  light *= 1. + hills * ((scrub - .5) * .9 - .30 * smoothstep(.60, .72, scrub));
  // no field is as loud as its flowers: quieter with distance, and quieter still when the sun is down
  float quiet = mix(mix(.74, .60, hills), mix(.90, .72, hills), uLight);
  light = mix(light, mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, quiet), land);
  return desertAir(light, at, dir, mix(60000., 42000., uLight));
}
`;

export const load = loadPlate("poppies", { shader, drift: [0.05, 0.05, 0.02] });
