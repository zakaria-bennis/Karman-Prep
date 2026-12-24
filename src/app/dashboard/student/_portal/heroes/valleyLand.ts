// The land behind the Library's two halves (founder, 2026-12-23: "a lot nicer, more interesting, captivating"):
// the site's own drawn valley (src/lib/valley/shader.ts), seen twice in one picture. Reading and Writing is the
// flower meadow as the sun goes down; Math is the same country at night, under the northern lights, with an
// observatory on its hill: a white dome turned to the sky with its shutter open, the telescope inside, a walk
// and a rail round it, and the keeper's rooms beside it with their windows lit. Each point of the picture is only
// ever one of the two, so it costs what one valley costs.
import { FRAG } from "@/lib/valley/shader";

const swap = (src: string, from: string, to: string) => {
  if (!src.includes(from)) throw new Error(`Not in the valley's shader: ${from.slice(0, 60)}`);
  return src.replace(from, to);
};

const SHAPE = /* glsl */ `
uniform vec2 uN;             /* the seam: which way it faces, */
uniform float uS;            /* and how far it has slid, in heights of half the stage */
uniform vec4 uAt;            /* the middle of each half's own view: Reading and Writing's (xy), Math's (zw) */
uniform vec2 uLens;          /* how near each view is */
uniform float uTurn;         /* the dome's slow turn */
uniform float uLively;       /* the mouse is on Math */
uniform float uReveal, uOpen; /* the skies open out from the seam; the land opens onto the page behind */
uniform vec2 uFocus;
float MATH;                  /* 1 where this point of the picture is Math */
const float ALONG = 0.;                     /* how far along the valley the night is seen */
const vec3 HILL = vec3(.34, .15, 3.05 + ALONG);   /* where the observatory stands */
const float SIZE = .105;                  /* half the width of its dome */

float shape(vec2 x, float a) {
  float z = x.y, d = abs(x.x - pathX(z));
  float v = smoothstep(.3, 1.25, d);
  float h = a * 1.2 * mix(.06, 1., v) + .035;
  if (MATH > .5) {
    /* a lake down the middle of the night, and the observatory's hill, flat at the top */
    h = h > .62 ? .62 + (h - .62) * .62 : h;
    float zz = z - ALONG, wide = abs(x.x - .1) + .3 * (n2(x * 3.) - .5);
    h = mix(h, -.09, smoothstep(1.15, .75, wide) * smoothstep(4.5, 3.9, zz + .4 * (n2(x * 4. + 7.) - .5)));
    vec2 q = (x - HILL.xz + vec2(.12, 0.) * SIZE * 4.) * vec2(.8, 1.);
    float r = length(q * vec2(1., 1.15)) + .16 * (n2(x * 7.) - .5) * smoothstep(.12, .4, length(q));
    /* the observatory's point: a wooded headland, steeper on one side, down to a stony shore */
    float spur = .13 * (a - .6) * smoothstep(.24, .42, r) * smoothstep(.66, .45, r);
    h = max(h, (HILL.y + .1) * smoothstep(.62, .16, r) - .1 + spur);
    h = mix(h, HILL.y, smoothstep(.27, .2, length(q)));
  }
  return h;
}
`;

