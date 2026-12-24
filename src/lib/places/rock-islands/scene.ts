/* Green limestone islands close together in a turquoise lagoon, from a low aeroplane: cloud shadows and breezes go over
 * the water by day, and at dusk a warm shower passes (scripts/dev/rock-islands-scene.py).
 * The wind: gentle, 4 to 5 m/s, from the right. The swell: 100 m long, one every 8 seconds. */
import { SHADE } from "@/lib/places/canyons";
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  SHADE +
  /* glsl */ `
vec2 stir(vec2 at, float far) {
  // the swell lifts and lowers the water slowly; the rocks stand still
  float water = mask(at);
  if (water < .02) return at;
  vec3 dir = normalize(look(at));
  vec2 p = dir.xy / max(-dir.z, .004) * uEye;
  float near = smoothstep(2600., 500., far);
  float a = sin(dot(p, vec2(.052, -.031)) + uTime * 0.77 + noise(p / 420.) * 7.);
  float b = noise(p / 58. + vec2(uTime * .017, -uTime * .012)) - .5;
  vec2 off = vec2(b * .8, a * .35 + b) * .0011 * near;
  return at + off * water * mask(at + off * 2.);
}
// a warm shower that passes between the last islands and the sky: a gray curtain, combed by its own falling, that the
// wind takes along to the left. How much of what is behind it hides
float shower(vec3 dir, float far) {
  float side = dir.x / dir.y, up = dir.z / dir.y;
  // it stands on the right at first and crosses in some twelve minutes; two more follow it, far apart
  float cell = 0.;
  for (int i = 0; i < 3; i++) {
    float mid = 2.9 - mod(2.62 - float(i) * 1.55 + uTime * 0.0012, 4.65), wide = .19 + .07 * float(i);
    float off = (side - up * .25 - mid) / wide + (noise(vec2(side * 1.3 + float(i) * .3, .37)) - .5) * 1.6;
    cell = max(cell, exp(-off * off));
  }
  float threads = noise(vec2((side + up * .22) * 3.1 + uTime * .0012, up * .35 + uTime * .006)) * .6 + noise(vec2((side + up * .22) * 11. + uTime * .0012, up * .8 + uTime * .010)) * .4;
  float deep = smoothstep(3200., 7000., far) * smoothstep(.30, .02, up);
  return pow(cell, .8) * mix(.62, 1.12, threads) * deep * (1. - uLight) * .92;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  vec3 air = mix(mix(vec3(.128, .134, .136), vec3(.270, .215, .140), smoothstep(-.15, -.62, dir.x)), vec3(.46, .58, .72), uLight);
  // sea air: a pale band where the ocean meets the sky
  // away from the last light the rain cloud is one soft gray, warm only toward the sun
  if (isSky(far) > .5) light = mix(light, vec3(dot(light, vec3(.3, .55, .15))) * mix(vec3(1.10, 1.0, .82), vec3(.97, 1., 1.02), smoothstep(-.55, -.1, dir.x)), .88 * (1. - uLight));
  // clouds under a high sun are white, with blue in their shade
  if (isSky(far) > .5) {
    float white = smoothstep(.62, .92, light.r / max(light.b, .001)) * uLight;
    light = mix(light, vec3(dot(light, vec3(.25, .55, .2))) * vec3(.96, 1., 1.05), white);
  }
  if (isSky(far) > .5) return mix(mix(light, air * 1.1, exp(-max(dir.z, 0.) * 26.) * mix(.985, .9, uLight)), air * .74, shower(dir, 60000.) * .82);
  // the sea is flat, and its distance known better than the picture's own depth has it
  float flat_ = min(uEye / max(-dir.z, .004), 60000.);
  far = mix(far, flat_, smoothstep(.07, .035, abs(far / flat_ - 1.)));
  vec2 p = dir.xy * far;
  light *= mix(1., mix(.56, 1.05, cloudShade(dir, far, 1900.)), smoothstep(500., 1500., far) * smoothstep(15000., 5000., far) * uLight); // no sun, no shade
  // the wind draws the open sea out into long lanes, smooth ones and rough ones, and between them it is never one blue
  float lanes = noise(p / vec2(9200., 1500.) + vec2(uTime * .0005, -uTime * .0010)) * .6 + noise(p / vec2(3900., 640.) + vec2(uTime * .0012, -uTime * .0024)) * .4;
  light *= 1. + mask(at) * smoothstep(400., 900., far) * mix(.70, .62, uLight) * (lanes - .5);
  // breezes darken the open water in long cat's-paws
  float blue = smoothstep(.02, .12, light.b - light.r);
  light *= 1. + smoothstep(7000., 2200., far) * blue * mix(.60, .60, uLight) * (noise(p / vec2(4700., 9100.) + vec2(uTime * .0011, -uTime * .0005)) * .5 + noise(p / vec2(1900., 3700.) + vec2(uTime * .0027, -uTime * .0012)) * .3 + noise(p / vec2(620., 1300.) + vec2(uTime * .0082, -uTime * .0034)) * .2 * smoothstep(3000., 900., far) - .5 + .1 * smoothstep(900., 3000., far));
  // sunlight gathered by the ripples, wandering over the bottom where it is shallow
  float clear_ = smoothstep(.10, .26, light.g - light.r) * mask(at) * smoothstep(2400., 700., far) * uLight;
  float net = abs(noise(p / 34. + vec2(uTime * .016, uTime * .009)) - noise(p / 27. - vec2(uTime * .013, uTime * .017)));
  light *= 1. + clear_ * .38 * (smoothstep(.14, .0, net) - .35);
  light = mix(light, vec3(dot(light, vec3(.2, .6, .2))), blue * .22 * uLight); // the camera is fond of blue
  // leaves in the sun: the camera is fond of their green too
  float leaf = clamp((light.g - max(light.r, light.b)) / max(light.g, .001), 0., 1.) * (1. - mask(at)) * uLight;
  light = mix(light, vec3(dot(light, vec3(.3, .55, .15))), leaf * .38);
  // the breeze goes over the silver of the water, smooth here and ruffled there
  float path = noise(p / vec2(5200., 2600.) + vec2(uTime * .0010, -uTime * .0012)) * .55 + noise(p / vec2(2100., 1100.) + vec2(uTime * .0029, -uTime * .0016)) * .45 - .5;
  light *= 1. + (1. - uLight) * mask(at) * 1.0 * path;
  // the wood's shade opened a little, so that words on the glass over it stay readable
  light = mix(dappled(lifted(light, .55), .5), light, mask(at));
  // at dusk the sea has the sky's gray in it and only a little blue of its own; under the shower it is darker
  float dusk = (1. - uLight) * mask(at);
  light = mix(light, vec3(dot(light, vec3(.3, .55, .15))) * vec3(.94, 1.01, 1.07), dusk * .72 * smoothstep(-.02, .05, (light.b - light.r) / max(light.b, .001)));
  light *= 1. - .34 * dusk * shower(vec3(dir.x, dir.y, .01), 60000.) * smoothstep(1100., 3200., far);
  // the last sun still touches the crowns on its side
  light *= 1. + (1. - uLight) * (1. - mask(at)) * vec3(1.5, .80, .20) * smoothstep(.05, -.50, dir.x) * smoothstep(.004, .03, dot(light, vec3(.3, .55, .15)));
  // deep water by day: less of its own blue and some of the sky's gray on it, more the flatter one looks; and the wind's
  // small waves, that catch the light and turn it away, coming from the right at some four metres a second
  float deep = mask(at) * uLight * smoothstep(.01, .06, light.b - light.r) * (1. - smoothstep(.10, .24, light.g - light.r));
  vec2 w = mat2(.94, .34, -.34, .94) * p;
  float chop = noise(w / vec2(760., 1300.) + vec2(uTime * .0053, uTime * .0011)) * .6 + noise(w / vec2(330., 620.) + vec2(uTime * .0112, -uTime * .0016) + .37) * .4 - .5;
  light = mix(light, vec3(dot(light, vec3(.2, .6, .2))) * vec3(.66, .98, 1.42), deep * .40);
  light += deep * vec3(.016, .026, .036) * smoothstep(.45, .06, -dir.z);
  light *= 1. + deep * chop * .7 * smoothstep(5200., 700., far);
  light = airlight(light, dir, far, mix(60000., 90000., uLight), air);
  light = mix(light, air * 1.1, smoothstep(mix(7000., 14000., uLight), mix(38000., 52000., uLight), far) * mix(.985, .9, uLight));
  // far off the sea is the mirror of the lowest sky: gray under the rain, gold only toward the sun
  light = mix(light, air * 1.02, (1. - uLight) * smoothstep(2200., 9000., far) * smoothstep(-.52, -.20, dir.x) * .85);
  return mix(light, air * .74, shower(dir, far) * .82);
}
`;

export const load = loadPlate("rock-islands", { shader, drift: [3.5, 2.8, 1.0] });
