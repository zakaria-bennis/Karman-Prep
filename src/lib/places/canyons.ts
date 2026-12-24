/** What the canyon places share in their shaders. `lifted` opens the deep shade by day, so that the glass the
 *  portal's words stand on never goes murky (measured by scripts/dev/place-stills.mjs); bright rock keeps its
 *  contrast, and evenings stay as dark as they are. */
export const SHADE = /* glsl */ `
vec3 lifted(vec3 light, float much) {
  return light * (1. + uLight * much * exp(-dot(light, vec3(.3, .55, .15)) / .07));
}
// for shade so deep that nothing is left in it to brighten: a little of the sky's light, as leaves let through
vec3 dappled(vec3 light, float much) {
  return light + uLight * much * vec3(.0185, .0200, .0165) * exp(-dot(light, vec3(.3, .55, .15)) / .05);
}
`;

/** Open, level water that is worked out anew for every picture: small waves run over it, each length at its own true
 *  speed, long ones past short ones, and what stands behind the water is mirrored in them. It replaces the water of the
 *  still where the mask says so. The place sets, before this text: `#define WIND vec2(x, y)` (where the wind goes, x to
 *  the right, y away from us; its length: metres a second). Needs a picture whose land and sky, seen from the water,
 *  are in it: the waterline well below its top. */
export const MIRROR = /* glsl */ `
vec3 seen(vec2 at) {
  vec3 a = vec3(0.), b = vec3(0.);
  if (uLight > 0.) a = texture(uDay, at).rgb;
  if (uLight < 1.) b = texture(uNight, at).rgb;
#ifdef CLOUDS_BY_DAY
  if (uLight > 0.) a = clouds(uCloudsDay, uSkyDay, uStripDay, a, at);
#endif
#ifdef CLOUDS_BY_NIGHT
  if (uLight < 1.) b = clouds(uCloudsNight, uSkyNight, uStripNight, b, at);
#endif
  return mix(b * b * uTopNight, a * a * uTopDay, uLight);
}
// the wind on the water round p: where it bends the crests (xy), how hard it blows there (z), how the waves come in groups (w)
vec4 breeze(vec2 p) {
  // it touches the water in patches that travel with it; between them it lies almost flat
  vec2 g = p - WIND * uTime * .6;
  float gust = .30 + 1.5 * smoothstep(.40, .68, noise(g / vec2(210., 150.)) * .65 + noise(g / vec2(83., 61.)) * .35);
  // no crest runs far: they come in groups, bend, and break off
  vec2 warp = vec2(noise(p / 47. + .2), noise(p / 53. + .7)) * 2.4 + vec2(noise(g / 17. + .5), noise(g / 19. + .1)) * 1.5;
  return vec4(warp, gust, .35 + 1.3 * noise(g / 29. + .33));
}
// how the water leans at p, and (z) how much of its roughness is too fine to be seen from here
vec3 leaning(vec2 p, float fine, vec4 breath) {
  vec2 s = vec2(0.), wind = normalize(WIND);
  float force = length(WIND), lost = 0.;
  for (int i = 0; i < 12; i++) {
    float n = float(i), l = .42 * pow(1.29, n) * (1. + .13 * sin(n * 7.1)); // metres from crest to crest: .4 to 7
    float much = .015 * force * (l < 1.2 ? breath.z : .5 + .5 * breath.z) * pow(l, -.22) * (l < 2. ? 1. : breath.w * 2. / l);
    float seenOf = smoothstep(.9, .28, fine / l);
    lost += much * much * .5 * (1. - seenOf);
    if (seenOf <= 0.) continue; // too short to be made out from here: only its roughness counts
    float turn = sin(n * 12.9898 + 1.7) * 1.05, k = 6.2832 / l;
    vec2 way = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * wind;
    s += way * much * seenOf * cos(k * dot(p + breath.xy * l * .5, way) - sqrt(9.81 * k) * uTime + n * 2.4);
  }
  return vec3(s, sqrt(lost));
}
// the light a level water shows at a place of the picture; deep: its own colour where one looks into it
vec3 mirrored(vec3 dir, vec3 deep, vec4 breath) {
  float t = uEye / max(-dir.z, .0012);
  vec2 p = dir.xy * t;
  vec3 l = leaning(p, t * t / uEye * uHalf * 1.6 / uPlate.x, breath);
  vec3 n = normalize(vec3(-l.xy, 1.));
  vec3 r = reflect(dir, n);
  float face = max(dot(-dir, n), 0.);
  float shine = .02 + .98 * pow(1. - clamp(face + l.z * .8, 0., 1.), 5.);
  // where it meets the land behind: a guess, corrected by how far that turns out to be
  float d = 900.;
  vec2 q = vec2(.5);
  vec3 up = normalize(vec3(r.xy, max(r.z, .002)));
  for (int i = 0; i < 3; i++) {
    q = clamp(onPicture(vec3(p, -uEye) + up * d), .003, .997);
    d = mix(d, clamp(far(q) - t, 2., 30000.), i < 1 ? 1. : .75);
  }
  // the waves too small to see draw it out, upward and downward; near us there are none, and one look is enough
  vec3 light = vec3(0.);
  float sum = 0.;
  int wide = l.z > .004 ? 1 : 0;
  for (int i = -wide; i <= wide; i++) {
    float o = float(i) * 1.4;
    vec3 v = normalize(vec3(r.xy, abs(r.z + o * l.z * 1.1) + .001));
    vec2 at = clamp(onPicture(vec3(p, -uEye) + v * d), .003, .997);
    // never the water itself: a ray that comes back to it met the underside of something, dark; not its bright rim
    float under = 1.;
    for (int j = 0; j < 5; j++) {
      if (mask(at) <= .45) break;
      at.y -= .011;
      under = .45;
    }
    if (under < 1.) at.y -= .016;
    float w = exp(-o * o * .35);
    light += seen(at) * w * under;
    sum += w;
  }
  return mix(deep, light / sum * .96, shine);
}
// near us looked at three times within a dot, or the edges of what is mirrored would be steps; far off it is a blur anyway
vec3 mirror(vec3 dir, vec3 deep) {
  float t = uEye / max(-dir.z, .0012);
  vec4 breath = breeze(dir.xy * t);
#ifndef SMALL
  vec3 x = dFdx(dir) * .33, y = dFdy(dir) * .33;
  if (t * t / uEye * uHalf * 1.6 / uPlate.x < 1.6)
    return (mirrored(dir + x * .5 + y, deep, breath) + mirrored(dir - x - y * .1, deep, breath) + mirrored(dir + x * .6 - y, deep, breath)) / 3.;
#endif
  return mirrored(dir, deep, breath);
}
`;