const DOME = /* glsl */ `
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float box(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float tube(vec3 p, float r, float h) { vec2 d = vec2(length(p.xz) - r, abs(p.y) - h); return min(max(d.x, d.y), 0.) + length(max(d, 0.)); }
float rod(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)) - r; }
/* a pine: a trunk, and boughs in tiers that hang a little and are never even */
float pine(vec3 p, float tall, float who) {
  float y = p.y / tall, a = atan(p.z, p.x), r = length(p.xz);
  if (r > tall * .5 || y > 1.15) return max(r - tall * .4, p.y - tall * 1.05);
  float tier = fract(y * 7.5 - .12 * sin(a * 3. + who * 9.));
  float reach = (1. - y) * tall * (.2 + .1 * (1. - tier)) * (.86 + .2 * sin(a * 5. + who * 20. + floor(y * 7.5) * 2.3) * (1. - .5 * tier)) * smoothstep(.06, .17, y);
  return max(min(r - .02 * tall, max(r - reach, .0) + max(.12 - y, 0.) * tall), max(-p.y, p.y - tall)) * .55;
}
float pines(vec3 p) {
  float d = 9.;
  for (int i = 0; i < 9; i++) {
    float k = float(i);
    vec3 at = i < 3 ? vec3(1.42 + .3 * k, -.04 - .05 * k, .2 - .5 * k) : i < 6 ? vec3(-2.62 - .2 * (k - 3.), -.02, -.5 + .5 * (k - 3.)) : vec3(-1.75 + .55 * (k - 6.), 0., .85 + .2 * mod(k, 2.));
    d = min(d, pine(p - at, .82 + .5 * fract(k * .618), k));
  }
  return d;
}
/* the building, in its own size (the dome is 1 across the middle), with what each part is made of:
   1 plaster, 2 the dome's plates, 3 iron, 4 the telescope, 5 glass lit from inside, 6 roof, 7 wood */
vec2 two(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
vec3 SCOPE() { return normalize(vec3(-.34, .82, -.46)); }
vec2 building(vec3 p) {
  /* the round wall, its plinth, and the band the dome rides on */
  vec2 d = vec2(tube(p - vec3(0., .24, 0.), .98, .36), 1.);
  d = two(d, vec2(tube(p - vec3(0., -.1, 0.), 1.07, .1), 1.));
  d = two(d, vec2(tube(p - vec3(0., .62, 0.), 1.03, .035), 3.));
  /* the walk round it, and its rail on posts */
  d = two(d, vec2(max(tube(p - vec3(0., .43, 0.), 1.27, .018), .95 - length(p.xz)), 3.));
  float a = atan(p.z, p.x), n = 26.;
  float seg = 6.28318 / n, k = floor(a / seg + .5) * seg;
  vec3 q = p; q.xz = rot(k) * q.xz;   /* the nearest post, brought round to the x axis */
  d = two(d, vec2(rod(q, vec3(1.24, .43, 0.), vec3(1.24, .62, 0.), .011), 3.));
  vec2 ring = vec2(length(p.xz) - 1.24, p.y - .62);
  d = two(d, vec2(min(length(ring) - .013, length(ring + vec2(0., .09)) - .008), 3.));
  /* brackets under the walk */
  d = two(d, vec2(rod(q, vec3(.98, .26, 0.), vec3(1.22, .42, 0.), .016), 3.));
  /* the dome: a shell, open along a slot from its foot to past its crown */
  vec3 e = p - vec3(0., .64, 0.);
  e.xz = rot(uTurn) * e.xz;
  float r = length(e), shell = abs(r - .97) - .025;
  float slot = max(abs(e.x) - .2, max(-e.y + .1, e.z - .3));
  float dome = max(max(shell, -e.y), -slot);
  d = two(d, vec2(dome * .85, 2.));
  /* the shutters, rolled back beside the slot on their rails, and the arched rims they run in */
  float arc = abs(length(e.yz) - 1.0) - .03;
  float rims = max(max(arc, abs(abs(e.x) - .225) - .022), max(-e.y + .02, e.z - .34));
  float leaves = max(max(abs(length(e.yz * vec2(1., 1.)) - .985 * sqrt(max(0., 1.03 - e.x * e.x))) - .02, abs(abs(e.x) - .36) - .115), max(-e.y + .12, e.z - .26));
  d = two(d, vec2(rims, 3.));
  d = two(d, vec2(leaves * .8, 6.));
  /* the telescope: an open tube of struts between two rings, on its fork */
  vec3 s = SCOPE(), o = e - vec3(0., .1, .12);
  float along = dot(o, s);
  vec3 side = normalize(cross(s, vec3(1., 0., 0.))), across = cross(side, s);
  vec2 w = vec2(dot(o, across), dot(o, side));
  float rad = length(w);
  float top = max(abs(rad - .15) - .016, abs(along - .92) - .07);
  float low = max(rad - .17, abs(along - .06) - .22);
  float th = atan(w.y, w.x), ts = 6.28318 / 6.; float tk = floor(th / ts + .5) * ts;
  vec2 wr = rot(tk) * w;
  float strut = max(length(wr - vec2(.15, 0.)) - .012, abs(along - .56) - .34);
  d = two(d, vec2(min(min(top, low), strut), 4.));
  d = two(d, vec2(box(e - vec3(0., -.06, .14), vec3(.28, .12, .16)), 3.));
  /* the keeper's rooms: a low wing with a pitched roof, a chimney, a porch and a step */
  vec3 b = p - vec3(-1.62, .02, -.18); b.xz = rot(-.32) * b.xz;
  d = two(d, vec2(box(b, vec3(.72, .3, .4)), 1.));
  float roof = max(abs(b.z) * .62 + (b.y - .3) * .79 - .3, -(b.y - .27));
  roof = max(roof, abs(b.x) - .8);
  d = two(d, vec2(roof, 6.));
  d = two(d, vec2(box(b - vec3(.38, .62, .14), vec3(.08, .2, .08)), 1.));
  d = two(d, vec2(box(b - vec3(.38, .84, .14), vec3(.1, .025, .1)), 3.));
  d = two(d, vec2(box(b - vec3(-.05, -.1, -.41), vec3(.12, .2, .015)), 7.));
  d = two(d, vec2(box(b - vec3(-.05, -.31, -.5), vec3(.2, .035, .1)), 1.));
  vec3 win = b - vec3(0., .04, -.4);
  win.x = abs(win.x + .02) - .43;
  d = two(d, vec2(box(win, vec3(.13, .13, .008)), 5.));
  /* windows round the drum, and its own door */
  float dn = 14., ds = 6.28318 / dn, dk = floor(a / ds + .5) * ds;
  vec3 v = p; v.xz = rot(dk) * v.xz;
  d = two(d, vec2(box(v - vec3(.975, .2, 0.), vec3(.02, .11, .07)), 5.));
  d = two(d, vec2(pines(p), 8.));
  return d;
}
/* which way the telescope looks, out in the valley */
vec3 aim() { vec3 s = SCOPE(); s.xz = rot(-uTurn) * s.xz; return s; }

/* where the ray meets the building: how far, and what it is made of */
vec2 seek(vec3 ro, vec3 rd, float far) {
  vec3 c = HILL + vec3(-.2 * SIZE, .5 * SIZE, 0.);
  float b = dot(c - ro, rd), h = dot(c - ro, c - ro) - b * b, R = SIZE * 3.3;
  if (h > R * R || b < 0.) return vec2(-1.);
  float half_ = sqrt(R * R - h), t = max(b - half_, .01), end = min(b + half_, far);
  for (int i = 0; i < 90; i++) {
    vec2 d = building((ro + rd * t - HILL) / SIZE);
    if (d.x < .0022) return vec2(t, d.y);
    t += d.x * SIZE * .8;
    if (t > end) break;
  }
  return vec2(-1.);
}
vec3 facing(vec3 p) {
  vec2 e = vec2(.004, 0.);
  return normalize(vec3(building(p + e.xyy).x - building(p - e.xyy).x, building(p + e.yxy).x - building(p - e.yxy).x, building(p + e.yyx).x - building(p - e.yyx).x));
}
/* the building under the moon, with the lamp in the dome warm behind the slot */
vec3 paint(vec3 at, vec3 rd, float m) {
  vec3 p = (at - HILL) / SIZE, n = facing(p);
  vec3 e = p - vec3(0., .64, 0.); e.xz = rot(uTurn) * e.xz;
  float grain = n2(at.xz * 900. + at.y * 700.), r = length(e);
  vec3 alb = vec3(.62, .6, .56) * (.9 + .16 * grain);
  if (m < 1.5) { float course = smoothstep(.06, .0, abs(fract(p.y * 11.) - .5) - .44); alb *= 1. - .16 * course; }
  else if (m < 2.5) {
    /* the dome's plates: seams up the meridians and round it, each plate its own shade */
    float me = atan(e.x, e.z) * 5.1, la = asin(clamp(e.y / max(r, .01), -1., 1.)) * 4.5;
    float seam = min(abs(fract(me) - .5) * cos(la / 4.5) , abs(fract(la) - .5));
    alb = vec3(.8, .82, .86) * (.93 + .1 * tx(floor(vec2(me, la)) + 31.)) * (1. - .3 * smoothstep(.035, .0, .5 - max(abs(fract(me) - .5), abs(fract(la) - .5))));
  }
  else if (m < 3.5) alb = vec3(.13, .15, .2);
  else if (m < 4.5) alb = vec3(.5, .52, .56);
  else if (m < 6.5 && m > 5.5) alb = mix(vec3(.2, .24, .33), vec3(.27, .31, .4), step(.5, fract(p.x * 6. + p.z * 3.)));
  else if (m > 7.5) alb = mix(vec3(.018, .05, .03), vec3(.05, .1, .045), grain) * (.7 + .5 * n2(p.xy * 40.));
  else if (m > 6.5) alb = vec3(.2, .1, .05);
  float dif = max(dot(n, KEY), 0.), sky_ = .5 + .5 * n.y;
  float ao = clamp(building(p + n * .12).x / .12, .25, 1.);
  /* the moon's shadow of the building on itself */
  float sh = 1., t = .06;
  for (int i = 0; i < 14; i++) { float h = building(p + KEY * t).x; sh = min(sh, 9. * h / t); t += clamp(h, .05, .3); if (sh < .03 || t > 3.) break; }
  vec3 lin = KEYCOL * dif * clamp(sh, 0., 1.) * 1.15 + AMB * (.34 + .4 * sky_) * ao;
  /* the lamp inside: it reaches the shell, the telescope and the edges of the slot */
  vec3 lamp = vec3(1., .5, .16);
  float inside = smoothstep(1., .9, r) * step(0., e.y + .1);
  vec3 lp = vec3(0., .05, .1);
  lin += lamp * inside * (.85 + .5 * uLively) * max(dot(n, normalize(lp - e)), .22) / (.35 + 2.4 * dot(e - lp, e - lp));
  if (m > 2.5 && m < 3.5) lin += lamp * .5 * smoothstep(.34, .16, abs(e.x)) * smoothstep(.0, .3, e.y);
  vec3 col = alb * lin;
  col += KEYCOL * pow(max(dot(reflect(rd, n), KEY), 0.), 24.) * (m > 1.5 && m < 2.5 ? .16 : .04) * sh;
  if (m > 4.5 && m < 5.5) {
    /* lamplight in the windows, with their bars; one in a few is dark */
    float who = tx(floor(vec2(atan(p.z, p.x) * 2.3 + 9., p.x > -1. ? 3. : 7.)));
    float on = p.x > -.99 && length(p.xz) < 1.05 ? step(.42, who) : 1.;
    col = mix(vec3(.02, .03, .06), vec3(.62, .25, .055) * (.85 + .3 * grain) * (1. - .75 * step(.44, max(abs(fract((p.x + p.z * .3) * 7.7) - .5), 0.))), on) * (.95 + .05 * sin(uTime * 3. + who * 20.));
  }
  return col;
}
`;

