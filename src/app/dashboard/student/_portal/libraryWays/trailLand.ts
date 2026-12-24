// The trail's land: the site's own drawn valley (src/lib/valley/shader.ts) with a paved path laid along its
// floor and four kinds of country, one per domain: meadow, pine forest, lakeshore, snow. The numbers that place
// the path are written twice, here for the signs and in the shader for the ground, and must stay the same.
import { FRAG } from "@/lib/valley/shader";

/** How far apart two stops stand, and the walk between two domains. */
export const STEP = 0.3;
export const GAP = 0.34;
export const START_Z = 1.2;

const valleyX = (z: number) => 0.5 * Math.sin(z * 0.55) + 0.22 * Math.sin(z * 1.4 + 1.3);
export const trailX = (z: number) =>
  valleyX(z) + 0.085 * Math.sin(z * 5.1) + 0.035 * Math.sin(z * 8.7 + 2);
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export type Zones = readonly [number, number, number];
/** The ground's height on the path. */
export const trailY = (z: number, k: Zones) => {
  const lake = smooth(k[1] - 0.3, k[1] + 0.2, z) * (1 - smooth(k[2] - 0.3, k[2] + 0.2, z));
  const snow = smooth(k[2] - 0.3, k[2] + 0.4, z);
  return 0.1 - 0.07 * lake + 0.12 * snow;
};

const swap = (src: string, from: string, to: string) => {
  if (!src.includes(from))
    throw new Error(`trail: not in the valley's shader: ${from.slice(0, 50)}`);
  return src.replace(from, to);
};

const SHAPE = /* glsl */ `
uniform vec3 uCam, uAt, uZones;   /* the camera, what it looks at, and where the 2nd to 4th country begin */
uniform float uElev, uFill, uAz;
uniform sampler2D uStops;         /* one pixel a stop: x its place on the route, y its level */
uniform vec3 uRoute;              /* the first stop, the last stop, how many */
uniform float uPulse, uHere;      /* the stop now chosen, and its slow beat */
float trailX(float z) { return pathX(z) + .085 * sin(z * 5.1) + .035 * sin(z * 8.7 + 2.); }
vec3 land(float z) {              /* forest, lake, snow: each 0 to 1 */
  float f = smoothstep(uZones.x - .3, uZones.x + .2, z), l = smoothstep(uZones.y - .3, uZones.y + .2, z), s = smoothstep(uZones.z - .3, uZones.z + .4, z);
  return vec3(f * (1. - l), l * (1. - s), s);
}
float trailY(float z) { vec3 k = land(z); return .1 - .07 * k.y + .12 * k.z; }
float shape(vec2 x, float a) {
  float z = x.y, d = abs(x.x - pathX(z)), t = abs(x.x - trailX(z));
  vec3 k = land(z);
  float v = smoothstep(.34, 1.25, d);
  float h = a * (1.15 + .25 * k.z) * mix(.05, 1., v) + trailY(z) - .07;
  /* the lake lies beside the path, deeper the further from it */
  h -= k.y * .13 * smoothstep(.07, .2, t) * smoothstep(1.2, .7, d);
  return mix(trailY(z), h, smoothstep(.07, .24, t));
}
`;

const PAVE = /* glsl */ `
  /* the paved path: flat stones with grass between them, lit up to the stops already Proficient */
  float px = p.x - trailX(p.z), slope = (trailX(p.z + .01) - trailX(p.z - .01)) / .02;
  float across = px / sqrt(1. + slope * slope);
  float ragged = .0035 * (n2(p.xz * 90.) - .5);
  float onPath = smoothstep(.026, .0225, abs(across) + ragged) * step(uRoute.x - .5, p.z) * step(p.z, uRoute.y + .1);
  vec2 g = vec2(across * 62., p.z * 46.); g.x += .5 * mod(floor(g.y), 2.) + .25 * tx(vec2(floor(g.y), 3.));
  vec2 id = floor(g), q = abs(fract(g) - .5);
  float stone = smoothstep(.5, .4, max(q.x, q.y) + .1 * (tx(id + 9.) - .5) + .3 * q.x * q.y);
  float tone = tx(id + 31.);
  vec3 slab = mix(vec3(.36, .33, .29), vec3(.6, .55, .47), tone) * (.85 + .3 * r);
  /* the nearest stop: a round court of the same stone, with a ring in its level's blue */
  float lit = 0., court = 0., ring = 0., lv = 0., here = 0.;
  for (int i = 0; i < 40; i++) {
    if (float(i) >= uRoute.z) break;
    vec4 s = texture2D(uStops, vec2((float(i) + .5) / 64., .5));
    float sz = uRoute.x + (s.r * 255. + s.g * 255. * 256.) / 65535. * (uRoute.y - uRoute.x);
    float dd = length(p.xz - vec2(trailX(sz), sz));
    if (dd < .09) { court = smoothstep(.052, .049, dd); ring = smoothstep(.0045, .002, abs(dd - .043)); lv = floor(s.b * 255. + .5); here = 1. - step(.5, abs(float(i) - uHere)); ring = max(ring, here * smoothstep(.006, .0, abs(dd - .05 - .035 * uPulse)) * (1. - uPulse)); }
    if (p.z < sz + .02 && p.z > sz - .32) lit = max(lit, step(2.5, floor(s.b * 255. + .5)) * smoothstep(-.32, -.2, p.z - sz));
  }
  float ang = 0.;
  float pave = max(onPath * mix(.25, 1., stone), court);
  slab = mix(slab, mix(vec3(.42, .39, .34), vec3(.62, .57, .49), tx(floor(vec2(atan(p.x, p.z) * 9., 3.)))) * (.9 + .2 * r), court);
  slab *= 1. - .42 * kind.z * (1. - lit);
  alb = mix(alb, slab, pave * .96);
  tree *= 1. - pave; snow *= 1. - pave;
  vec3 blue = lv > 2.5 ? vec3(.05, .24, 1.) : lv > 1.5 ? vec3(.2, .5, 1.) : lv > .5 ? vec3(.6, .78, 1.) : vec3(.55, .52, .6);
  if (here > .5) blue = vec3(1., .62, .16);
`;

