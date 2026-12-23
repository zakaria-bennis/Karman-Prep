/* A slot canyon (scripts/dev/slot-canyon-scene.py). Nothing grows here and no water runs: what lives is the light.
 * It swells and fades as clouds pass far above, slides over the walls, and shows the dust that hangs in it. */
import { SHADE } from "@/lib/places/canyons";
import { loadPlate } from "@/lib/places/plate";

const shader =
  SHADE +
  /* glsl */ `
vec2 stir(vec2 at, float far) { return at; }
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  light = dappled(lifted(light, 1.5), 1.0);
  float rest = smoothstep(0., 8., uTime);
  vec3 p = vec3(0., 0., uEye) + dir * min(far, 60.);
  // a cloud's edge passing over the slot, felt most where the light is strongest
  float swell = noise(vec2(uTime * .0021, .2)) + .6 * noise(vec2(p.y / 90. + uTime * .0040, p.z / 120. + .6)) - .8;
  float lit = dot(light, vec3(.4, .4, .2));
  light *= 1. + rest * swell * 1.1 * smoothstep(.02, .5, lit);
  // glow that wanders over the stone, as light does that has been thrown from wall to wall
  float glow = noise(vec2(p.y / 30. - uTime * .0032, p.z / 22. + uTime * .0014)) - .5;
  light *= 1. + rest * glow * vec3(.62, .46, .34);
  // dust in the air before the bright opening
  float beam = exp(-pow((at.x - .50) / .17, 2.)) * smoothstep(.95, .05, at.y) * smoothstep(3., 11., far);
  float dust = .55 + 1.6 * (noise(vec2(at.x * .9 + uTime * .0018, at.y * .6 - uTime * .0030)) - .5)
    + .9 * (noise(vec2(at.x * 2.7 - uTime * .0026, at.y * 1.9 - uTime * .0041)) - .5);
  vec3 air = mix(vec3(.052, .040, .055), vec3(.66, .40, .21), uLight);
  return light + air * beam * max(dust, 0.) * .26 * rest;
}
`;

export const load = loadPlate("slot-canyon", { shader, drift: [0.035, 0.035, 0.015] });
