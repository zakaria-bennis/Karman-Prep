/*
 * A night with a colour of its own. A picture drawn under a high moon is navy; this lays over it, live, the sky as it is
 * when the first stars are out. Where the picture looks toward the sunset: an ember low down, violet above it, the land
 * dark against it. Where it looks away from it: the rose band that stands over the earth's own blue shadow, and on snow
 * and pale rock the last of that rose. The same light once more in the water. Not in a wood or a gorge.
 */
type Colour = [number, number, number];

export interface Evening {
  /** The brightest band, and the sky far above it; linear, .2 is already bright. */
  band: Colour;
  above: Colour;
  /** Where the band stands and how thick it is, in the sky's height (0 the horizon, 1 straight up); how high the rest goes. */
  at: number;
  thick: number;
  high: number;
  /** Where in the picture it is brightest: 0 the middle, -.6 the left edge, .6 the right. */
  side: number;
  /** The land under it: its colour in that light, how much of its own is left (1 all), how bright it stays. */
  land: Colour;
  own: number;
  /** What snow and pale rock take from the band. */
  snow: Colour;
  /** How much of the sky the water gives back (0: the place has none, its mask means something else). */
  water?: number;
  /** Where that water is: what the picture's mask shows; or all that lies level at our feet, as ice does; or that and all
   *  the way to the horizon, as the sea does. */
  where?: "mask" | "level" | "sea";
  /** Its waves are filmed ones, or it is only wet sand: they stay as they are. */
  filmed?: boolean;
}

const f = (x: number) => x.toFixed(4);
const v = (c: Colour) => `vec3(${c.map(f).join(", ")})`;

const WATER = {
  mask: "mask(at)",
  level: "(1. - smoothstep(.04, .16, abs(far(at) * -dir.z / uEye - 1.)))",
  // level out to its last row, where the measured distance no longer tells
  sea: "max(1. - smoothstep(.04, .16, abs(far(at) * -dir.z / uEye - 1.)), step(1500., far(at)) * step(abs(dir.z), .004))",
};

export const eveningOf = (e: Evening) => /* glsl */ `
${e.water ? `#define EVENING_WATER ${f(e.water)} * ${WATER[e.where ?? "mask"]}` : ""}
// the sky's own light, up: how high, side: how far from where it is brightest
vec3 dusky(float up, float side) {
  float off = (up - ${f(e.at)}) / ${f(e.thick)};
  return ${v(e.above)} * exp(-up / ${f(e.high)}) + ${v(e.band)} * exp(-off * off) * (.42 + .58 * exp(-side * side / .22));
}
vec3 evening(vec3 light, vec2 at, vec3 dir) {
  float up = abs(dir.z), side = dir.x / dir.y - ${f(e.side)};
  float level = dot(light, vec3(.2126, .7152, .0722));
  // clouds and stars stay, the moon's blue goes
  vec3 air = level * vec3(.76, .82, 1.08) + dusky(up, side);
  // and thin cloud, lit from where the sun went, sails with the wind
  vec2 p = vec2(side * 1.1 - DOWNWIND * uTime * .0045 + uEye * .73, up * 6.5 + uTime * .0006 + uPitch * 9. + uHalf * 7.);
  float wisp = noise(p) * .52 + noise(p * vec2(2.3, 2.9) + .37) * .30 + noise(p * vec2(6.1, 7.7) + .71) * .18;
  air += smoothstep(.44, .78, wisp) * dusky(up * .6, side) * .55;
  vec3 land = mix(vec3(level), light, ${f(e.own)}) * ${v(e.land)};
  land += ${v(e.snow)} * smoothstep(.02, .20, level);
#ifdef EVENING_WATER
  // rippled water shows the sky from here up to some way higher, and where a hill stands there, the hill
  vec3 seen = vec3(0.);
  float wet = EVENING_WATER;
  vec2 grain = fract(sin(gl_FragCoord.xy * mat2(12.9898, 78.233, 39.346, 11.135)) * 43758.5453); // so its edge is soft
  if (wet > 0.) for (int i = 0; i < 5; i++) {
    float over = up + .012 + .028 * (float(i) + grain.x);
    float aside = (fract(grain.y + float(i) * .618) - .5) * .11; // and to its sides, or a cliff would end it like a ruler
    seen += skyAt(clamp(onPicture(vec3(dir.x + aside * dir.y, dir.y, over)), .001, .999)) * dusky(over, side) * .2;
  }
${
  e.filmed
    ? "  vec3 waves = level * vec3(.62, .60, .72);"
    : `  // the waves stand out more than under the moon, and no pale shore does
  float wave = min(level, .075) * (1. - .7 * smoothstep(.085, .14, level));
  land *= 1. / (1. + 9. * level);
  vec3 waves = wave * (.40 + 24. * wave) * vec3(.70, .72, .92);`
}
  land = mix(land, waves + seen * .85, wet);
#endif
  return mix(land, air, skyAt(at));
}
`;
