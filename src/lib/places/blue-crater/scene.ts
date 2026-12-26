/* The acid lake in the crater of Ijen, Java, from its eastern rim, the volcano Raung behind it (scripts/dev/blue-crater-scene.py).
   Wind: light, 2 m/s, to the right, and slowly away from us. With it go the clouds, their shadows, the ripples, the steam that
   boils up at the sulphur on the left shore, and the thin steam that lies on the warm water. Rock and stones lie still. */
import { DESERT } from "@/lib/places/deserts-kit";
import { WATER } from "@/lib/places/lake/water";
import { loadPlate } from "@/lib/places/plate";

const shader =
  DESERT +
  WATER +
  /* glsl */ `
#ifdef SMALL
#define STEPS 10
#else
#define STEPS 18
#endif
const vec2 WIND = vec2(1.9, .55); // metres a second
const vec3 GREY = vec3(.3, .5, .2);
vec2 stir(vec2 at, float far) { return at + ripple(at, 5., .0035); }
// how thick the steam is at a place over the lake: it leaves the rocks at the vent in puffs, rises, leans over and thins out
float steam(vec3 p) {
  vec2 q = p.xy - vec2(-236., 498.);
  float s = dot(q, normalize(WIND)), aside = dot(q, vec2(-normalize(WIND).y, normalize(WIND).x));
  if (s < -40. || s > 430.) return 0.;
  float wide = 15. + .13 * max(s, 0.), high = 6. + 44. * (1. - exp(-max(s, 0.) / 120.));
  // the whole of it wavers as gusts come and go
  aside += (noise(vec2(s / 900. - uTime * .0024, .21)) - .5) * 95. * smoothstep(0., 200., s);
  float core = exp(-aside * aside / (wide * wide) - pow((p.z - high) / (wide * .72 + 5.), 2.));
  if (core < .03) return 0.;
  vec3 d = vec3(p.xy - WIND * uTime, p.z - 1.5 * uTime * exp(-max(s, 0.) / 160.));
  float puff = noise(d.xy / 420. + d.z * vec2(.0031, .0012)) * .46 + noise(vec2(d.x + d.y * .4, d.z * 1.25) / 260. + .37) * .30
    + noise((d.xz + d.y * vec2(.6, .3)) / 88. + .11) * .24;
  float gust = .62 + .76 * noise(vec2(s / 700. - uTime * .0027, .67));
  // the farther it has gone, the more of it has dried away, from its thin places on
  float dried = .30 * smoothstep(40., 380., s);
  return clamp((core * gust * 1.15 - (1. - puff) * .95 + .06 - dried) * 2.2, 0., 1.) * smoothstep(-40., 4., s) * smoothstep(430., 200., s);
}
// the light of the steam along one look, and how much it hides
vec4 plume(vec3 dir, float reaches) {
  // it all hangs between two upright planes and below 150 metres
  float start = max(max((150. - uEye) / min(dir.z, -.0005), 330.), 60.), end = min(reaches, 900.);
  float right = dir.x / dir.y;
  if (end <= start || right < -.72 || right > .75) return vec4(0.);
  float step_ = (end - start) / float(STEPS), hides = 0.;
  float t = start + step_ * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  vec3 sum = vec3(0.), sun = mix(normalize(vec3(-.5, 1., .16)), normalize(vec3(-.25, -.6, 1.)), uLight);
  vec3 lit = mix(vec3(.27, .185, .165), vec3(1.02, 1.0, .96), uLight), shade = mix(vec3(.105, .100, .125), vec3(.50, .55, .60), uLight);
  for (int i = 0; i < STEPS; i++) {
    vec3 p = vec3(0., 0., uEye) + dir * t;
    float much = steam(p) * smoothstep(0., 45., reaches - t);
    if (much > .002) {
      float before = steam(p + sun * 16.); // what stands between it and the sun
      float part = (1. - exp(-much * step_ * .040)) * (1. - hides);
      sum += mix(shade, lit, exp(-before * 3.2) * .85 + .08) * part;
      hides += part;
    }
    if (hides > .97) break;
    t += step_;
  }
  return vec4(sum, hides);
}
// thin steam lying on the water in torn patches, a few metres deep
float veil(vec3 dir, float reaches) {
  float all = 0.;
  for (int i = 0; i < 4; i++) {
    float high = 1. + 5. * float(i), t = (uEye - high) / max(-dir.z, .01);
    if (t > reaches) continue;
    vec2 p = dir.xy * t, d = p - WIND * uTime * (1. + .07 * float(i));
    float where = smoothstep(.47, .72, noise(d / 1500. + .43) * .7 + noise(d / 620. + .17) * .3);
    float torn = noise(d / 210. + float(i) * .03) * .55 + noise(d.yx / 74. + float(i) * .05) * .45;
    all += where * smoothstep(.40 + .04 * float(i), .80, torn) * .17;
  }
  return all;
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float share, water = mask(at), own = exact(at, share), slope = smoothFar(at);
  if (abs(slope - own) > own * .05) slope = own;
  float reaches = mix(slope, reach(at), step(.5, water));
  if (share > 0.) {
    light = alive(light, at, 5., .008);
    // by day the shadows of the clouds cross the crater
    vec2 p = dir.xy * reaches - WIND * 3. * uTime;
    float over = smoothstep(.50, .66, noise(p / 5200. + .30) * .7 + noise(p / 1700. + .12) * .3);
    light *= 1. - .30 * over * uLight * smoothstep(50000., 20000., reaches);
    vec3 glow = mix(vec3(.105, .088, .112), vec3(.40, .46, .54), uLight);
    light = mix(light, airlight(light, dir, reaches, mix(85000., 78000., uLight), glow), share);
    if (reaches < 1300.) {
      vec3 mist = mix(vec3(.135, .125, .150), vec3(.76, .82, .84), uLight);
      light = mix(light, mist, clamp(veil(dir, reaches), 0., .6) * smoothstep(100., 350., reaches) * smoothstep(1300., 1000., reaches));
    }
  } else reaches = FAR;
  vec4 cloud = plume(dir, reaches);
  return light * (1. - cloud.a) + cloud.rgb;
}
`;

export const load = loadPlate("blue-crater", { shader, drift: [3, 2.4, 1] });
