/*
 * What lives in the Heights places (scripts/dev/heights-kit.py), in the graphics card's own language: each place's
 * shader puts these together. `at` is a place in the picture, `dir` where it looks, `far` how far off it is.
 */
export const HEIGHTS = /* glsl */ `
float isSky(float far) { return step(55000., far); }
/** The photographed sky breathes sideways, too slowly to catch; the land's own edge stays put. */
vec2 skyDrift(vec2 at, float size) {
  float open = smoothstep(.975, .999, texture(uDepth, at).g);
  return vec2(sin(uTime * .0071) + .5 * sin(uTime * .0173 + 1.), .25 * sin(uTime * .0113)) * open * size;
}
/** Wind in what grows close by: slow gusts that cross the picture, and a small quick shiver inside them. */
vec2 wind(vec2 at, float far, float reach, float size) {
  float near = smoothstep(reach, reach * .2, far) * smoothstep(.5, .75, at.y);
  float gust = noise(vec2(at.x * .35 - uTime * .021, .3 + uTime * .0035)) - .42;
  float lean = noise(at * vec2(1.1, 2.3) + vec2(-uTime * .043, uTime * .009)) - .5;
  float shiver = sin(uTime * 2.1 + at.x * 230. + at.y * 90.) * .10;
  return near * size * vec2(gust * .8 + lean * .6 + shiver * max(gust, 0.), lean * .22);
}
/** Shadows of clouds crossing the land: 1 in the sun. */
float cloudShade(vec3 dir, float far, float wide) {
  vec2 p = dir.xy * far / wide;
  float v = noise(p + vec2(uTime * .0016, uTime * .0005)) * .7 + noise(p * 2.6 + vec2(uTime * .0029, 0.)) * .3;
  return 1. - smoothstep(.50, .66, v) * (1. - isSky(far));
}
/** Mist that lies in the low ground, seen along the line of sight: how much of it hides the view.
 *  low: metres below the eye where it ends; soft: how gently; thick: how much of it, a metre. */
float valleyMist(vec3 dir, float far, float start, float low, float soft, float thick, float wide) {
  float through = 1., a = start;
  for (int i = 0; i < 26; i++) {
    float b = min(a * 1.24, far);
    if (b <= a) break;
    float mid = (a + b) * .5;
    vec2 p = dir.xy * mid / wide;
    float v = (noise(p + vec2(uTime * .0010, 0.)) - .5) * 3.2 + (noise(p * 3.7 - vec2(uTime * .0021, uTime * .0007)) - .5) * 1.8;
    float under_ = under(uEye + dir.z * a, uEye + dir.z * b, low + soft * 1.6 * v, soft);
    through *= exp(-clamp(.55 + .45 * v, .08, 1.5) * thick * under_ * (b - a));
    a = a * 1.24;
  }
  return 1. - through;
}
/** Air in front of the land; last is the farthest land. Between that and the sky there is only the land's soft edge,
 *  which must not be taken for something far away. */
float airOver(float far, float thick, float last) {
  return (1. - exp(-min(far, last) * thick)) * (1. - smoothstep(last * 1.05, last * 1.6, far));
}
/** A low sun on red rock or red leaves is strong already: the camera's full colours (camera.ts) would burn it out. By day. */
vec3 calmed(vec3 light, float much) {
  float grey = dot(light, vec3(.2126, .7152, .0722)), hot = clamp((light.r - light.b) / max(light.r, .001), 0., 1.);
  return mix(vec3(grey), light, 1. - much * hot * hot * uLight);
}
`;
