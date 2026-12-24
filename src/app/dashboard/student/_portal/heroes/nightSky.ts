// The night over the Library's observatory (founder, 2026-12-23: "a little bit more realistic"): what a camera left open
// under a truly dark sky brings back. Very many faint stars and only a few bright ones, each a point of its own warmth;
// the Milky Way standing over the dome, with its dust and its star clouds; a little aurora low behind the mountains.
// It is GLSL for the valley's shader (valleyLand.ts), which calls it wherever Math's half looks at the sky.
export const NIGHT_SKY = /* glsl */ `
/* one depth of stars: K cells to a unit, few of them filled, lit as real stars are (for each bright one, many faint) */
vec3 starsAt(vec2 q, float K, float seed, float fill, float faint, float most, float glare) {
  vec2 g = q * K + seed, id = floor(g), f = fract(g) - .5;
  if (tx(id + 59.) > fill) return vec3(0.);
  float a = tx(id), b = tx(id + 91.), c = tx(id + 37.);
  float px = K * 2. / (uRes.y * uLens.y);                       /* one point of the picture, in cells */
  float d = length(f - (vec2(b, c) - .5) * .7), s = px * .62;
  float flux = min(faint * pow(max(a, .001), -.95), most);
  float tw = 1. - (.12 + .3 * smoothstep(.3, 0., q.y)) * (.5 + .5 * sin(uTime * (1.3 + b * 3.) + c * 60.));
  float shine = exp(-d * d / (2. * s * s)) + glare * flux * .1 / (1. + pow(d / (s * 2.2), 2.)) * smoothstep(.45, .1, d);
  vec3 tint = c < .5 ? mix(vec3(.66, .79, 1.), vec3(1.), c * 2.) : mix(vec3(1.), vec3(1., .74, .5), (c - .5) * 2.);
  return mix(vec3(1.), tint, .45 + .4 * glare) * flux * shine * tw;
}
vec3 nightSky(vec3 rd, float sharp) {
  float y = max(rd.y, 0.);
  vec2 q = rd.xy / (1. + rd.z) * 2.;
  vec3 c = mix(vec3(.011, .024, .042), vec3(.0024, .0044, .0125), pow(y, .4));
  c += vec3(.012, .03, .032) * exp(-y * 13.);                    /* airglow along the mountains */
  /* the Milky Way: a broad glow, star clouds along its spine that warm toward its heart, and dust torn across them */
  vec2 along = normalize(vec2(.42, .9)), off = vec2(-along.y, along.x), p = q - vec2(.2, .24);
  vec2 w = vec2(fbm(q * 3.1 + 5.), fbm(q * 3.1 + 19.)) - .48;
  float far = dot(p, off) + w.x * .2, near = dot(p, along) + w.y * .2;
  float wide = exp(-far * far * 15.), spine = exp(-far * far * 85.);
  float puffs = smoothstep(.22, .78, fbm(q * 7. + w * 2. + 11.)), fine = fbm(q * 26. + w * 5. + 3.);
  float dust = fbm(vec2(near * 6., far * 13.) + w * 4.5 + 23.) + .3 * (fine - .48);
  float lane = smoothstep(.34, .66, dust) * exp(-pow((far - .012) * 8.5, 2.));
  float heart = smoothstep(.6, -.3, near);
  float light = wide * (.16 + .42 * puffs) + spine * (.22 + 1.05 * puffs * (.55 + .9 * fine)) * (.6 + .7 * heart);
  light *= 1. - .8 * lane;
  float grain = pow(n2(q * 330.), 3.) * 2.1 + .55;                /* the stars too faint and too many to tell apart */
  vec3 hue = mix(vec3(.5, .62, 1.), vec3(1., .84, .7), clamp(spine * (.35 + .5 * heart) * (.6 + .6 * puffs), 0., 1.));
  c += hue * light * .03 * mix(1., grain, .6) * (1. + .3 * uLively);
  c += vec3(.9, .2, .36) * smoothstep(.56, .74, fbm(q * 9. + 41.)) * spine * .012;
  c += aurora(rd) * .3 * smoothstep(.34, .1, y);
  if (sharp > .5) {
    float clear = smoothstep(.0, .14, y);                        /* the air swallows the ones at the horizon */
    c += clear * (starsAt(q, 118., 3.3, .34 + .6 * light, .0075, .1, 0.)
      + starsAt(q * mat2(.8, .6, -.6, .8), 40., 17.1, .42 + .3 * light, .015, .5, .35)
      + starsAt(q, 8.5, 41.7, .5, .13, 1.6, 1.));
  } else c += hue * light * .012;
  return c;
}
`;
