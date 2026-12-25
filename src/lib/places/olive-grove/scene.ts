/* The olive plain below Ostuni in Puglia, rows of old trees on red earth down to the Adriatic: under slow clouds, and before
   sunrise with a first ember over the sea (scripts/dev/olive-grove-scene.py).
   Wind: light, 3 m/s, from the left: gusts turn the leaves silver as they cross the rows, cloud shadows pass at 7 m/s; trunks stand still. */
import { loadPlate } from "@/lib/places/plate";
import { WOODS } from "@/lib/places/woods";

const shader = /* glsl */ `
vec2 stir(vec2 at, float far) {
  return breeze(at, mask(at) * .55 * smoothstep(420., 90., far));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (dir.z < 0. && far < 30000.) {
    vec2 ground = dir.xy * far;
    // the shadows of the clouds, wide and soft, crossing the plain
    float shade = noise((ground - vec2(uTime * 7., 0.)) / 5200.) * .7 + noise((ground - vec2(uTime * 7., uTime * .6)) / 1900.) * .3;
    light *= mix(1., mix(1.08, .66, smoothstep(.46, .60, shade)), uLight * smoothstep(6500., 3000., far));
    // a gust goes through the crowns, and where it is they show the pale side of their leaves
    float gust = noise((ground - vec2(uTime * 3.4, uTime * .5)) / vec2(150., 210.)) * .6 + noise((ground - vec2(uTime * 3.4, 0.)) / 47.) * .4;
    float silver = mask(at) * smoothstep(.50, .66, gust) * smoothstep(2200., 200., far);
    light *= 1. + silver * vec3(.62, .60, .66);
    // before sunrise thin mist lies on the fields and creeps along the rows
    vec2 creeps = (ground - vec2(uTime * 2.2, uTime * .3)) / vec2(900., 1500.);
    float low = noise(creeps) * .6 + noise(creeps * 3.1 + vec2(uTime * .0012, .2)) * .4;
    light = mix(light, vec3(.088, .062, .080), (1. - uLight) * .62 * smoothstep(.44, .66, low) * smoothstep(110., 700., far) * smoothstep(9000., 4000., far));
  }
  light = opened(light, 1.3);
  return calm(light, .85, mix(.80, .64, uLight * step(dir.z, 0.)));
}
`;

export const load = loadPlate("olive-grove", {
  shader: WOODS + shader,
  drift: [0.6, 0.6, 0.3],
});
