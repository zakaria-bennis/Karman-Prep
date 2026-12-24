/* A round bay on the Sonoma coast under scanned sea cliffs, from a clifftop in flower: noon, and the minutes before
 * sunrise (scripts/dev/coast-scene.py).
 * The wind: gentle, 4 m/s, off the sea, from the right to the left; clouds, their shadows, waves and flowers go with it.
 * The swell: waves of 11 to 38 m, each at its own real speed; one washes the rocks every 9 seconds. */
import { HEIGHTS } from "@/lib/places/heights";
import { loadPlate } from "@/lib/places/plate";

const shader =
  HEIGHTS +
  /* glsl */ `
// where on the water a point of the picture lies, in metres
vec2 sea(vec3 dir) { return dir.xy / max(-dir.z, .01) * uEye; }
// one length of wave on its way to the rocks: k, how many of them to a metre times 2 pi; long ones go faster
float wave(vec2 p, vec2 way, float k, float bend) {
  return sin(dot(p, way) * k - sqrt(9.81 * k) * uTime + noise(p / 310. + bend) * 9.);
}
vec2 stir(vec2 at, float far) {
  float water = mask(at);
  // flowers and grass at our feet: a gust leans them over, and inside it each stem nods in its own time
  float near = smoothstep(18., 5., far) * (1. - water);
  float gust = noise(vec2(at.x * .30 - DOWNWIND * uTime * .023, .3 + uTime * .004)) - .40;
  float nod = sin(uTime * 7.2 + at.x * 83. + at.y * 31.) * .28 + sin(uTime * 4.6 + at.x * 37. - at.y * 53.) * .42;
  vec2 lean = near * vec2(DOWNWIND * (gust * .0062 + nod * .0011 * (.35 + max(gust, 0.) * 2.4)), abs(gust) * .0010);
  if (water < .02) return at + lean;
  vec3 dir = normalize(look(at));
  vec2 p = sea(dir);
  float close = 60. / max(length(p), 60.);
  float a = wave(p, vec2(-.90, .43), .165, .0), b = wave(p, vec2(-.78, .62), .29, .37);
  vec2 off = vec2(b * .35 - a * .3, a * .8 + b * .5) * .0019 * close;
  return at + lean + off * water * mask(at + off * 2.);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  if (isSky(far) > .5 || far > 6000.) {
    // the red under the clouds is the sun's own, but not so loud
    return mix(light, vec3(dot(light, vec3(.3, .6, .1))), mix(.34, .10, uLight)) * mix(1.25, 1., uLight);
  } // no land is so far: only the last points of the sky, along its edge
  float water = mask(at);
  vec2 ground = dir.xy * far;
  // the hill behind: grazed here and rank there, and the shadows of the clouds sail over it
  float hill = (1. - water) * smoothstep(150., 420., far);
  float patches = noise(ground / vec2(900., 1700.) + .21) * .55 + noise(ground / vec2(310., 520.) + .6) * .45 - .5;
  light *= 1. + hill * patches * vec3(.85, .55, .60);
  float grey = dot(light, vec3(.2126, .7152, .0722));
  light = mix(light, vec3(grey), hill * mix(.10, .26, uLight));
  light *= mix(1., mix(.58, 1., cloudShade(dir, far, 1500.)), uLight * (1. - water) * smoothstep(40., 200., far));
  if (water > .01) {
    vec2 p = sea(dir);
    float away = length(p), white = smoothstep(.30, .75, min(light.r, light.g) / max(light.b, .001)) * smoothstep(.02, .10, light.r);
    // what the rocks throw back thins until the next wave comes in, and that is never at one time along the shore
    float wash = .5 + .5 * sin(uTime * .698 + noise(p / 170.) * 14.);
    light *= 1. - water * white * .42 * wash;
    float a = wave(p, vec2(-.90, .43), .165, .0) * smoothstep(900., 250., away);
    float b = wave(p, vec2(-.78, .62), .29, .37) * smoothstep(500., 140., away);
    float c = wave(p, vec2(-.98, .20), .57, .71) * smoothstep(260., 70., away);
    float rough = .4 + 1.2 * noise(p / vec2(260., 140.) - vec2(DOWNWIND * uTime * .012, 0.));
    light *= 1. + water * (1. - white) * (a * .055 + b * .050 + c * .040) * rough;
    // and the small ones the wind makes, a metre or two long, that give the sea its grain: two sets of them, crossing
    vec2 w = mat2(.90, -.43, .43, .90) * p, v = mat2(.62, -.78, .78, .62) * p;
    float fine = noise(vec2(w.x / 6. - DOWNWIND * uTime * .32, w.y / 11.)) + noise(vec2(v.x / 4.4 - DOWNWIND * uTime * .38, v.y / 8. + .4)) - 1.;
    float finer = noise(vec2(w.x / 2.3 - DOWNWIND * uTime * .58, w.y / 3.6)) - .5;
    light *= 1. + water * (1. - white) * rough * (fine * .62 * smoothstep(560., 160., away) + finer * .6 * smoothstep(260., 90., away)) * mix(1.3, 1., uLight);
    // breaths of wind darken the water as they cross it
    light *= 1. + water * (noise(p / vec2(420., 170.) - vec2(DOWNWIND * uTime * .0095, 0.)) - .5) * .30;
  }
  // before sunrise the land has only the sky to light it: opened a little, or it is a black board
  light *= mix(2.1 - .5 * water, 1., uLight);
  // the camera's full colours would make these flowers neon
  float warm = smoothstep(.45, .85, (light.r - light.b) / (light.r + light.b + .001)) * smoothstep(30., 12., far);
  float calm = mix(.40, mix(.34, .30, water), uLight);
  light = mix(light, vec3(dot(light, vec3(.3, .6, .1))), max(calm, warm * .42));
  float sun = exp(-pow((dir.x / dir.y - .36) / .34, 2.));
  vec3 night = mix(vec3(.075, .060, .078), vec3(.34, .17, .10), sun);
  return airlight(light, dir, min(far, 12000.), mix(26000., 30000., uLight), mix(night, vec3(.60, .71, .80), uLight));
}
`;

export const load = loadPlate("coast", { shader, drift: [0.022, 0.016, 0.01] });
