/*
 * What everything in the village is made of, in the graphics card's own language: logs, boards, snow, stone, cloth,
 * books, a painting. scripts/dev/village/kit.py gives each part its number (MAT), and paint.ts lights it.
 */

/** Needs vU, vL, vN, vP and vM, and `N`, `Ns` and `white`. Gives `t` (its color), `glow`, `spec` and `gloss`. */
export const STUFF_HEAD = /* glsl */ `
vec3 tn(vec2 p) { return texture2D(uNoise, p).rgb; }
float hash(float n) { return fract(sin(n * 91.7) * 43758.5); }
vec3 warm(float k) { return mix(vec3(1.35, .42, .07), vec3(1.9, 1.12, .42), k); }
`;

export const STUFF = /* glsl */ `
  vec3 glow = vec3(0.); float spec = 0., gloss = 40.;
  vec3 n1 = tn(vec2(vU.x * .10 + vU.z, vU.y * .9 + vU.z)), n2 = tn(vec2(vU.x * .35 + vU.z * 3., vU.y * 3.1)), n3 = tn(vec2(vU.x * 1.1, vU.y * 11. + vU.z));
  vec3 t = vec3(0.); float tone = .72 + .56 * hash(floor(vU.z * 7.) + 3.);
  if (vM < .5) { // logs: old, dark, silvered on top, split along the grain
    t = mix(vec3(.27, .160, .088), vec3(.56, .375, .225), clamp(n1.r * .9 + n2.g * .5 - .25 + n3.b * .25, 0., 1.)) * tone;
    t = mix(t, vec3(.50, .36, .23), .30 * smoothstep(.2, .9, vN.y) * n2.r); float split = smoothstep(.035, .0, abs(n1.g - .5 + (n2.b - .5) * .06)) * smoothstep(.45, .6, n1.b); t *= 1. - .5 * split; }
  else if (vM < 1.5) { float r = vU.x + (n1.r - .5) * .08; t = mix(vec3(.27, .165, .085), vec3(.14, .075, .036), .5 + .5 * sin(r * 34. + n2.r * 3.)) * (1.05 - .55 * smoothstep(.72, 1., vU.x)) * tone; t *= 1. - .6 * smoothstep(.05, 0., abs(fract(vU.y + vU.z) - .3)) * smoothstep(1., .1, vU.x); }
  else if (vM < 2.5) { t = mix(vec3(.20, .118, .066), vec3(.42, .275, .165), clamp(n1.r * .8 + n3.g * .55 - .2, 0., 1.)) * tone; }
  else if (vM < 3.5) { vec3 s1 = tn(vL.xz * .21), s2 = tn(vL.xz * 1.9 + vL.y); Ns = normalize(vN + (s1 - .5) * .22 + (s2 - .5) * .10); t = white * (.95 + .08 * s1.g); }
  else if (vM < 4.5) { t = mix(vec3(.50, .52, .70), vec3(.62, .76, .90), uDay); spec = 1.; gloss = 60.; }
  else if (vM < 5.5) { t = mix(vec3(.17, .155, .165), vec3(.42, .38, .37), n2.r * .6 + n1.g * .5) * tone; t = mix(t, vec3(.20, .16, .13), .25 * hash(floor(vU.z * 20. + .5))); }
  else if (vM < 6.5) { // a lit room behind the glass: curtains at the sides, a lamp low inside
    vec2 p = vU.xy; vec3 vv = normalize(vP - uCam); float par = dot(vv, normalize(cross(vN, vec3(0., 1., 0.)))) * .22; float x = p.x + par;
    float lampy = exp(-dot((vec2(x, p.y) - vec2(.56, .46)) * vec2(1.5, 1.2), (vec2(x, p.y) - vec2(.56, .46)) * vec2(1.5, 1.2)) * 3.2);
    vec3 room = warm(lampy) * (.40 + 1.15 * lampy); room *= .72 + .28 * smoothstep(.0, .05, abs(fract(p.y * 3.4 + .2) - .5) - .02);
    float sw = .24 + .10 * (1. - p.y) * (p.y) * -2. + .05 * p.y; float side = min(p.x, 1. - p.x); float cur = smoothstep(sw + .02, sw - .01, side);
    float fold = .62 + .38 * sin(side * 78. + p.y * 3.); vec3 cl = warm(.62) * vec3(1., .86, .74) * (.55 + .5 * lampy) * fold; room = mix(room, cl, cur);
    glow = room * mix(1.25, 1.05, uDay); t = vec3(.02); spec = .6; gloss = 200.; }
  else if (vM < 7.5) { t = mix(vec3(.018, .045, .024), vec3(.05, .10, .045), vU.y * n2.r * 1.6) * (.7 + .6 * hash(vU.x)); }
  else if (vM < 8.5) { t = vec3(.34, .022, .018); spec = .5; }
  else if (vM < 9.5) { t = vec3(.022, .020, .022); spec = .8; gloss = 24.; }
  else if (vM < 10.5) { glow = warm(.8) * 2.0; }
  else if (vM < 11.5) { t = mix(vec3(.24, .145, .080), vec3(.44, .29, .17), clamp(n1.r * .9 + n3.g * .4 - .1, 0., 1.)); }
  else if (vM < 12.5) { if (vL.z > -1.) glow = vec3(1.05, .60, .26) * (.55 + .30 * sin(vU.x * 40.)) * .8; t = vU.z == 2. ? vec3(.62, .56, .47) * (.9 + .15 * n1.g) : mix(vec3(.36, .10, .08), vec3(.50, .43, .34), step(.5, fract(vL.z * 1.9)) * .6); }
  else if (vM < 13.5) { float h = hash(floor(vU.z * 20. + .5)); t = h < .25 ? vec3(.05, .09, .19) : h < .5 ? vec3(.28, .07, .045) : h < .75 ? vec3(.30, .23, .13) : vec3(.05, .13, .10); }
  else if (vM < 14.5) { float h = hash(floor(vU.z * 20. + .5)); t = h < .33 ? vec3(.62, .55, .46) : h < .66 ? vec3(.12, .27, .30) : vec3(.42, .11, .075); spec = .7; gloss = 50.; }
  else if (vM < 15.5) { t = vec3(.80, .74, .64) * (.86 + .2 * n1.g); }
  else if (vM > 17.5 && vM < 18.5) { float bd = smoothstep(.0, .06, abs(fract(vU.y * 3.2) - .5) * 2. - .02); t = vec3(.58, .125, .080) * (.75 + .4 * n1.g) * (.72 + .28 * bd); }
  else if (vM > 18.5 && vM < 19.5) { float bd = smoothstep(.0, .06, abs(fract(vU.y * 3.2) - .5) * 2. - .02); t = vec3(.80, .54, .22) * (.78 + .35 * n1.g) * (.74 + .26 * bd); }
  else if (vM > 19.5 && vM < 20.5) { float bd = smoothstep(.0, .06, abs(fract(vU.y * 3.2) - .5) * 2. - .02); t = vec3(.30, .44, .54) * (.78 + .35 * n1.g) * (.74 + .26 * bd); }
  else if (vM > 20.5 && vM < 21.5) { vec3 k = tn(vL.xz * .9 + vL.y * .37), k2 = tn(vL.xz * 3.1 + vU.z); t = mix(vec3(.030, .070, .050), vec3(.080, .150, .088), k2.g); float sn = smoothstep(.60, .88, N.y * .50 + k.r * .42 + k2.b * .22 - .22 * abs(vU.y) + .10 * vU.x); t = mix(t, white * .92, sn); }
  else if (vM > 22.5 && vM < 23.5) { // a painting of a lake below hills at first light
    vec2 q = vU.xy; float br = (tn(q * vec2(.9, 1.6)).r - .5) * .05 + (tn(q * 3.7).g - .5) * .03; q += br;
    vec3 sky = mix(vec3(.86, .56, .30), vec3(.22, .36, .46), smoothstep(.50, .98, q.y)); sky = mix(sky, vec3(1., .82, .50), smoothstep(.085, .07, length((q - vec2(.64, .66)) * vec2(.8, 1.))));
    float h1 = .56 + .15 * exp(-pow((q.x - .30) * 4.2, 2.)) + .06 * sin(q.x * 9.) + .05 * tn(vec2(q.x * .8, .3)).r, h2 = .46 + .07 * sin(q.x * 6. + 2.) + .05 * tn(vec2(q.x * 1.5, .7)).r;
    t = mix(sky, mix(vec3(.30, .36, .46), vec3(.80, .76, .72), smoothstep(h1 - .10, h1, q.y) * .8), step(q.y, h1)); t = mix(t, vec3(.12, .22, .19), step(q.y, h2));
    vec3 lake = mix(vec3(.16, .30, .38), vec3(.80, .56, .36), smoothstep(.16, .02, abs(q.x - .64)) * .8 * step(.35, fract(q.y * 23. + br * 30.))); t = mix(t, lake, step(q.y, .37)); t = mix(t, vec3(.20, .24, .10), step(q.y, .13 + .08 * sin(q.x * 5. + 1.) + br)); t *= .9 + br * 5.; t *= t * .4 + .62; }
  else if (vM > 23.5 && vM < 24.5) { // wool, woven in checks
    vec2 q = vU.xy * 9.; vec2 w = step(.55, fract(q)); vec2 l = smoothstep(.06, .03, abs(fract(q) - .27)); t = mix(vec3(.62, .52, .38), vec3(.44, .10, .065), (w.x + w.y) * .5); t = mix(t, vec3(.10, .15, .13), max(l.x, l.y) * .65); t *= .78 + .34 * tn(vU.xy * 5.).b; }
  else if (vM > 24.5 && vM < 25.5) { t = vec3(.105, .190, .150) * (.72 + .45 * tn(vU.xy * 1.7 + vU.z).g) * (.86 + .28 * tn(vU.xy * 7.).b); }
  else if (vM > 25.5 && vM < 26.5) { // a rug: a border, then rows of small diamonds
    vec2 q = vU.xy, e = 1. - abs(q); float ed = min(e.x * 1.4, e.y); vec2 g = fract(q * vec2(6., 4.)) - .5; float di = abs(g.x) + abs(g.y); t = mix(vec3(.36, .075, .050), vec3(.62, .50, .34), smoothstep(.03, .0, abs(di - .36)) + smoothstep(.13, .11, di) * .8);
    t = mix(t, vec3(.075, .115, .155), step(ed, .20)); t = mix(t, vec3(.66, .54, .38), step(abs(ed - .20), .016) + step(abs(ed - .07), .012)); t *= .80 + .30 * tn(vL.xz * 6.).b; }
  else if (vM > 26.5 && vM < 27.5) { glow = mix(vec3(1.25, .70, .27), vec3(.66, .29, .085), smoothstep(.0, .24, abs(vL.y - 1.17))) * (1.0 + .05 * sin(atan(vL.x - .40, vL.z + 4.92) * 44.)); t = vec3(.02); } // linen, brightest by its bulb
  else if (vM > 27.5 && vM < 28.5) { t = mix(vec3(.045, .13, .050), vec3(.17, .29, .095), hash(vU.z) * .7 + .3 * vU.x) * (.75 + .35 * smoothstep(.0, .25, abs(vU.y - .5))); spec = .35; gloss = 26.; }
  else if (vM > 29.5) { t = white * vec3(.80, .83, .90); t = mix(t, vec3(.23, .165, .125), .62 * smoothstep(.10, .04, abs(abs(vU.x) - .25))); t = mix(t, white, max(smoothstep(.80, 1., abs(vU.x)), smoothstep(150., 255., vL.z) + smoothstep(-170., -244., vL.z))); }
  else if (vM > 28.5) { t = vec3(.50, .215, .115) * (.82 + .3 * n1.g); }
  else if (vM > 21.5) { t = vec3(.86, .78, .66) * (.86 + .22 * n2.g); }
  else if (vM < 16.5) { t = vec3(.42, .062, .042) * (.78 + .4 * n1.g); spec = .25; }
  else { glow = warm(1.) * 2.6; }
  if (vM < 2.5 || (vM > 4.5 && vM < 5.5)) Ns = normalize(N + (n3 - .5) * .28 + (n2 - .5) * .22);
`;
