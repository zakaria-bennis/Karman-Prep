/* The Na Pali coast of Kauai from a low aeroplane over the sea: a bright afternoon, and the lilac minutes after the sun has
 * gone behind us (scripts/dev/folded-cliffs-scene.py).
 * The wind: the trade wind, gentle, 5 m/s, from the right to the left; clouds, their shadows and the sea's rough patches go
 * with it. The swell: long, 90 m, one wave every 7.6 seconds, on its way to the cliffs, where it breaks. */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  /* glsl */ `
vec2 sea(vec3 dir) { return dir.xy / max(-dir.z, .003) * uEye; }
// waves of one length on their way to the shore, which lies to the right and ahead; long ones go faster
float wave(vec2 p, vec2 way, float k, float bend) {
  return sin(dot(p, way) * k - sqrt(9.81 * k) * uTime + noise(p / 1400. + bend) * 11.);
}
vec2 stir(vec2 at, float far) {
  float water = mask(at);
  if (water < .02) return at;
  vec2 p = sea(normalize(look(at)));
  float a = wave(p, vec2(.80, .60), .070, .0), b = wave(p, vec2(.93, .36), .165, .4);
  vec2 off = vec2(b * .3 - a * .2, a * .7 + b * .4) * .0011 * min(500. / max(length(p), 200.), 1.);
  return at + off * water * mask(at + off * 2.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float water = mask(at), grey = dot(light, vec3(.2126, .7152, .0722));
  // the last of the sea is as far as the page can measure: it is no sky, and gets its air with the rest
  if (isSky(far) > .5 && water < .5) return mix(light, vec3(grey), mix(.40, .16, uLight));
  if (water > .01) {
    vec2 p = sea(dir);
    float away = length(p), white = smoothstep(.20, .60, grey / mix(.20, .75, uLight));
    // each set of the swell throws up its foam and lets it thin again, now here and now there along the shore
    float wash = .5 + .5 * sin(uTime * .827 - dot(p, vec2(.80, .60)) * .070 + noise(p / 520.) * 12.);
    light *= 1. - water * white * .46 * wash;
    float a = wave(p, vec2(.80, .60), .070, .0) * smoothstep(3800., 900., away);
    float b = wave(p, vec2(.93, .36), .165, .4) * smoothstep(1900., 500., away);
    float c = wave(p, vec2(.55, .83), .33, .7) * smoothstep(1000., 300., away);
    float rough = .4 + 1.2 * noise(p / vec2(900., 520.) - vec2(DOWNWIND * uTime * .0052, 0.));
    light *= 1. + water * (1. - white) * (a * .060 + b * .055 + c * .045) * rough * mix(2.1, 1., uLight);
    float fine = noise(vec2(p.x / 31. - DOWNWIND * uTime * .10, p.y / 52.)) + noise(vec2(p.x / 17. + p.y / 40. - DOWNWIND * uTime * .15, p.y / 38. + .4)) - 1.;
    light *= 1. + water * (1. - white) * fine * mix(.72, .34, uLight) * rough * smoothstep(2600., 500., away);
    // breezes run over it in broad dark patches
    light *= 1. + water * (noise(p / vec2(2100., 1100.) - vec2(DOWNWIND * uTime * .0024, 0.)) - .5) * mix(.62, .36, uLight);
  }
  // the shadows of the trade wind's clouds climb over the folds
  light *= mix(1., mix(.55, 1., cloudShade(dir, far, 3400.)), uLight * smoothstep(300., 900., far));
  // the camera's colours are strong ones: velvet, not lawn
  float leaf = clamp((light.g - max(light.r, light.b)) / max(light.g, .001) * 2.5, 0., 1.) * (1. - water);
  grey = dot(light, vec3(.2126, .7152, .0722));
  light = mix(light, vec3(grey) * mix(vec3(1.), vec3(1.08, 1., .84), leaf), mix(.46, .30, uLight) + leaf * .24 * uLight + water * .10 * uLight);
  // sea air between the folds: each one paler than the one before it
  vec3 air = mix(vec3(.128, .106, .132), vec3(.56, .63, .72), uLight);
  return airlight(light, dir, min(far, 34000.), mix(30000., 48000., uLight), air);
}
`;

export const load = loadPlate("folded-cliffs", { shader, drift: [8, 6, 2.5] });
