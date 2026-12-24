// The land behind the Library's two halves (founder, 2026-12-23: "a lot nicer, more interesting, captivating"):
// the site's own drawn valley (src/lib/valley/shader.ts), seen twice in one picture. Reading and Writing is the
// flower meadow as the sun goes down; Math is the same country at night, a lake under the northern lights, with the
// light of the orrery (orrery.ts) lying on the water. Each point of the picture is only ever one of the two, so it
// costs what one valley costs.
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
uniform vec2 uLamp;          /* where the orrery hangs, in heights of half the stage */
uniform float uLively;       /* the mouse is on Math */
uniform float uReveal, uOpen; /* the skies open out from the seam; the land opens onto the page behind */
uniform vec2 uFocus;
float MATH;                  /* 1 where this point of the picture is Math */
const float ALONG = 0.;                     /* how far along the valley the night is seen */

float shape(vec2 x, float a) {
  float z = x.y, d = abs(x.x - pathX(z));
  float v = smoothstep(.3, 1.25, d);
  float h = a * 1.2 * mix(.06, 1., v) + .035;
  if (MATH > .5) {
    /* a lake down the middle of the night, with the mountains behind it */
    h = h > .62 ? .62 + (h - .62) * .62 : h;
    float zz = z - ALONG, wide = abs(x.x - .1) + .3 * (n2(x * 3.) - .5);
    h = mix(h, -.09, smoothstep(1.15, .75, wide) * smoothstep(4.5, 3.9, zz + .4 * (n2(x * 4. + 7.) - .5)));
  }
  return h;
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
  s = swap(
    s,
    "void main() {",
    "void main() {\n  vec2 full = (gl_FragCoord.xy * 2. - uRes) / uRes.y;\n  MATH = step(0., dot(uN, full) - uS);"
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
  // steep rock is walked up to in shorter steps, so no sliver of it hangs in the air
  s = swap(s, "for (int i = 0; i < 96; i++) {", "for (int i = 0; i < 150; i++) {");
  s = swap(s, "t += h * .46 + .0008;", "t += h * .3 + .0008;");
  // the orrery's sun lies on the lake as a path of broken gold (orrery.ts draws the thing itself)
  s = swap(
    s,
    "    col = mix(body, refl, fres);",
    `    col = mix(body, refl, fres);
    vec3 lamp = normalize((uLamp - uAt.zw).x * uu + (uLamp - uAt.zw).y * vv + lens * ww);
    float hits = max(dot(rr, normalize(vec3(lamp.x, abs(lamp.y), lamp.z))), 0.);
    col += MATH * vec3(1., .56, .2) * (pow(hits, 900.) * 1.5 + pow(hits, 90.) * .22 + pow(hits, 14.) * .035) * (.9 + .5 * uLively);`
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
