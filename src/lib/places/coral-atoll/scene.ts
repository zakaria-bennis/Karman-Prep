/* An atoll in the South Pacific from an aeroplane: reef, palm islands and a lagoon in rings of blue. Trade-wind clouds
 * go by over it, and the swell goes on breaking on the reef; violet after sunset, the lagoon still aglow (scripts/dev/coral-atoll-scene.py).
 * The wind: gentle trade wind, 5 m/s, from the right. A wave breaks on the reef every ten seconds. */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  return at;
}
float cloudLies(vec3 dir, float far) {
  return (1. - cloudShade(dir, far, 2400.)) * smoothstep(500., 1500., far) * smoothstep(20000., 7000., far);
}
/** Metres in from the reef's edge, smooth between the picture's own dots. */
float inward(vec2 at) {
  vec2 size = vec2(textureSize(uDepth, 0)), q = at * size - .5, f = fract(q), a = (floor(q) + .5) / size, d = 1. / size;
  f = f * f * (3. - 2. * f);
  float v = 0.;
  for (int j = -1; j < 2; j += 2) v += mix(mix(mask(a + d * vec2(0., float(j))), mask(a + d * vec2(1., float(j))), f.x), mix(mask(a + d * vec2(0., float(j) + 1.)), mask(a + d * vec2(1., float(j) + 1.)), f.x), f.y);
  return v * 110. - 60.;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  vec3 air = mix(mix(vec3(.150, .118, .190), vec3(.300, .170, .190), smoothstep(.35, -.55, dir.x)), vec3(.46, .58, .72), uLight);
  // clouds under a high sun are white, with blue in their shade
  if (isSky(far) > .5) {
    float white = smoothstep(.62, .92, light.r / max(light.b, .001)) * uLight;
    light = mix(light, vec3(dot(light, vec3(.25, .55, .2))) * vec3(.96, 1., 1.05), white);
  }
  // sea air: a pale band where the ocean meets the sky
  if (isSky(far) > .5) return mix(light, air * 1.1, exp(-max(dir.z, 0.) * 26.) * .9);
  // the sea is flat, and its distance known better than the picture's own depth has it
  float flat_ = min(uEye / max(-dir.z, .004), 60000.);
  far = mix(far, flat_, smoothstep(.07, .035, abs(far / flat_ - 1.)));
  vec2 p = dir.xy * far;
  // clouds throw their shade by day alone: after sunset nothing does
  light *= 1. - .36 * cloudLies(dir, far) * uLight;
  // the swell: a wave trips over the reef's edge about every ten seconds, runs in over it at 5 m/s and leaves its foam
  // behind; the mask says how far in from the edge a place is, from 60 m outside it to 160 m inside
  float in_ = inward(at);
  float along = noise(p / 5200.), torn = noise(p / 290.) * .42 + noise(p / 97. + .3) * .36 + noise(p / 37. + .6) * .22;
  float beat = uTime / 10.5 - in_ / 54. + along * 6. + (torn - .5) * .30;
  float since = fract(beat), high = noise(vec2(floor(beat) * .37) + p / 1700.);
  float run = smoothstep(4., 24., in_) * (1. - smoothstep(10., 100., in_ - 70. * (high - .5)));
  float wave = smoothstep(.24, .56, high + .12) * run, front = smoothstep(0., .075, since) * (1. - smoothstep(.86, 1., since));
  // white and whole where it has just broken, then torn, then a few threads
  float body = exp(-since * 2.9) * wave * front;
  float foam = smoothstep(.70 - .46 * body, .86 - .26 * body, torn + .10 * body) * smoothstep(0., .22, body) * (.40 + .60 * body) * (.35 + 1.25 * torn);
  // before it breaks, a swell is a dark back
  light *= 1. - .20 * smoothstep(-34., -6., in_) * run * smoothstep(.80, .95, since);
  light = mix(light, mix(vec3(.265, .240, .315), vec3(.92, .98, 1.), uLight), clamp(foam, 0., .94));
  // the last orange lies far out, under its sky: nearer the sea looks up into violet
  light = mix(light, vec3(dot(light, vec3(.3, .55, .15))) * vec3(.98, .92, 1.38), (1. - uLight) * smoothstep(5200., 1900., far) * smoothstep(.0, .06, light.r - light.g) * .7);
  // breezes darken the open water in long cat's-paws
  float blue = smoothstep(.02, .12, light.b - light.r);
  light *= 1. + smoothstep(7000., 2200., far) * blue * mix(.55, .42, uLight) * (noise(p / vec2(4700., 9100.) + vec2(uTime * .0011, -uTime * .0005)) * .5 + noise(p / vec2(1900., 3700.) + vec2(uTime * .0027, -uTime * .0012)) * .3 + noise(p / vec2(620., 1300.) + vec2(uTime * .0082, -uTime * .0034)) * .2 * smoothstep(3000., 900., far) - .5 + .1 * smoothstep(900., 3000., far));
  // after sunset gusts go over the shining water, smooth here and ruffled there
  float path = noise(p / vec2(5200., 2600.) + vec2(uTime * .0010, -uTime * .0012)) * .50 + noise(p / vec2(2100., 1100.) + vec2(uTime * .0026, -uTime * .0016)) * .50 - .5;
  light *= 1. + (1. - uLight) * path * 1.0 * smoothstep(.12, .3, light.b / max(light.r + light.g + light.b, .001)) * smoothstep(400., 900., far);
  // deep water by day: less of its own blue, the sky's gray on it the flatter one looks, and small waves before the wind
  float deep = uLight * smoothstep(.01, .06, light.b - light.r) * (1. - smoothstep(.10, .24, light.g - light.r)) * (1. - clamp(foam, 0., 1.));
  vec2 w = mat2(.94, .34, -.34, .94) * p;
  float chop = noise(w / vec2(760., 1300.) + vec2(uTime * .0053, uTime * .0011)) * .6 + noise(w / vec2(330., 620.) + vec2(uTime * .0112, -uTime * .0016) + .37) * .4 - .5;
  light = mix(light, vec3(dot(light, vec3(.2, .6, .2))) * vec3(.66, .98, 1.42), deep * .40);
  light += deep * vec3(.016, .026, .036) * smoothstep(.45, .06, -dir.z);
  light *= 1. + deep * chop * .6 * smoothstep(5200., 700., far);
  // and the lagoon is bright, not neon: the camera is fond of that colour as well
  float teal = clamp((light.g - light.r * 1.3) / max(light.g, .001), 0., 1.) * smoothstep(-.02, .10, light.b - light.r) * uLight;
  light = mix(light, vec3(dot(light, vec3(.25, .60, .15))), teal * .22);
  // leaves in the sun: the camera is fond of their green
  float leaf = clamp((light.g - max(light.r, light.b * 1.25)) / max(light.g, .001), 0., 1.) * uLight;
  light = mix(light, vec3(dot(light, vec3(.3, .55, .15))), leaf * .30);
  light = airlight(light, dir, far, mix(60000., 72000., uLight), air);
  return mix(light, air * 1.1, smoothstep(14000., 52000., far) * .9);
}
`;

export const load = loadPlate("coral-atoll", { shader, drift: [3.5, 2.8, 1.0] });
