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
#define STEPS 20
#else
#define STEPS 30
#endif
const vec2 WIND = vec2(1.9, .55); // metres a second
const vec3 GREY = vec3(.3, .5, .2);
vec2 stir(vec2 at, float far) { return at + ripple(at, 5., .0035); }
// the noise through and through, not only on a sheet: from a sheet every puff would be a rod
float cloudy(vec3 p, float size) {
  float z = p.z / (size * .13), layer = floor(z), t = smoothstep(0., 1., z - layer);
  return mix(noise(p.xy / size + layer * vec2(.379, .617)), noise(p.xy / size + (layer + 1.) * vec2(.379, .617)), t);
}
// how thick the steam is at a place over the lake: it leaves the rocks at the vent in puffs, rises, leans over and thins out
float steam(vec3 p) {
  vec2 q = p.xy - vec2(-250., 492.), to = normalize(WIND);
  float s = dot(q, to), aside = dot(q, vec2(-to.y, to.x));
  if (s < -30. || s > 520.) return 0.;
  float past = max(s, 0.), wide = 22. + .24 * past, high = 9. + 82. * (1. - exp(-past / 58.));
  // the whole of it wavers as gusts come and go
  aside += (noise(vec2(s / 900. - uTime * .0024, .21)) - .5) * 80. * smoothstep(0., 200., s);
  float core = 1. - length(vec2(aside / wide, (p.z - high) / (wide * .62 + 5.))) * .62;
  if (core < .05) return 0.;
  // puffs in puffs, carried along, each turning over slowly as it goes
  vec3 d = vec3(p.xy - WIND * uTime, p.z - high - .75 * uTime); // along the plume's own slope, and all of it at one speed, or it is drawn out into threads
  float turn = uTime * .0045;
  float big = cloudy(d + vec3(turn * 60., 0., 0.), 300.), mid = cloudy(d.yzx + vec3(turn * 45., 0., 90.), 125.);
  float fine = noise(vec2(d.x + d.y * .7, d.z * 1.3 + d.x * .2) / 47. + vec2(turn * 2., .11));
  float puff = big * .46 + mid * .35 + fine * .19, gust = noise(vec2(s / 620. - uTime * .0031, .67)) - .5;
  // the farther it has gone, the more of it has dried away, from its thin places on
  float left = core * 1.05 + (puff - .5) * 1.8 + gust * .3 - .46 - .30 * smoothstep(30., 460., s) + .22 * exp(-past / 45.);
  return smoothstep(-.16, 1.05, left) * smoothstep(-30., 6., s) * smoothstep(520., 260., s);
}
// the light of the steam along one look, and how much it hides
vec4 plume(vec3 dir, float reaches) {
  // it all hangs between two upright planes and below 132 metres
  float start = max(max((132. - uEye) / min(dir.z, -.0005), 330.), 60.), end = min(reaches, 900.);
  float right = dir.x / dir.y;
  if (end <= start || right < -.72 || right > .75) return vec4(0.);
  float step_ = (end - start) / float(STEPS), hides = 0.;
  float t = start + step_ * (.3 + .4 * sensor(gl_FragCoord.xy + fract(uTime) * 91.).x);
  vec3 sum = vec3(0.), sun = mix(normalize(vec3(-.5, 1., .16)), normalize(vec3(-.25, -.6, 1.)), uLight);
  vec3 lit = mix(vec3(.262, .240, .236), vec3(1.02, 1.0, .96), uLight), shade = mix(vec3(.140, .145, .162), vec3(.50, .55, .60), uLight);
  for (int i = 0; i < STEPS; i++) {
    vec3 p = vec3(0., 0., uEye) + dir * t;
    float much = steam(p) * smoothstep(0., 20., reaches - t);
    if (much > .002) {
      float before = steam(p + sun * 16.); // what stands between it and the sun
      float part = (1. - exp(-much * step_ * mix(.030, .013, smoothstep(500., 680., p.y)))) * (1. - hides);
      sum += mix(shade, lit, exp(-before * 1.9) * .80 + .12) * part;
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
// the sky as it is by now at a place in the picture
vec3 heaven(vec2 at) {
  vec3 a = clouds(uCloudsDay, uSkyDay, uStripDay, texture(uDay, at).rgb, at), b = clouds(uCloudsNight, uSkyNight, uStripNight, texture(uNight, at).rgb, at);
  return mix(b * b * uTopNight, a * a * uTopDay, uLight);
}
// the clouds are gold where the sun went down, behind Raung, and what sails out of its light turns to rose and gray; the glow itself stays
vec3 ember(vec3 light, vec3 dir) {
  float right = degrees(atan(dir.x, dir.y)) + 26., up = degrees(asin(dir.z)), level = dot(light, GREY);
  light = mix(light, level * vec3(1.16, .95, .98), smoothstep(1.06, 1.5, light.r / max(level, 1e-4)) * (1. - exp(-right * right / 1500.)) * .5);
  vec3 low = vec3(.45, .243, .104) * exp(-right * right / 330. - (up - 1.) * (up - 1.) / 11.) + vec3(.19, .115, .105) * exp(-right * right / 1500. - (up + .5) * (up + .5) / 7.);
  return light + max(low - light, 0.) * .8;
}
// behind the gap the damp of the night still lies in the valley, thin toward its top, and goes with the wind
vec3 valley(vec3 light, vec2 at, vec3 glow) {
  float torn = noise(vec2(at.x * 1.1 - uTime * .0011, at.y * 2.3)) * .6 + noise(vec2(at.x * 3.1 - uTime * .0016, at.y * 6. + .4)) * .4 - .5;
  return mix(light, glow * mix(.95, 1.04, uLight), .90 * smoothstep(.34, .48, at.y + .11 * torn));
}
vec3 live(vec3 light, vec2 at, vec3 dir, float far) {
  float share, water = mask(at), own = exact(at, share), slope = smoothFar(at);
  if (own > 5000. && share > 0. && share < .9) { // a far ridge has a clean top: what lies beside it is the sky right above
    light = heaven(at - vec2(0., 4. / uPlate.y));
    share = 0.;
  } else if (own > 5000. && share > 0. && skyAt(at - vec2(0., 4. / uPlate.y)) > .1) light = heaven(at + vec2(0., 7. / uPlate.y));
  if (abs(slope - own) > own * .05) slope = own;
  float reaches = mix(slope, reach(at), step(.5, water));
  vec3 glow = mix(mix(vec3(.092, .094, .115), vec3(.150, .112, .108), exp(-pow(degrees(atan(dir.x, dir.y)) + 26., 2.) / 420.)), vec3(.49, .495, .555), uLight);
  if (share > 0.) {
    light = mix(light, alive(light, at, 4., .005), .55);
    // by day the shadows of the clouds cross the crater
    vec2 p = dir.xy * reaches - WIND * 3. * uTime;
    float over = smoothstep(.50, .66, noise(p / 5200. + .30) * .7 + noise(p / 1700. + .12) * .3);
    light *= 1. - .30 * over * uLight * smoothstep(50000., 20000., reaches);
    // a point on the rim of a wall is part wall, part what lies far behind it: it gets most of that air
    float behind = reaches, clear = mix(70000., 52000., uLight);
    for (int i = 0; i < 4 && water < .01 && own < 5000.; i++) {
      float d = texture(uDepth, at + vec2(ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1))[i]) * 1.1 / vec2(textureSize(uDepth, 0))).r;
      behind = max(behind, NEAR * exp(min(d, .975) * log(FAR / NEAR)));
    }
    vec3 aired = airlight(light, dir, reaches, clear, glow);
    if (behind > reaches * 1.6) aired = mix(aired, airlight(light, dir, behind, clear, glow), .9);
    light = mix(light, aired, share);
    light = mix(light, valley(light, at, glow), share * smoothstep(1180., 1330., reaches));
    if (reaches < 1300.) {
      vec3 mist = mix(vec3(.135, .125, .150), vec3(.76, .82, .84), uLight);
      light = mix(light, mist, clamp(veil(dir, reaches), 0., .6) * smoothstep(100., 350., reaches) * smoothstep(1300., 1000., reaches));
    }
  } else reaches = FAR;
  if (uLight < 1. && share < 1.) light = mix(light, mix(ember(light, dir), light, uLight), 1. - share);
  // the far ridge meets the sky softly, not in the steps of the kept distances
  vec2 dot_ = 1. / vec2(textureSize(uDepth, 0)), under = at + vec2(0., 9. / uPlate.y);
  float ground_ = texture(uDepth, under).r, sum = 0.;
  if (ground_ > .76 && ground_ < .98) {
    for (int i = 0; i < 9; i++) sum += skyAt(at + dot_ * 1.7 * vec2(i % 3 - 1, i / 3 - 1)) / 9.;
    if (sum > 0. && sum < 1.) {
      vec3 ridge = airlight(heaven(under), dir, NEAR * exp(ground_ * log(FAR / NEAR)), mix(70000., 52000., uLight), glow);
      ridge = valley(ridge, at, glow);
      vec3 above = heaven(at - vec2(0., 9. / uPlate.y));
      light = mix(ridge, mix(ember(above, dir), above, uLight), smoothstep(.1, .9, sum));
    }
  }
  if (water > 0. && uLight < 1.) {
    // milky water throws back the light of the whole sky long after sunset: turquoise of its own, lightest at the far end and under the glow
    float level = dot(light, GREY), lamp = smoothstep(.85, 1.15, light.r / max(light.b, 1e-4)), open = smoothstep(.030, .085, level) * (1. - lamp), right = degrees(atan(dir.x, dir.y));
    vec3 milk = texture(uDay, at).rgb;
    milk *= milk;
    float swirl = clamp(dot(milk, GREY) / .42, .75, 1.3), ahead = smoothstep(.50, .19, -dir.z), side = exp(-(right + 14.) * (right + 14.) / 900.);
    vec3 own = vec3(.036, .103, .111) * swirl * (.66 + .52 * ahead + .30 * side * ahead) * mix(.62, 1., open);
    own += vec3(.066, .030, .017) * ahead * exp(-(right + 20.) * (right + 20.) / 420.) * mix(.5, 1., open); // the gold and rose it drinks from the glow
    // over it the sky as it is by now, each cloud under itself, blurred by the ripples and going with them
    float crest = rippled(dir.xy * reaches, reaches);
    vec3 sky = vec3(0.);
    for (int i = 0; i < 7; i++) {
      vec2 q = onPicture(vec3(dir.xy, -dir.z * (.72 + .09 * float(i) + .05 * crest)));
      float over = max(.012 - q.y, 0.); // above the picture the sky only goes on, calm and blue
      q = vec2(clamp(q.x + .018 * (float(i & 1) - .5), .01, .99), clamp(q.y, .012, .28));
      vec3 plain = texture(uSkyNight, q).rgb; // a cloud that only touches the picture's top would be drawn down the whole lake
      sky += mix(ember(mix(heaven(q), plain * plain * uTopNight, smoothstep(.0, .025, over)), normalize(look(q))), vec3(.098, .128, .165), smoothstep(.0, .30, over)) / 7.;
    }
    float bends = pow(1. - max(-dir.z, 0.), 5.) * .92 + .05;
    vec3 lake = own * (1. - bends * .7) + sky * bends * mix(.12, 1., open) * 1.95;
    lake += light * vec3(.42, .22, .10) * lamp; // and the lit slope over it, faintly
    lake *= 1. + .07 * crest;
    light = mix(light, mix(lake, light, uLight), water);
  }
  if (water > 0. && uLight > 0.) { // the steam throws a soft shade on the lake
    vec3 w = vec3(dir.xy * reaches, 0.), sun = vec3(-.42, -.50, 1.);
    float over = steam(w + sun * 14.) + steam(w + sun * 32.) + steam(w + sun * 54.);
    light *= 1. - .30 * uLight * water * (1. - exp(-over * .8));
  }
  vec4 cloud = plume(dir, reaches);
  return light * (1. - cloud.a) + cloud.rgb;
}
`;

export const load = loadPlate("blue-crater", { shader, drift: [3, 2.4, 1] });
