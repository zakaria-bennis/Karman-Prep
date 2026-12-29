/* Wind: light, 2 m/s, to where the clouds go. Palms round a pool between two dunes: wind in their leaves and on the water (scripts/dev/palm-oasis-scene.py). */
import { DESERT } from "@/lib/places/deserts-kit";
import { loadPlate } from "@/lib/places/plate";

const shader = /* glsl */ `
${DESERT}
const float LEVEL = -3.8; // the top of the water, below the eye
// The map the drawing gives (depth.webp, blue): 0 water, a half land and trunks, 1 what wind moves
// 0 where a lantern stands, from its roof down to its foot. one: across, up, how far off in metres
float post(vec2 at, vec3 one) {
  vec2 m = (at - one.xy) * vec2(1., uPlate.y / uPlate.x) * 2. * uHalf * one.z;
  return max(smoothstep(.30, .55, abs(m.x)), max(smoothstep(-.40, -.70, m.y), smoothstep(1.75, 2.1, m.y)));
}
float leaf(vec2 at) {
  vec2 one = 1.2 / vec2(textureSize(uDepth, 0));
  float most = max(mask(at), max(max(mask(at + vec2(one.x, 0.)), mask(at - vec2(one.x, 0.))), max(mask(at + vec2(0., one.y)), mask(at - vec2(0., one.y)))));
  float still = 1.; // no lantern leans with the bush beside it
  still = min(still, post(at, vec3(0.0885, 0.6559, 53.5)));
  still = min(still, post(at, vec3(0.2069, 0.6314, 73.3)));
  still = min(still, post(at, vec3(0.3664, 0.6222, 103.1)));
  still = min(still, post(at, vec3(0.5358, 0.6106, 134.7)));
  still = min(still, post(at, vec3(0.7056, 0.6135, 135.9)));
  still = min(still, post(at, vec3(0.8701, 0.6171, 106.9)));
  return smoothstep(.62, .9, most) * mix(still, 1., uLight);
}
// how much of the picture around a point is open water: 0 on the shore, 1 well out on the pool, never a step between them
float open(vec2 at) {
  float sum = 0.;
  for (int i = 0; i < 9; i++) {
    float a = float(i) * 2.39996, r = .0042 * sqrt(float(i));
    sum += smoothstep(.36, .1, mask(at + vec2(cos(a), sin(a) * 1.6) * r));
  }
  return smoothstep(.45, 1., sum / 9.);
}
// One train of ripples, long metres from crest to crest, running at the speed water gives that length. No two trains go quite
// the same way, so what they make together never slides along as one sheet. Too fine for the picture out there: none
float train(vec2 p, float turn, float crest, float dot_) {
  float w = windward(), c = cos(turn), s = sin(turn);
  vec2 q = vec2(c * p.x * w + s * p.y, c * p.y - s * p.x * w); // x: the way they run
  q.x -= sqrt(1.56 * crest) * uTime;
  return (noise(vec2(q.x / crest * .25, q.y / crest * .11) + turn) - .5) * smoothstep(1., 3.2, crest / dot_);
}
float wet, ruffled, tilt; // for live(), further down
vec2 pool; // where on the water a point lies, in metres
vec2 stir(vec2 at, float far) {
  vec3 dir = look(at);
  wet = dir.z < -.004 ? open(at) : 0.;
  if (wet > 0.) { // the drawn water is a glass: every ripple on it is made here
    pool = dir.xy * (LEVEL / dir.z);
    float away = length(pool), dot_ = away * away / 3.8 / uSize.y * .61; // metres of water in one row of the screen
    // the breeze comes down in patches with frayed edges, which wander: a mirror here, ripples there
    vec2 drift = vec2(windward() * 1.1, -.6) * uTime;
    float patches = noise((pool - drift) * vec2(.0075, .011)) * .62 + noise((pool - drift * 1.2) * vec2(.031, .047) + .4) * .38;
    ruffled = smoothstep(.36, .66, patches);
    float fine = train(pool, -.55, .52, dot_) + train(pool, -1.35, .30, dot_) + train(pool, -.90, .17, dot_) * .9;
    float up = train(pool, -.95, 3.1, dot_) * mix(.8, .25, smoothstep(18., 45., away)) + train(pool, -.62, 1.7, dot_) * .9 + train(pool, -1.25, .95, dot_) * .9 + fine * .7;
    tilt = fine * mix(.12, 1., ruffled) * wet;
    float side = train(pool, -.45, 1.3, dot_);
    return at + vec2(side * .0035, up * .021) * mix(.22, 1.25, ruffled) * wet;
  }
  return mix(at, breeze(at, far, 260.), leaf(at) * min(1.3, 70. / far)); // the same sway looks smaller farther off
}
// The sky with its clouds as they stand just now. By day a cloud only pales the blue behind it: the strip's own tint, laid over a
// deep blue, would turn it green. In the evening it is the thin veil of stars() (sky.ts), high up in the last light
vec3 sky(float day, vec2 at) {
  if (day < .5) return stars(texture(uNight, at).rgb, at);
  vec3 own = texture(uSkyDay, at).rgb;
  float more = dot(passing(uCloudsDay, uStripDay, at) - .5, vec3(.3, .5, .2)) * 1.6;
  return more > 0. ? mix(own, vec3(.93, .94, .96), min(more / max(.94 - dot(own, vec3(.3, .5, .2)), .05), 1.)) : own * (1. + more * .6);
}
// A point on the skyline is part land, part sky, as the picture itself has it: the moving sky stops there in hard steps. So there
// the picture's own soft edge comes back, with what the clouds have changed since behind the part of it that is sky
vec3 rim(sampler2D still, float day, vec2 at, vec2 clear, float part) {
  return max(texture(still, at).rgb + part * (sky(day, clear) - texture(still, clear).rgb), 0.);
}
vec3 edged(vec3 light, vec2 at) {
  vec2 one = 1. / vec2(textureSize(uDepth, 0)), away = vec2(0.);
  float sum = 0.;
  for (int i = 0; i < 9; i++) {
    vec2 by = vec2(i % 3 - 1, i / 3 - 1);
    float is = skyAt(at + by * one);
    sum += is / 9.;
    away += by * is;
  }
  float edge = 1. - smoothstep(.55, 1., abs(sum * 2. - 1.));
  if (edge <= 0.) return light;
  vec2 clear = at + normalize(away + vec2(0., -.01)) * one * 4.;
  if (min(skyAt(clear), min(skyAt(clear + one), skyAt(clear - one))) < .99) return light; // among leaves there is no clear sky to measure
  vec3 a = rim(uDay, 1., at, clear, sum), b = rim(uNight, 0., at, clear, sum);
  return mix(light, mix(b * b * uTopNight, a * a * uTopDay, uLight), edge);
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float land = 1. - step(50000., far);
  if (uLight > 0. && skyAt(at) > 0.) {
    vec3 blue = sky(1., at);
    light = mix(light, blue * blue * uTopDay, skyAt(at) * uLight);
  }
  light = edged(light, at);
  if (wet > 0.) { // ripples too small to see one by one draw out what is mirrored, up and down
    float reach = wet * mix(.0012, .0085, ruffled) * smoothstep(6., 60., far);
    vec3 sum = light * 2.;
    for (int i = 0; i < 6; i++) {
      float k = float(i) - 2.5;
      vec2 by = vec2(at.x, at.y + k * reach * (.55 + .9 * noise(pool * vec2(.21, .37) + vec2(uTime * .11, float(i) * .37 - uTime * .07))));
      float ok = smoothstep(.36, .1, mask(by));
      vec3 a = texture(uDay, by).rgb, b = texture(uNight, by).rgb;
      sum += mix(light, mix(b * b * uTopNight, a * a * uTopDay, uLight), ok);
    }
    light = sum / 8.;
    // the same clouds go by in the water, wherever it is the sky that is mirrored
    vec3 back = look(at + vec2(0., tilt * .02));
    vec2 over = onPicture(vec3(back.xy, -back.z));
    if (over.y > .01 && min(skyAt(over), min(skyAt(over + vec2(.012, .02)), skyAt(over + vec2(-.012, .02)))) > .99) {
      vec3 a = max(texture(uDay, over).rgb, .04), b = max(texture(uNight, over).rgb, .04);
      vec3 was = mix(b * b, a * a, uLight), is = mix(sky(0., over), sky(1., over), uLight);
      light *= mix(vec3(1.), clamp(is * is / was, .5, 1.9), wet * .8);
    }
    light *= 1. + clamp(tilt * .42, -.2, .28) * smoothstep(90., 20., far); // each ripple turns a brighter or a darker side to us
    // water gives back a little less than the sky it mirrors, and hardly bluer
    float level = dot(light, vec3(.3, .5, .2)), blue = wet * uLight * smoothstep(0., .22, light.b - light.r);
    light.rg += blue * vec2(.24, .17) * (light.bb - light.rg);
    light *= 1. - .24 * wet * (1. - uLight) * smoothstep(.05, .20, level) * smoothstep(-.02, .06, light.b * 1.3 - light.r * .8);
  }
  light += uLight * vec3(.0245, .0250, .0255) * exp(-dot(light, vec3(.3, .5, .2)) * 9.); // words stand here: the deepest shade by day is opened a little
  vec2 p = ground(dir, smoothFar(at), .5);
  light *= 1. - land * shadows(p, 9.) * .24 * uLight * smoothstep(40., 160., far);
  light = desertAir(light, at, dir, 60000.);
  // still water shows a flame about half as bright as it is: never brighter than the lantern over it
  light *= 1. - .5 * wet * (1. - uLight) * smoothstep(.04, .30, light.r - light.b * 1.6);
  // the flames in the lanterns are never quite still, nor are their images in the water
  float flame = (1. - uLight) * smoothstep(.04, .30, light.r - light.b * 1.6) * smoothstep(.5, .55, at.y);
  light *= 1. + .09 * flame * sin(uTime * 5.3 + at.x * 41.) * sin(uTime * 2.9 + at.x * 23.);
  return light;
}
`;

export const load = loadPlate("palm-oasis", { shader, drift: [0.06, 0.06, 0.03] });
