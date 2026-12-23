/* A lake of small wooded islands in morning mist and under the stars (scripts/dev/island-lake-scene.py). */
import { mist, WATER } from "@/lib/places/lake/water";
import { loadPlate } from "@/lib/places/plate";

const shader =
  WATER +
  mist([
    { far: 4200, high: 30, thick: 80, wide: 5200, much: 0.72 },
    { far: 1500, high: 8, thick: 24, wide: 2100, much: 0.74 },
    { far: 620, high: 3, thick: 11, wide: 900, much: 0.66 },
    { far: 230, high: 1, thick: 4.5, wide: 420, much: 0.6 },
  ]) +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  // the boughs overhead
  float close = smoothstep(24., 8., far) * (1. - mask(at)) * smoothstep(.62, .45, at.y);
  float gust = noise(vec2(uTime * .013 - at.x * .3, uTime * .005)) - .5;
  vec2 lean = vec2(gust * .0030 + sin(uTime * 1.1 + at.y * 40.) * .0003, sin(uTime * .9 + at.x * 50.) * .0004) * close;
  return at + lean + ripple(at, far, .0042, 320.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float sky = step(50000., far), water = mask(at);
  light = mix(light, light + .016 * vec3(.9, 1., 1.05) * exp(-light * 9.), uLight * (1. - sky));
  if (water > .5) far = reach(at);
  light *= 1. + (breath(at, far) - .35) * .12 * water;
  float sun = exp(-pow(dir.x / dir.y / uHalf - .92, 2.) / .55);
  vec3 haze = mix(vec3(.018, .026, .042), mix(vec3(.50, .55, .62), vec3(1.05, .80, .54), sun), uLight);
  vec3 white = mix(vec3(.034, .047, .068), mix(vec3(.66, .69, .74), vec3(1.25, 1.0, .72), sun), uLight);
  // the low sun warms the land it shines across
  light *= mix(vec3(1.), vec3(1.16, 1.03, .86), min(sun + .25, 1.) * uLight * (1. - sky));
  light = mix(light, haze, (1. - exp(-far * mix(.00006, .00011, uLight))) * (1. - sky));
  // the mist lies mirrored under itself, so it has no hard lower edge
  float mirrored = banks(at, dir * vec3(1., 1., -1.), 1600.) * .5 * water * uLight * smoothstep(40., 160., far);
  light = mix(light, white * .85, mirrored);
  return mix(light, white, banks(at, dir, far) * mix(.6, .82, uLight));
}
`;

export const load = loadPlate("island-lake", { shader, drift: [0.12, 0.08, 0.04] });