/** The valley's shader, seen as the Library's two halves. */
export const HALVES_FRAG = (() => {
  let s = FRAG;
  const from = s.indexOf("float shape(vec2 x, float a) {");
  s = s.slice(0, from) + SHAPE + s.slice(s.indexOf("#define TERR"));
  s = swap(
    s,
    "float lowAt(float z) { return smoothstep(1.2, 4.2, z); }",
    "float lowAt(float z) { return 1.; }"
  );
  s = swap(
    s,
    "float tl = mix(.74, .5, low), sl = mix(.8, .7, low);",
    "float tl = .5 + .1 * MATH, sl = .72 - .1 * MATH;"
  );
  s = swap(
    s,
    "float mead = smoothstep(.8, .93, n.y) * smoothstep(.2, .06, h + .05 * (r2 - .5));",
    "float mead = smoothstep(.78, .92, n.y) * smoothstep(.34, .16, h + .05 * (r2 - .5)) * (1. - .72 * MATH); tree = max(tree, MATH * .85 * smoothstep(.02, .05, h) * smoothstep(.5, .75, n.y) * (1. - mead));"
  );
  // the lamps of the observatory on the ground round it
  s = swap(
    s,
    "vec3 glow = vec3(0.);",
    "vec3 glow = vec3(0.); float near_ = length(p.xz - HILL.xz) / SIZE; glow += MATH * vec3(1., .5, .16) * alb * 1.5 * exp(-max(near_ - 1., 0.) * 1.6) * step(p.z, HILL.z + .05);"
  );
  s = swap(
    s,
    "void main() {",
    DOME +
      "\nvoid main() {\n  vec2 full = (gl_FragCoord.xy * 2. - uRes) / uRes.y;\n  MATH = step(0., dot(uN, full) - uS);"
  );
  s = swap(s, "float elev = mix(eL, eD, uNight);", "float elev = mix(2.4, -13., MATH);");
  s = swap(s, "float az = mix(-26., 8., P);", "float az = mix(-9., -14., MATH);");
  s = swap(s, "MOON = dirFrom(36., mix(40., 22., P));", "MOON = dirFrom(30., 238.);");
  s = swap(
    s,
    "KEYCOL = mix(vec3(.3, .4, .62) * .2, SUNCOL, sunW);",
    "KEYCOL = mix(vec3(.34, .44, .7) * .4, SUNCOL * 1.25, sunW);"
  );
  s = swap(
    s,
    "AMB = mix(vec3(.012, .018, .04), vec3(.34, .48, .72), DAY)",
    "AMB = mix(vec3(.03, .045, .105), vec3(.34, .48, .72), DAY)"
  );
  const cam = s.indexOf("  float z = .2 + 8.45 * P, alt");
  s =
    s.slice(0, cam) +
    `  /* each half has its own eye: low over the meadow, facing the sun; across the lake, looking up at the hill */
  vec3 ro = mix(vec3(pathX(2.3) - .02, .4, 2.3), vec3(.02, .1, 1.75 + ALONG), MATH);
  ro += vec3(.006 * sin(uTime * .21), .003 * sin(uTime * .33), 0.);
  vec3 ta = mix(vec3(pathX(3.4) - .04, .29, 3.4), vec3(.24, .22, 3. + ALONG), MATH);
` +
    s.slice(s.indexOf("  vec3 ww = normalize(ta - ro)"));
  s = swap(
    s,
    "vec2 uv = (gl_FragCoord.xy * 2. - uRes) / uRes.y;",
    "vec2 uv = full - mix(uAt.xy, uAt.zw, MATH);"
  );
  s = swap(
    s,
    "float lens = uRes.x < uRes.y ? 1.5 * uRes.x / uRes.y + .25 : 1.5;",
    "float lens = mix(uLens.x, uLens.y, MATH);"
  );
  // the building stands in front of the land behind it
  s = swap(
    s,
    "  vec3 col;\n  float tend = tmax;",
    `  vec3 col;
  float tend = tmax;
  vec2 dome = vec2(-1.);
  if (MATH > .5) {
    dome = seek(ro, rd, hit > 0. ? hit : tmax);
    if (dome.x > 0.) hit = -1.;
  }
  if (dome.x > 0.) {
    vec3 p = ro + rd * dome.x;
    col = haze(paint(p, rd, dome.y), p, rd, dome.x);
    tend = dome.x;
  } else`
  );
  // steep rock is walked up to in shorter steps, so no sliver of it hangs in the air
  s = swap(s, "for (int i = 0; i < 96; i++) {", "for (int i = 0; i < 150; i++) {");
  s = swap(s, "t += h * .46 + .0008;", "t += h * .3 + .0008;");
  // the lake mirrors the observatory too, its windows and the lit dome
  s = swap(
    s,
    "    if (rhit > 0.) {",
    `    vec2 twin = MATH > .5 ? seek(p, rr, rhit > 0. ? rhit : 5.) : vec2(-1.);
    if (twin.x > 0.) {
      vec3 q = p + rr * twin.x;
      refl = haze(paint(q, rr, twin.y), q, rr, twin.x + tw);
    } else if (rhit > 0.) {`
  );
  // still water at night, its shore in shadow, and only the brightest stars in it
  s = swap(
    s,
    "float amp = .16 / (1. + tw * 2.2);",
    "float amp = mix(.16, .075, MATH) / (1. + tw * 2.2);"
  );
  s = swap(s, "vec3 refl = sky(rr, .25);", "vec3 refl = sky(rr, mix(.25, .06, MATH));");
  s = swap(
    s,
    "alb = mix(alb, vec3(.36, .31, .22), smoothstep(.018, .004, h));",
    "alb = mix(alb, vec3(.36, .31, .22) * mix(1., .42, MATH), smoothstep(.018, .004, h));"
  );
  // finer steps in the moon's shadows, which drew bands down the rock
  s = swap(
    s,
    "for (int i = 0; i < 12; i++) {\n    float h = p.y + KEY.y",
    "for (int i = 0; i < 26; i++) {\n    float h = p.y + KEY.y"
  );
  s = swap(s, "t += clamp(h, .012, .12);", "t += clamp(h * .5, .012, .12);");
  // the telescope's guide light, a fine line up to the stars it is measuring
  s = swap(
    s,
    "  /* birds: two loose flocks",
    `  if (MATH > .5) {
    vec3 o = HILL + vec3(0., .95, 0.) * SIZE, g = aim(), w = ro - o;
    float b = dot(rd, g), d0 = dot(rd, w), e0 = dot(g, w), den = max(1. - b * b, .0001);
    float along = (e0 - b * d0) / den, tc = (b * e0 - d0) / den;
    float away = length(w + rd * tc - g * along) / max(tc, .01);
    if (along > 0. && tc > 0.) col += vec3(.9, .5, .16) * (exp(-away * uRes.y * .55) * .5 + exp(-away * 90.) * .035) * (.55 + .6 * uLively) * smoothstep(.03, .3, along) * exp(-along * .4);
  }
  /* birds: two loose flocks`
  );
  // the meadow is thick with flowers where the low sun reaches it
  s = swap(
    s,
    "float bloom = smoothstep(.52, .7, n2(p.xz * 34. + 3.)) * mead;",
    "float bloom = smoothstep(mix(.4, .52, MATH), mix(.56, .7, MATH), n2(p.xz * 34. + 3.)) * mead;"
  );
  s = swap(
    s,
    "vec3 petal = mix(vec3(.72, .24, .4), vec3(.86, .7, .18)",
    "vec3 petal = mix(mix(vec3(.95, .3, .5), vec3(.72, .24, .4), MATH), mix(vec3(.98, .8, .36), vec3(.86, .7, .18), MATH)"
  );
  s = swap(
    s,
    "vec3 grass = mix(vec3(.075, .13, .035), vec3(.19, .2, .06), r2);",
    "vec3 grass = mix(vec3(.05, .13, .04), mix(vec3(.11, .22, .07), vec3(.19, .2, .06), MATH), r2);"
  );
  // the sunset leans to rose and violet, as the first split sky's did
  s = swap(
    s,
    "c += vec3(.8, .3, .5) * .1 * LOW",
    "c += vec3(.8, .3, .55) * mix(.26, .1, MATH) * LOW"
  );
  s = swap(
    s,
    "float fly = smoothstep(.27, .36, P) * (1. - smoothstep(.9, .99, P))",
    "float fly = 1."
  );
  s = swap(
    s,
    "float snowing = max(smoothstep(.19, .25, P) * (1. - smoothstep(.33, .43, P)), uWx.w);",
    "float snowing = 0.;"
  );
  s = swap(s, "float amt = smoothstep(.2, .34, uP) * smoothstep(.82, .62, uP);", "float amt = 1.;");
  s = swap(
    s,
    "float cover(float z) { return",
    "float cover(float z) { if (MATH > .5) return .3; return"
  );
  s = swap(s, "vec3(.9, .95, 1.) * star +", "vec3(.9, .95, 1.) * star * .55 +");
  // the way in, out from the seam, and the way out, an iris with a soft edge
  s = swap(
    s,
    "gl_FragColor = vec4(col, 1.);",
    `float off = abs(dot(uN, full) - uS), shut = uOpen * 4.4 - .45;
  float seen = (1. - smoothstep(uReveal * 5., uReveal * 5. + .06, off)) * (uOpen <= 0. ? 1. : smoothstep(shut - .45, shut, length(full - uFocus)));
  gl_FragColor = vec4(col * seen, seen);`
  );
  return s;
})();
