/* High over rolling green hills on a May morning, mist in the hollows (scripts/dev/green-hills-scene.py). */
import { OPEN_LAND } from "@/lib/places/meadows";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
// moonlight through thin cloud: "low" behind it. In the picture's own plane, so no edge shows in it; so wide and
// so soft that the land only dims and clears, since a patch crossing the grass under a clear sky draws the eye
float moon(vec2 at, float low, float high) {
  float c = two(at * vec2(.7, .4) + CLOUDS, vec2(.0021, .0008));
  return mix(mix(high, low, smoothstep(.20, .85, c)), 1., uLight);
}
vec2 stir(vec2 at, float far) {
  return at + sway(at, far, .05) * smoothstep(45., 14., far);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (far > 50000.) return light;
  vec2 ground = spot(dir, far);
  light *= 1. + shimmer(ground, far, 90.) * .14;
  float shade = clouded(ground, 6400., .66);
  light *= mix(1., shade, smoothstep(300., 900., far) * uLight);
  // the moon too goes behind thin cloud, here and there
  light *= moon(at, .74, 1.12);
  far = min(behind(at, far), 9000.);
  // mist lies in the hollows and pours slowly from one into the next
  float through = 1., mist = 0., a = 260.;
  for (int i = 0; i < 22; i++) {
    float b = min(a * 1.2, far);
    if (b <= a) break;
    float mid = (a + b) * .5;
    vec2 p = dir.xy * mid / 5200.;
    float v = (noise(p + vec2(uTime * .0011, 0.)) - .5) * 3. + (noise(p * 3.6 - vec2(uTime * .0019, uTime * .0006)) - .5) * 1.7;
    float low = under(uEye + dir.z * a, uEye + dir.z * b, MIST_TOP + 14. * v, 24.);
    float air = .000052 * exp(-max(uEye + dir.z * mid + 300., 0.) / 700.);
    float hidden = 1. - exp(-(clamp(.45 + .55 * v, .06, 1.5) * .0010 * low + air) * (b - a));
    mist += through * hidden;
    through *= 1. - hidden;
    a *= 1.2;
  }
  float sun = exp(-pow(dir.x / dir.y / uHalf - 1.2, 2.) / 1.1);
  vec3 day = mix(vec3(.58, .69, .80), vec3(1.02, .93, .78), sun);
  vec3 night = mix(vec3(.052, .074, .108), vec3(.095, .112, .138), sun * .4);
  return light * through + mix(night, day, uLight) * mist;
}
`;

export const load = loadPlate("green-hills", {
  shader: OPEN_LAND + "const float MIST_TOP = -158.;\n" + shader,
  drift: [0.05, 0.03, 0.02],
});
