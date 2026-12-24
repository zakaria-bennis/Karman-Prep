/* What the woods share on the page: leaves in a light wind, sunlight that wanders over the ground, and shade opened
   far enough to read on. The pictures come from scripts/dev/woods-*.py. */
export const WOODS = /* glsl */ `
// only leaves and ferns move (the mask: scripts/dev/woods-leaves.py), never wood or stone
vec2 breeze(vec2 at, float much) {
  float gust = noise(vec2(uTime * .012, uTime * .004) + at * .3) - .5;
  return at + much * vec2(gust * .0034 + sin(uTime * .8 + at.x * 31. + at.y * 17.) * .00035,
                          sin(uTime * .7 + at.x * 43.) * .0003);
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
// the air of a damp wood. Sky and leaf alike: a dot between them is part of both, and would stand out as a speck
vec3 damp(vec3 light, vec3 dir, float far, vec3 night, vec3 day) {
  return airlight(light, dir, min(far, 160.), 9000., mix(night, day, uLight));
}
`;