/** The valley's shader with the path laid in it. */
export const TRAIL_FRAG = (() => {
  let s = FRAG;
  const from = s.indexOf("float shape(vec2 x, float a) {");
  const to = s.indexOf("#define TERR");
  s = s.slice(0, from) + SHAPE + s.slice(to);
  s = swap(
    s,
    "float lowAt(float z) { return smoothstep(1.2, 4.2, z); }",
    "float lowAt(float z) { return 1.; }"
  );
  // no trees or crags on the path or its courts
  s = swap(
    s,
    "return h + (band",
    "float clear = smoothstep(.035, .075, abs(x.x - trailX(x.y)));\n  return h + clear * (1. - .8 * land(x.y).z) * (band"
  );
  s = swap(
    s,
    "float tl = mix(.74, .5, low), sl = mix(.8, .7, low);",
    "vec3 kind = land(p.z); float tl = .42 + .26 * kind.x + .1 * kind.y, sl = mix(.74, .02, kind.z);"
  );
  s = swap(
    s,
    "float mead = smoothstep(.8, .93, n.y) * smoothstep(.2, .06, h + .05 * (r2 - .5));",
    "float mead = smoothstep(.78, .92, n.y) * smoothstep(.3, .16, h + .05 * (r2 - .5) - .06 * kind.z) * (1. - .75 * kind.x * smoothstep(.05, .14, abs(p.x - trailX(p.z)))); tree *= smoothstep(.03, .07, abs(p.x - trailX(p.z)));"
  );
  s = swap(
    s,
    "vec3 glow = vec3(0.);",
    PAVE +
      "\n  vec3 glow = blue * ring * court0(here, ring) + vec3(1., .66, .26) * lit * onPath * stone * .32 * (.7 + .3 * tone) * (.35 + .65 * uFill);"
  );
  s = swap(
    s,
    "vec3 ground(vec3 p, float t) {",
    "float court0(float here, float ring) { return mix(.55, 1.5, here); }\nvec3 ground(vec3 p, float t) {"
  );
  s = swap(s, "float elev = mix(eL, eD, uNight);", "float elev = uElev;");
  s = swap(s, "float az = mix(-26., 8., P);", "float az = uAz;");
  // the moon lights the land enough to see the way
  s = swap(
    s,
    "KEYCOL = mix(vec3(.3, .4, .62) * .2, SUNCOL, sunW);",
    "KEYCOL = mix(vec3(.34, .44, .7) * (.2 + .34 * uFill), SUNCOL, sunW);"
  );
  s = swap(
    s,
    "AMB = mix(vec3(.012, .018, .04), vec3(.34, .48, .72), DAY)",
    "AMB = mix(vec3(.012, .018, .04) + vec3(.035, .05, .1) * uFill, vec3(.34, .48, .72), DAY)"
  );
  // the camera is the page's: it follows the path at the height of a low kite
  const cam = s.indexOf("  float z = .2 + 8.45 * P, alt");
  const end = s.indexOf("  vec3 ww = normalize(ta - ro)");
  s = s.slice(0, cam) + "  vec3 ro = uCam, ta = uAt;\n" + s.slice(end);
  s = swap(
    s,
    "float fly = smoothstep(.27, .36, P) * (1. - smoothstep(.9, .99, P))",
    "float fly = 1."
  );
  s = swap(
    s,
    "float snowing = max(smoothstep(.19, .25, P) * (1. - smoothstep(.33, .43, P)), uWx.w);",
    "float snowing = land(uAt.z).z * .8;"
  );
  s = swap(s, "float amt = smoothstep(.2, .34, uP) * smoothstep(.82, .62, uP);", "float amt = 1.;");
  // the lake mirrors the clouds only faintly, and the skies of stars have no moon
  s = swap(
    s,
    "refl = refl * (1. - cr.a) + cr.rgb;",
    "refl = mix(refl, refl * (1. - cr.a) + cr.rgb, .22);"
  );
  s = swap(
    s,
    "* (smoothstep(.99962, .99974, mm) * 2.2 + pow(mm, 900.) * .25);",
    "* (uHere < -.5 ? 0. : smoothstep(.99962, .99974, mm) * 2.2 + pow(mm, 900.) * .25);"
  );
  s = swap(s, "pow(max(dot(rr, MOON), 0.), 700.) * 1.2", "pow(max(dot(rr, MOON), 0.), 700.) * .3");
  // looking up at the sky, the small stars stand back for the ones that are skills
  s = swap(s, "vec3(.9, .95, 1.) * star +", "vec3(.9, .95, 1.) * star * (uHere < -.5 ? .3 : 1.) +");
  return s;
})();
