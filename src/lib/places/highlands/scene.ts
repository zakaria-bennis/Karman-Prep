/* Heather and wet rock under a measured highland peak, cloud on its shoulders (scripts/dev/highlands-scene.py). */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at + sway(at, far, .022) * smoothstep(60., 10., far) + skies(at, .009);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far < 50000.) {
    float near = behind(at, far); // or the edge of the grass turns to specks
  vec2 ground = spot(dir, near);
    // breaks in the cloud: sunlight walks over the moor and up the mountain
    light *= mix(1., shadow(at, dir, 3600., .34, 20., 200.), uLight);
    light *= 1. + shimmer(ground, near, 60.) * .10;
    // the moon too goes behind thin cloud, here and there
    light *= mix(mix(.6, 1.1, clouded(ground + at * 900., 2600., 0.)), 1., uLight);
    float air = haze(dir, behind(at, far), .000052, 900.);
    light = mix(light, mix(vec3(.028, .042, .064), vec3(.47, .54, .62), uLight), air);
  }
  float back = behind(at, far);
  // cloud hangs at the mountain's own distance and trails across its top
  float high = uEye + dir.z / dir.y * 2600.;
  vec2 p = vec2(at.x * .72, high * .00060);
  float roll = two(p + vec2(0., .11), vec2(-.0017, .0002)) * .7 + noise(p * vec2(4.3, 5.1) - vec2(uTime * .0043, 0.)) * .3;
  float veil = smoothstep(.44, .74, roll) * smoothstep(330., 620., high) * smoothstep(1500., 1000., high) * smoothstep(900., 2200., back);
  // and thin mist lies along its foot
  float foot = smoothstep(.42, .72, two(vec2(at.x * .9, high * .004), vec2(.0013, -.0003))) * exp(-abs(high - 40.) / 42.) * smoothstep(500., 1700., back);
  vec3 white = mix(vec3(.030, .056, .108), vec3(.66, .71, .77), uLight);
  return mix(light, white, clamp(veil * .82 + foot * .45, 0., .92));
}
`;

export const load = loadPlate("highlands", {
  shader: OPEN_LAND + shader,
  drift: [0.05, 0.03, 0.018],
});
