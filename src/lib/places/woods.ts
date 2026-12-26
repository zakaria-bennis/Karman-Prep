/* What the woods share on the page: leaves in a light wind, sunlight that wanders over the ground, and shade opened
   far enough to read on. The pictures come from scripts/dev/woods-*.py. */
export const WOODS = /* glsl */ `
// only leaves and ferns move (the mask: scripts/dev/woods-leaves.py), never wood or stone. A breath of wind comes through
// from the left, and each spray answers it in its own time
vec2 breeze(vec2 at, float much) {
  float gust = noise(vec2(uTime * .012, uTime * .004) + at * .3) - .5;
  float breath = smoothstep(.30, .70, noise(vec2(at.x * .5 - uTime * .011, at.y * .3 + uTime * .002)));
  // long slow waves: a whole spray goes together, and nothing in it is bent out of shape
  return at + much * (vec2(gust * .0034, 0.) + (.35 + breath) * vec2(
    sin(uTime * .95 + at.x * 23. + at.y * 14.) * .00080 + sin(uTime * .57 - at.x * 11. + at.y * 19.) * .00090,
    sin(uTime * .80 + at.x * 27. - at.y * 9.) * .00075));
}
// the crowns move in the sun, so its patches on the ground wander, slowly; most where it is bright
vec3 wander(vec3 light, vec2 at, vec3 dir, float top, float much) {
  float down = -dir.z / max(dir.y, .01);
  vec2 spot = dir.xy * min(uEye / max(down, .03), 60.) / 60.;
  float patches = noise(spot * .9 + vec2(uTime * .0019, uTime * .0008)) - .5
                + (noise(spot * 2.6 - vec2(uTime * .0031, uTime * .0012)) - .5) * .5;
  float bright = smoothstep(.02, .22, dot(light, vec3(.33)) / mix(.10, 1., uLight));
  return light * (1. + patches * smoothstep(top, top + .14, at.y) * mix(.36, 1., bright) * much);
}
// by day the deepest shade is opened a little, as one does with a photograph: small gray words stand on it
vec3 opened(vec3 light, float much) {
  return light * (1. + much * exp(-dot(light, vec3(.2126, .7152, .0722)) / .05) * uLight);
}
// what the sun leaves in a lens when it stands just outside the picture: a wide soft glow from its side
vec3 glare(vec3 light, vec2 at, vec2 sun, vec3 colour) {
  float d = length((at - sun) * vec2(1.6, 1.));
  return light + colour * (.75 * exp(-d * d * 5.) + .25 * exp(-d * 2.2)) * uLight;
}
// sunlit leaves and grass, and red bark, are strong in colour already: held a little below what they arrive with, or the
// shared camera turns them to neon. 1 leaves them alone
vec3 calm(vec3 light, float leaf, float rest) {
  float lush = smoothstep(0., .3, 1. - max(light.r * .95, light.b) / max(light.g, .0001));
  return mix(vec3(dot(light, vec3(.2126, .7152, .0722))), light, mix(rest, leaf, lush));
}
float chance(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
// sunlight in the air, falling away from the sun (or the moon) at a place outside the picture: leaves move above, so the
// beams swell, thin and cross over, and never stand still. "deep": 0 near the eye, 1 where there is air to light
float beams(vec2 at, vec2 sun) {
  vec2 d = (at - sun) * vec2(1.6, 1.);
  float a = atan(d.x, d.y);
  float s = noise(vec2(a * .90 + uTime * .0016, uTime * .0035)) * .6 + noise(vec2(a * 2.6 - uTime * .0024, .4 - uTime * .0052)) * .4;
  return smoothstep(.40, .66, s) * exp(-length(d) * .8);
}
// mist that wanders between the trunks: thin sheets, each at its own distance, all going one way with the wind
float wandering(vec3 dir, float far) {
  float sum = 0.;
  for (int i = 0; i < 4; i++) {
    float away = 9. * pow(1.9, float(i));
    vec2 p = vec2(dir.x * away / 26. - uTime * .0042, (uEye + dir.z * away) / 15. + float(i) * .23 + uTime * .0008);
    float n = noise(p) * .65 + noise(p * 2.7 + vec2(uTime * -.0030, .2)) * .35;
    sum += smoothstep(.44, .72, n) * smoothstep(away * .8, away * 1.25, far) * exp(-max(uEye + dir.z * away, 0.) / 5.);
  }
  return sum * .25;
}
// dust and small seeds, turning slowly where the light falls
float motes(vec2 at, float far) {
  float sum = 0.;
  for (int i = 0; i < 3; i++) {
    float n = float(i), many = 7. + 5. * n;
    if (far < 2.5 + 2.5 * n) continue;
    vec2 q = at * vec2(uPlate.x / uPlate.y, 1.) * many + vec2(-uTime * .020, uTime * (.012 - .008 * n)) + n * 7.3;
    vec2 cell = floor(q);
    float k = chance(cell.x + cell.y * 57. + n * 131.);
    if (k > .36) continue;
    vec2 c = fract(q) - .5 - vec2(chance(k * 7.1) - .5, chance(k * 3.7) - .5) * .5;
    c -= .13 * vec2(sin(uTime * .31 * (.6 + k) + k * 60.), cos(uTime * .23 * (.8 + k) + k * 90.));
    float glint = .55 + .45 * sin(uTime * (.5 + k) + k * 80.);
    sum += glint * exp(-dot(c, c) / (many * many) * mix(260000., 520000., chance(k * 11.)));
  }
  return sum;
}
// rain: thin streaks, too fast to follow (7 to 9 m a second), long near the eye and a fine haze far off. "lit": what the sky
// gives them; "slant": metres sideways for each metre down; "many": 1 is steady rain
vec3 rain(vec3 light, vec2 at, float far, vec3 lit, float slant, float many) {
  float wide = uPlate.x / uPlate.y;
  for (int i = 0; i < 4; i++) {
    float n = float(i), away = 2.6 * pow(1.9, n);
    if (far < away) continue;
    float tall = 2. * away * uHalf / wide; // metres from top to bottom, at that distance
    vec2 q = vec2((at.x - .5) * wide + (at.y - .5) * slant, at.y) * tall;
    float lane = .085 * (1. + .35 * n), column = floor(q.x / lane), h = chance(column + n * 71.);
    float apart = 2.4 / many, y = q.y / apart - uTime * (7. + 2. * h) / apart + h * 31.;
    float k = chance(column * 1.3 + floor(y) * 7.7 + n * 17.);
    float along = fract(y) * apart, trail = .13 + .06 * k; // what a drop covers while the shutter is open
    float across = (fract(q.x / lane) - .5 - (k - .5) * .7) * lane;
    float thin = max(.0011, .55 * tall / uSize.y); // never thinner than a dot of the screen: fainter instead
    float streak = exp(-across * across / (thin * thin)) * smoothstep(0., .03, along) * (1. - smoothstep(trail - .03, trail, along));
    light += lit * streak * .0011 / thin * step(.35, k) * (.25 + 1.5 * chance(k * 23.)); // no two drops catch the sky alike
  }
  return light;
}
// fog that thickens with distance: "clear" is how many metres away two thirds of a thing are gone in it
vec3 veil(vec3 light, float far, float clear, vec3 colour) {
  return mix(colour, light, exp(-far / clear));
}
// what comes down from the trees, a few at a time: petals or leaves, turning over and swaying as they fall. "big": in
// metres; "often": how many of the places for one are taken; "pace": metres in a second
vec3 falling(vec3 light, vec2 at, float far, vec3 colour, vec3 other, float big, float often, float pace) {
  float swing = uTime * (.4 + 1.9 * pace); // what sinks faster turns faster
  for (int i = 0; i < 4; i++) {
    float n = float(i), away = 7.5 * pow(1.5, n); // none close by: a leaf that fills twenty points looks drawn
    if (far < away) continue;
    float tall = 2. * away * uHalf * uPlate.y / uPlate.x, many = 2.6 + 1.9 * n;
    vec2 q = at * vec2(uPlate.x / uPlate.y, 1.) * many + n * 3.7;
    float row = floor(q.x), h = chance(row + n * 37.);
    q.y -= uTime * pace * (.8 + .4 * h) / tall * many + h * 17.;
    float k = chance(row * 1.7 + floor(q.y) * 3.1 + n * 11.);
    if (k > often) continue;
    k /= often;
    vec2 c = vec2(fract(q.x) - .5 - (k - .5) * .5 - .15 * sin(swing * (.5 + .4 * k) + k * 40.),
                  fract(q.y) - .5 - (chance(k * 5.3) - .5) * .5);
    float a = k * 40. + swing * (.25 + .5 * h) * (k > .5 ? 1. : -1.) + .5 * sin(swing * .9 + k * 30.);
    float flat_ = .30 + .70 * abs(cos(swing * (.6 + .5 * h) + k * 20.));
    c = mat2(cos(a), sin(a), -sin(a), cos(a)) * c * tall / many / big;
    c.x /= flat_;
    float edge = clamp(2. * tall / uSize.y / big, .08, .9);
    // pointed at both ends, folded along the middle: one half in the light, one turned from it
    vec2 u = c * vec2(2.9 + 1.6 * chance(k * 3.1), 2.);
    float cover = 1. - smoothstep(1. - edge, 1. + edge, abs(u.x) / max(1. - u.y * u.y, .04) + max(abs(u.y) - .9, 0.) * 4.);
    float fold = 1. + .26 * smoothstep(-.12, .12, u.x) - .20 * smoothstep(.12, .0, abs(u.x));
    light = mix(light, mix(colour, other, chance(k * 9.7)) * (.5 + .55 * flat_) * fold, cover * .95);
  }
  return light;
}
// the air of a damp wood. Sky and leaf alike: a dot between them is part of both, and would stand out as a speck
vec3 damp(vec3 light, vec3 dir, float far, vec3 night, vec3 day) {
  return airlight(light, dir, min(far, 160.), 9000., mix(night, day, uLight));
}
`;
