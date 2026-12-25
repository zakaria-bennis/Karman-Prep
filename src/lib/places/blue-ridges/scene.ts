/* Forest ridge behind forest ridge to the edge of sight, with mist between them: sunrise by day, the blue hour
 * by night (scripts/dev/blue-ridges-scene.py). */
import { SHADE } from "@/lib/places/canyons";
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  SHADE +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + wind(at, far, 130., .0020);
}
// the sky low over the hills, softened: what everything far off fades into
vec3 low(sampler2D plate, float top, float x, float y) {
  vec3 a = vec3(0.);
  for (int i = -3; i <= 3; i++) {
    vec3 c = texture(plate, vec2(clamp(x + float(i) * .024, .01, .99), y + .008 * float(i))).rgb;
    a += c * c * top / 7.;
  }
  return a;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  // the last glow of the evening is orange, not brown
  vec3 glow = mix(vec3(1.12, 1.04, .76), vec3(1.), uLight);
  vec3 behind = mix(low(uNight, uTopNight, at.x, .285), low(uDay, uTopDay, at.x, .285), uLight) * .84 * glow;
  // the sky where it stands on the last land of all, which has no edge: both end in this
  vec3 over = mix(low(uNight, uTopNight, at.x, .325), low(uDay, uTopDay, at.x, .325), uLight) * glow;
  // the last dots of the land, half sky already, may not stand out dark against it
  if (isSky(far) > .5) {
    // the thinnest of high clouds, combed by the wind and lit from below: it goes by, morning and evening
    vec2 q = dir.xz / max(dir.y, .1) * vec2(1.5, 7.) + vec2(uTime * 0.006, dir.x * .9);
    float thin = noise(q * vec2(.55, .8)) * .55 + noise(q * vec2(1.3, 2.3) + vec2(uTime * .0021, .3)) * .30 + noise(q * vec2(3.1, 6.7)) * .15;
    light *= 1. + mix(0.36, 0.42, uLight) * (smoothstep(.42, .72, thin) - .3) * smoothstep(-.02, .10, dir.z);
    light = mix(light, max(light, behind), smoothstep(.29, .31, at.y));
    light = mix(light * glow, over, smoothstep(.31, .37, at.y));
    // after sunset the glow stays low over the hills, and the sky above it is already the blue of the night
    float high = smoothstep(.42, .06, at.y) * (1. - uLight);
    return mix(light, dot(light, vec3(.3, .5, .2)) * vec3(.40, .64, 1.18), high * .92);
  }
  light *= mix(1., mix(.62, 1.04, cloudShade(dir, far, 2600.)), smoothstep(300., 2000., far) * uLight);
  light = calmed(dappled(lifted(light, .6), .5), .35); // the wood's shade opened a little, so words on the glass over it stay readable
  // shade is dark green and bark with a hint of the sky in it, not the sky's own blue
  float cold = clamp((light.b - light.r) / max(light.b, .001), 0., 1.) * smoothstep(250., 700., far);
  light = mix(light, vec3(dot(light, vec3(.3, .5, .2))) * vec3(.93, .99, 1.10), cold * .8);
  // what makes blue ridges blue: a great deal of air, each ridge paler than the one before, until it is the sky itself
  vec3 air = mix(mix(vec3(.037, .042, .062), vec3(.300, .335, .390), uLight), behind, smoothstep(2500., 21000., far));
  light = airlight(light, dir, far, mix(30000., mix(46000., 24000., smoothstep(600., 5000., far)), uLight), air);
  light = mix(light, behind, smoothstep(17000., 42000., far) * .85);
  // and the night's mist, still lying in the valleys
  float mist = valleyMist(dir, far, 420., -640., 110., mix(.0032, .0011, uLight), mix(4500., 6000., uLight));
  light = mix(light, mix(air * 1.3, behind, smoothstep(6000., 18000., far)), mist * .7);
  return mix(light, over, smoothstep(20000., 42000., far));
}
`;

export const load = loadPlate("blue-ridges", { shader, drift: [0.6, 0.5, 0.25] });
