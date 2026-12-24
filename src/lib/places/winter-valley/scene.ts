/* High over Yosemite Valley after snow, with cloud drifting along its walls (scripts/dev/winter-valley-scene.py). */
import { loadPlate } from "@/lib/places/plate";
import { CLOUD_SHADOW, PLUME, SKYLINE, SNOWFALL } from "@/lib/places/winter";

const shader =
  SKYLINE +
  SNOWFALL +
  PLUME +
  CLOUD_SHADOW +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  float near = smoothstep(190., 40., far) * smoothstep(1., .6, at.y);
  float gust = noise(vec2(uTime * .009, uTime * .003) + at * .1) - .5;
  return at + near * vec2(gust * .0024 + sin(uTime * 1.1 + at.x * 46.) * .0002, 0.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  far = solid(at, far);
  light *= 1. - mix(.22, .34, uLight) * shaded(dir, far, vec2(9., 3.));
  // far down the valley, cloud on its floor and in long rags along the walls; the woods before us are clear
  float through = 1., mist = 0., a = 260.;
  for (int i = 0; i < 26; i++) {
    float b = min(a * 1.17, far);
    if (b <= a) break;
    float mid = (a + b) * .5;
    vec2 ground = dir.xy * mid / 12500.;
    float v = (noise(ground + vec2(uTime * .0021, uTime * .0007)) - .5) * 3.4
            + (noise(ground * 3.7 - vec2(uTime * .0046, uTime * .0015)) - .5) * 2.;
    float low = under(uEye + dir.z * a, uEye + dir.z * b, -205. + 78. * v, 34.);
    float air = .000017 * exp(-max(uEye + dir.z * mid + 300., 0.) / 1500.);
    float hidden = 1. - exp(-(clamp(-.02 + .75 * v, .0, 1.8) * .0038 * smoothstep(1500., 3400., mid) * low + air * .5) * (b - a));
    mist += through * hidden;
    through *= 1. - hidden;
    a *= 1.17;
  }
  // and long rags of it that slide along the walls and pour round the cliffs, each at a height of its own
  if (far > 1100. && far < 14000.) {
    vec2 wall = dir.xy * far;
    float up = uEye + dir.z * far;
    float bend = noise(wall / 5200. + uTime * vec2(.0011, .0003)) - .5;
    float along = noise(vec2(wall.y / 4100. - uTime * .0052 + bend * .3, up / 1500. + bend)) * .62
                + noise(vec2(wall.y / 1300. - uTime * .0110, up / 420. + uTime * .0019)) * .38;
    float at_ = exp(-pow((up + 95. - 420. * bend) / 95., 2.)) + .75 * exp(-pow((up - 190. + 520. * bend) / 60., 2.));
    float rag = clamp(at_, 0., 1.) * smoothstep(.42, .74, along) * smoothstep(1100., 2300., far) * .62
              * smoothstep(.13, -.02, dir.x / dir.y); // the dark cliff on the right keeps clear
    mist += through * rag;
    through *= 1. - rag;
  }
  float sun = exp(-pow(dir.x / dir.y / uHalf - 1.2, 2.) / 1.1);
  vec3 day = mix(vec3(.64, .69, .77), vec3(.96, .92, .86), sun);
  vec3 night = mix(vec3(.040, .054, .076), vec3(.072, .092, .120), sun * .5);
  light = light * through + mix(night, day, uLight) * mist;
  // in the sun the wind takes snow off the rims; by night a little of it falls
  light = mix(light, mix(vec3(.10, .115, .14), vec3(.95, .93, .90), uLight), plume(at, vec2(.040, -.012)) * .75);
  return mix(light, SNOW_LIGHT, snowfall(dir, far, .75) * (1. - uLight));
}
`;

export const load = loadPlate("winter-valley", { shader, drift: [0.9, 0.8, 0.4] });
