/* Heather and wet rock under a measured highland peak, cloud on its shoulders (scripts/dev/highlands-scene.py). */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + sway(at, far, .022) * smoothstep(60., 10., far) * step(at.y, 1.) + skies(at, .009);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float up = uEye + dir.z * far;
  if (far < 50000.) {
    vec2 ground = spot(dir, far);
    // breaks in the cloud: sunlight walks over the moor and up the mountain
    float shade = clouded(ground, 3600., .34);
    light *= mix(1., shade, smoothstep(20., 200., far) * uLight);
    light *= 1. + shimmer(ground, far, 60.) * .10;
    float air = haze(dir, far, .000075, 900.);
    light = mix(light, mix(vec3(.028, .042, .064), vec3(.47, .54, .62), uLight), air);
  }
  // cloud hangs at the mountain's own distance and trails across its top
  float high = uEye + dir.z / dir.y * 2600.;
  vec2 p = vec2(at.x * .72, high * .00060);
  float roll = two(p + vec2(0., .11), vec2(-.0017, .0002)) * .7 + noise(p * vec2(4.3, 5.1) - vec2(uTime * .0043, 0.)) * .3;
  float veil = smoothstep(.44, .74, roll) * smoothstep(330., 620., high) * smoothstep(1500., 1000., high) * smoothstep(900., 2200., far);
  // and thin mist lies along its foot
  float foot = smoothstep(.42, .72, two(vec2(at.x * .9, high * .004), vec2(.0013, -.0003))) * exp(-abs(high - 40.) / 42.) * smoothstep(500., 1700., far);
  vec3 white = mix(vec3(.050, .068, .094), vec3(.66, .71, .77), uLight);
  return mix(light, white, clamp(veil * .82 + foot * .45, 0., .92));
}
`;

export const load = loadPlate("highlands", {
  shader: OPEN_LAND + shader,
  drift: [0.05, 0.03, 0.018],
});
