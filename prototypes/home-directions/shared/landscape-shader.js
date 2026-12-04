var WORLD_TERRAIN=`
uniform sampler2D uLand;
uniform vec3 uStrip;   /* where the table starts along the route, its columns per unit, and 1 / its columns */
uniform vec2 uSun;     /* the sun: how high (degrees) and which way */
uniform vec3 uView;    /* x 1 to fly down the river; y how high above the water (0: as usual); z the tilt */
vec4 land(float z, float row) {
  float u = (z - uStrip.x) * uStrip.y - .5, i = floor(u), f = u - i;
  f = f * f * (3. - 2. * f);
  float v = (row + .5) / 16.;
  return mix(texture2D(uLand, vec2((i + .5) * uStrip.z, v)), texture2D(uLand, vec2((i + 1.5) * uStrip.z, v)), f);
}
/* this picture point's land, read once: trees, grass, forest (two colours), rock, sand, water, petals */
vec4 G2, G3, G4, G5, G6, G7, G8, G9, G10;
void landHere(float z) {
  G2 = land(z, 2.); G3 = land(z, 3.); G4 = land(z, 4.); G5 = land(z, 5.); G6 = land(z, 6.);
  G7 = land(z, 7.); G8 = land(z, 8.); G9 = land(z, 9.); G10 = land(z, 10.);
}
/* where the river runs: it winds along the valley floor, swinging under the flight and back; and how
   wide a river this land has (0 none) */
float riverX(float z) { return pathX(z) + .07 * sin(z * 2.3 + 1.) + .03 * sin(z * 5.1); }
float riverAt(float z) { return land(z, 11.).x; }
float shape(vec2 x, float a) {
  float z = x.y;
  vec4 l0 = land(z, 0.), l1 = land(z, 1.);
  float m = n2(x * 1.9 + 31.);
  /* rolling country: soft swells instead of worn rock */
  a = mix(a, .16 + .52 * m + .12 * n2(x * 5.3 + 3.), l1.z);
  float v = smoothstep(.04, l0.y * 2., abs(x.x - pathX(z)));
  float h = a * l0.x * 1.5 * mix(l0.w * .5, 1., v);
  /* dunes: long crests of sand that lean with the wind */
  if (l1.y > .01) { float c = 1. - abs(sin(x.x * 24. + x.y * 9. + 5. * m)); h += l1.y * .04 * c * c * (.35 + .65 * n2(x * 2.7 + 9.)); }
  /* towers of rock, and islands where they stand in water */
  if (l1.w > .01) h += l1.w * .34 * smoothstep(.55, .66, n2(x * 4.3 + 11.)) * (.45 + .55 * n2(x * 9. + 3.));
  h += l0.z * .5 - .25;
  /* steps: mesas, canyon walls, sheer cliffs, terraced fields */
  if (l1.x > .01) { float s = h * 6. + .3 * m, fl = floor(s); h = mix(h, (fl + smoothstep(.7, .96, s - fl) - .3 * m) / 6., l1.x); }
  /* a river (founder, 2026-11-21): the valley floor comes down to a flat plain beside it, as a river
     valley's does, and the river runs across the plain in its own low banks */
  float rv = riverAt(z);
  if (rv > .01) {
    float d = abs(x.x - riverX(z)), wide = .014 + .016 * rv, on = smoothstep(.01, .3, rv);
    float rise = smoothstep(wide + .03, .45, d);
    h = mix(h, mix(.0025, h, rise * sqrt(rise)), on * step(.0025, h));
    h = mix(h, -.016 * smoothstep(wide + .03, wide * .4, d), smoothstep(wide + .03, wide * .8, d) * on);
  }
  return h;
}
`;var WORLD_BUILT=`
/* one tree in its cell: x = how far up its crown this point is (0 at its edge, 1 at its top), y = which tree;
   fo.xy = where this point is from the tree's trunk, in crowns' widths, fo.z its size. The wind leans each crown downwind,
   more in a gust, and each tree sways to its own beat. round: 0 a fir, 1 a broadleaf crown */
vec2 treeW(vec2 g, float on, float round, out vec3 fo) {
  vec2 id = floor(g);
  float size = .42 + .58 * tx(id + 13.);
  float which = tx(id + 77.);
  vec2 f = fract(g) - .5 - (vec2(tx(id), tx(id + 41.)) - .5) * .7;
  f -= WD * size * (.12 * GUST + .05 * sin(uTime * (1.5 + which) + which * 40.) * (.4 + GUST));
  fo = vec3(f / (.5 * size), size);
  /* a fir's outline is never a clean cone: its boughs stand out in tiers, the lower tiers wider, and
     the crown bulges here and thins there */
  float d = length(fo.xy);
  float tier = fract((1. - d) * 4.6 + which * 3.);
  d *= 1. - (1. - round) * (.16 * smoothstep(0., .75, tier) * smoothstep(1., .75, tier) * (.4 + .6 * d) + .14 * (n2(fo.xy * 2.1 + id * 3.7) - .5));
  float pine = max(0., 1. - d);
  return vec2(mix(pine, sqrt(max(0., 1. - d * d)), round) * size * step(1. - on, tx(id + 59.)), which);
}
/* the woods (founder, 2026-11-14: the trees looked like plastic beads): real trees of two sizes, standing in
   groves with clearings between: pines are tall points, broadleaf crowns are round and knobbly with leaf,
   bamboo is tall cane. x = the tree's height here, y = how far up its crown (0 to 1), z = which tree.
   TRF.xy: where this point is from that tree's trunk, in crowns' widths, on the ground's own axes;
   TRF.z: how tall that tree stands */
float TF;   /* how much of a tree's shape is drawn at this distance: all of it near, none far off */
vec3 TRF;
vec3 woods(vec2 x, vec4 g2) {
  if (g2.z < .02) return vec3(0.);
  GUST = gustAt(x);
  float round = smoothstep(.15, .5, g2.w), cane = smoothstep(.7, 1., g2.w);
  float open = smoothstep(.3, .55, .55 * n2(x * 13.) + .45 * n2(x * 41. + 5.) + .7 * (g2.z - .55));
  float on = .35 + .65 * g2.z;
  vec3 fa, fb;
  vec2 a = treeW(x * 74., on, round, fa), b = treeW(M2 * x * 131. + 17., on, round, fb);
  b.x *= .62;
  fb.z *= .62;
  vec2 t = a.x > b.x ? a : b;
  t.x *= open;
  float tall = mix(.028, .0125, round) * mix(1., 2.2, cane);
  /* the second grid is turned, so its offsets are turned back */
  TRF = a.x > b.x ? vec3(fa.xy, fa.z * tall * open) : vec3(fb.xy * M2, fb.z * tall * open);
  float leaf = round * (n2(x * 470.) - .5) * .34 * step(.001, t.x);
  return vec3(tall * t.x * (1. + leaf), t.x, t.y);
}
float treeBand(float h, float tl) { return smoothstep(tl, tl - .14, h) * smoothstep(.004, .03, h); }
/* herds (founder, 2026-11-14: "animals going across the landscape"): sheep, deer or dark horses grazing in
   the open grass, each herd drifting its own slow way and each animal wandering within it.
   x = how far up its back this point is (0 to 1), y = which herd */
vec2 beast(vec2 x) {
  vec2 hid = floor(x * 7.);
  float kind = tx(hid + 5.);
  if (tx(hid + 71.) < .62) return vec2(0., kind);
  float gathered = smoothstep(.5, .2, length(fract(x * 7.) - .5));
  vec2 g = x * 150. + vec2(uTime * .022 * (kind - .5), uTime * .01);
  vec2 id = floor(g), f = fract(g) - .5 - (vec2(tx(id + 3.), tx(id + 19.)) - .5) * .5;
  f -= .1 * vec2(sin(uTime * .3 + tx(id) * 6.3), cos(uTime * .23 + tx(id + 7.) * 6.3));
  float d = length(f * vec2(1.5, 3.2));
  return vec2(sqrt(max(0., 1. - d * d * 6.)) * step(.6, tx(id + 47.)) * gathered, kind);
}
/* where animals may stand: low open ground in a land that has meadows (m: how much) */
float pasture(float h, float m) { return step(.3, m) * smoothstep(.006, .014, h) * smoothstep(.3, .22, h); }
/* what stands on the ground at x, for the ray: a tree or an animal, whichever is taller */
float stands(vec2 x, float h, float fade) {
  if (fade < .01) return 0.;
  float up = 0.;
  vec4 g2 = land(x.y, 2.);
  up = max(up, woods(x, g2).x * treeBand(h, g2.x * 1.2) * fade);
  return max(up, beast(x).x * .0026 * pasture(h, land(x.y, 4.).a) * fade);
}
/* the finest ground: x = the ground itself with its cracks and ledges, y = what stands on it */
vec2 terrH2(vec2 x) {
  float h = terrD(x);
  float band = treeBand(h, G2.x * 1.2);
  float crag = (fbm(x * 23.) - .47) * .02 + (fbm(x * 71. + 5.) - .47) * .006;
  return vec2(h + (1. - band * G2.z) * crag * (1. - .85 * max(G6.w, G4.w)) * FINE, max(woods(x, G2).x * band * TF, beast(x).x * .0026 * pasture(h, G4.w) * TF));
}
`;var WORLD_ALBEDO=`
  h = terrD(p.xz);
  float tl = G2.x * 1.2, sl = G2.y * 1.5;
  vec3 wd = woods(p.xz, G2);
  float band = treeBand(h, tl);
  float flat1 = smoothstep(.36, .6, ng.y);
  /* close by, the ground is real photographs (world-tex.ts): rock, meadow, snow and stony earth, each with
     its own ledges and hollows; far off they melt into the land's own colour */
  vec3 rkC = vec3(1.), grC = rkC, snC = rkC, gdC = rkC, rkN = vec3(0.), grN = rkN, snN = rkN, gdN = rkN;
  float rkH = .5, snH = .5;
  if (t < 3.5) {
    rkC = rock3(p, ng, 6.); rkN = TN; rkH = TH;
    grC = flat2(uGrass, uGrassN, p.xz, 14.); grN = TN;
    snC = flat2(uSnow, uSnowN, p.xz, 5.); snN = TN; snH = TH;
    gdC = flat2(uGround, uGroundN, p.xz, 14.); gdN = TN;
  }
  /* far off a wood is one soft canopy; near, each tree is itself */
  float canopy = band * flat1 * smoothstep(0., .55, G2.z);
  /* grass takes the hollows in the rock first, and snow lies on its ledges */
  float mead = max(smoothstep(.8, .93, ng.y + .14 * (.5 - rkH)) * smoothstep(.2, .06, h + .05 * (r2 - .5)), G4.w * smoothstep(.5, .74, ng.y));
  float tree = mix(canopy * (1. - mead), smoothstep(.02, .14, wd.y * band), TF);
  float snow = smoothstep(sl, sl + .12, h + .2 * (r2 - .5) + .1 * (snH - .5)) * smoothstep(.4, .68, ng.y + .2 * (.5 - rkH));
  vec3 d1 = noised(p.xz * 34.), d2 = noised(p.xz * 97.);
  /* the ground tilts as its photographs do: every ledge, stone and drift catches the light */
  float soil = band * (1. - canopy) * (1. - mead) * (1. - G6.w);
  vec3 tilt = mix(mix(rkN * 2., gdN, max(soil, G6.w)), grN, mead);
  tilt = mix(tilt, snN, snow);
  vec3 nm = n;
  n = normalize(n + tilt * (1. - tree) * (1. - .7 * canopy));
  vec3 rock = G6.rgb * mix(.55, 1.2, r2) * (.85 + .3 * n2(vec2(h * 80. + r2 * 5., r * 2.))) * rkC;
  rock *= mix(.62, 1.08, smoothstep(.3, .75, ng.y));
  vec3 grass = G3.rgb * mix(.7, 1.2, r2) * grC;
  /* the gusts roll over the grass: where the wind presses it flat its paler side shows, a bright wave
     travelling downwind; close by, single tufts */
  float gust = gustAt(p.xz);
  grass *= mix(vec3(1.), vec3(1.3, 1.26, 1.), gust * .8) * mix(1., .78 + .44 * n2(p.xz * 640.), near * FINE);
  vec3 sand = G7.rgb * (.8 + .4 * r2) * gdC;
  vec3 alb = mix(rock, sand, G6.w * smoothstep(.4, .7, ng.y));
  /* under the trees: deep shade and leaf litter */
  alb = mix(alb, G4.rgb * (.55 + .3 * r), canopy);
  /* between the trees the ground is soil, needles and moss, never bare rock */
  alb = mix(alb, mix(G3.rgb * .75, vec3(.15, .11, .07), .4 + .3 * r) * (.8 + .4 * r2) * gdC, soil);
  alb = mix(alb, grass, mead * (1. - G6.w));
  /* a crown: its own green, dark at the foot and bright at the top, dabbed with leaf */
  vec3 crownFar = mix(G4.rgb, G5.rgb, .3 + .4 * r);
  vec3 crownNear = mix(G4.rgb, G5.rgb, .15 + .85 * wd.z) * mix(.5, 1.35, wd.y) * (.8 + .4 * n2(p.xz * 330.));
  /* a fir is a real fir (world-tex.ts: rendered from a scanned model): its branches, the dark between
     them, and the light each bough catches, seen from where the eye is */
  float fir = (1. - smoothstep(.15, .5, G2.w)) * tree * TF * uTex;
  vec3 fnw = n;
  float boughs = 0.;
  if (fir > .01) {
    vec3 vd = normalize(p - EYE);
    vec2 rt = normalize(vec2(vd.z, -vd.x));
    /* across: where the point is beside the trunk as the eye sees it; down: how far below the tip */
    vec2 suv = vec2((floor(wd.z * 4.) + .5 + .48 * clamp(dot(TRF.xy, rt), -1., 1.)) * .25, clamp(1. - (p.y - h) / max(TRF.z * band * TF, 1e-4), 0., 1.));
    vec3 fc = texture2D(uTree, suv).rgb, fs = texture2D(uTreeN, suv).rgb;
    boughs = smoothstep(.12, .6, fs.b);
    vec2 sn = fs.xy * 2. - 1.;
    fnw = normalize(vec3(rt.x, 0., rt.y) * sn.x + vec3(0., sn.y, 0.) - normalize(vec3(vd.x, 0., vd.z)) * sqrt(max(1. - dot(sn, sn), .05)));
    vec3 firC = mix(G4.rgb * .2, mix(G4.rgb, G5.rgb, .25 + .5 * wd.z) * ratio(fc) * 1.2, boughs);
    crownNear = mix(crownNear, firC, fir);
  }
  /* the top of a crown catches warm light (the way stylised foliage is painted: a gradient, a shaded foot, a lit top) */
  crownNear *= mix(vec3(1.), vec3(1.28, 1.16, .78), smoothstep(.55, 1., wd.y));
  /* now and then a spirit tree: silver-leaved by day, softly shining by night */
  float spirit = step(.985, wd.z);
  crownNear = mix(crownNear, vec3(dot(crownNear, vec3(.33))) * vec3(1.5, 1.85, 1.8), spirit * .7);
  alb = mix(alb, mix(crownFar, crownNear, TF), tree);
  /* close by, a broadleaf crown is clumps of leaves that each catch the light, and a fir its boughs */
  n = normalize(n + vec3(d1.y + .7 * d2.y, 0., d1.z + .7 * d2.z) * .5 * near * tree * TF * (1. - fir));
  n = normalize(mix(n, fnw, fir * boughs * .85));
  /* and a crown is lit as one soft mass, not leaf by leaf */
  n = normalize(mix(n, normalize(ng + vec3(0., .5, 0.)), .45 * PAINT * tree * TF * (1. - .7 * fir)));
  nm = normalize(mix(nm, normalize(ng + vec3(0., .5, 0.)), .45 * PAINT * tree * TF));
  float fl = G3.w;
  float bloom = smoothstep(.76 - .5 * fl, .9 - .44 * fl, n2(p.xz * 34. + 3.)) * mead * step(.01, fl) * (1. - G6.w) * (1. - tree);
  vec3 petal = mix(G9.rgb, G10.rgb, step(.5, n2(p.xz * 8.)));
  petal = mix(petal, .5 * (G9.rgb + G10.rgb) + vec3(.1, .08, .16), step(.72, n2(p.xz * 5. + 20.)));
  /* where a land is given over to flowers they grow as fields: each its own colour, in rows, with green lanes between */
  vec2 fq = p.xz * 5.5 + .3 * vec2(n2(p.xz * 3.), n2(p.xz * 3. + 9.));
  vec2 fi = floor(fq), fe = fract(fq);
  float fa = tx(fi + 7.) * 3.14159;
  float rows = .5 + .5 * sin(dot(p.xz, vec2(cos(fa), sin(fa))) * 620.);
  float lane = smoothstep(.0, .07, min(min(fe.x, 1. - fe.x), min(fe.y, 1. - fe.y)));
  float fields = smoothstep(.6, .9, fl);
  bloom = mix(bloom, mead * lane * step(.2, tx(fi + 3.)) * (1. - G6.w) * (1. - tree), fields);
  float pick = tx(fi + 11.);
  vec3 crop = pick < .4 ? G9.rgb : pick < .8 ? G10.rgb : .5 * (G9.rgb + G10.rgb) + vec3(.1, .08, .16);
  petal = mix(petal, crop * (.62 + .38 * mix(1., rows, FINE)), fields);
  alb = mix(alb, mix(grass, petal, .55 + .45 * r), bloom * .88);
  /* the shore: a beach of the land's sand (by a river only a narrow bank of gravel), dark and wet where
     the water reaches, wider where the waves are bigger */
  alb = mix(alb, sand, smoothstep(mix(.018 + .03 * G6.w, .0028, riverAt(p.z)), .0012, h));
  alb *= mix(.6, 1., smoothstep(.0004, .0025 + .005 * land(p.z, 11.).y, h));
  /* no two fields the same green: the colour wanders warm and cool, and the brush shows */
  float wander = n2(p.xz * 2.3 + 40.), stroke = fbm(p.xz * 16. + 9.);
  alb *= mix(vec3(.8, .92, 1.1), vec3(1.18, 1.04, .8), wander) * (.9 + .2 * stroke);
  /* calmer colour: a little of the green taken out, a little dusk-blue let in */
  alb = mix(alb, vec3(dot(alb, vec3(.3, .59, .11))) * vec3(.96, 1., 1.06), .2);
  alb = mix(alb, vec3(.78, .83, .9) * snC, snow * (1. - .55 * tree));
  /* the herds: pale sheep, brown deer, dark horses */
  vec2 bs = beast(p.xz);
  float isB = smoothstep(.05, .3, bs.x) * pasture(h, G4.w) * TF * (1. - tree);
  vec3 coat = bs.y < .4 ? vec3(.6, .58, .52) : bs.y < .75 ? vec3(.3, .19, .1) : vec3(.1, .08, .07);
  alb = mix(alb, coat * mix(.55, 1.15, bs.x), isB);
  float veg = clamp(max(max(tree, canopy), mead), 0., 1.) * (1. - snow) * (1. - isB);
  /* the foot of a tree stands in its own shade */
  ao *= mix(1., .55 + .45 * wd.y, tree * TF);
`;var WORLD_LIGHT=`
  /* leaves and grass let light through, so they turn from light to shade slowly */
  float lam = max(dot(n, KEY), 0.), wrapped = clamp((dot(n, KEY) + .45) / 1.45, 0., 1.);
  float dif = mix(lam, wrapped * wrapped, .75 * veg) * sh;
  /* the light gathers into a few soft steps over the land's big shapes, the way gouache is laid down;
     within each step the photographs' ledges and stones still catch it */
  float wm = clamp((dot(nm, KEY) + .45) / 1.45, 0., 1.), dm = mix(max(dot(nm, KEY), 0.), wm * wm, .75 * veg) * sh, q4 = dm * 4.;
  dif = max(dif + ((floor(q4) + smoothstep(.25, .75, fract(q4))) / 4. - dm) * PAINT, 0.);
  vec3 lin = KEYCOL * dif * 2.5 + AMB * (.4 + .4 * n.y) * ao;
  /* light thrown back up by the sunlit ground, and shade that leans to violet */
  lin += KEYCOL * (.1 + .1 * veg) * (1. - dif) * (.4 + .6 * sh);
  lin *= mix(vec3(1.), vec3(.84, .9, 1.22), (1. - dif) * VIOLET * DAY);
`;var WORLD_AIR=`
/* the look (founder, 2026-11-21: warm, and misty after it): HAZE dust in the air; FOGK low haze; MISTK
   valley mist; SHAFT beams of light; MOTES pollen and fireflies; WARM, SAT the grade; CLOUDK more cloud;
   PAINT light laid in soft steps; VIOLET shade leaning to violet */
const float HAZE = .1, FOGK = .7, MISTK = .6, SHAFT = 1., MOTES = 1.2, WARM = .55, SAT = 1.2, CLOUDK = .2, PAINT = .7, VIOLET = .7;
/* the air (founder, 2026-11-21: "lighting that looks and feels real"): sunlight crosses more air the lower
   the sun, so it reddens; the air scatters blue overhead and a white glow around the sun. BR is how much
   the air thins each colour, straight up; airm() how much air a ray crosses at that height (Kasten-Young) */
const vec3 BR = vec3(.040, .094, .229);
const float GLOW = 1.6;
float airm(float y) { float h = degrees(asin(clamp(y, -1., 1.))); return 1. / (max(y, 0.) + .50572 * pow(max(h, -2.) + 6.07995, -1.6364)); }
vec3 atmo(vec3 rd, vec3 L, float E) {
  float mu = dot(rd, L), up = clamp(rd.y, 0., 1.);
  vec3 ext = BR + HAZE;
  /* light reaching the high sky crossed less air than light reaching the horizon; and the sky overhead,
     lit again and again by the rest of the sky, is brighter than one bounce would make it */
  vec3 tl = exp(-ext * min(airm(L.y), 36.) * mix(1., .18, sqrt(up)));
  vec3 tv = (1. - exp(-ext * airm(rd.y))) * mix(1., 2.2, sqrt(up));
  /* the white glow around the sun is held back: uncapped, a low sun filled the horizon and every river
     that mirrors it with solid yellow (founder, 2026-11-26: "the sun bloom is way too much") */
  float g = .76, pm = min(.25 * (1. - g * g) / pow(1. + g * g - 2. * g * mu, 1.5), GLOW);
  vec3 sc = (BR * .75 * (1. + mu * mu) + HAZE * pm) / ext;
  return E * smoothstep(-.18, .0, L.y) * tl * sc * tv;
}
`;var WORLD_LIFE=`
  {
    /* light in the air (founder, 2026-11-21: "ray-marched lighting"): walk the ray through the low air and
       ask at each step whether the sun reaches it past the mountains. Where it does the air glows, most
       when looking toward the sun; where a ridge blocks it there is a lane of shade: real beams */
    float span = min(tend, 6.), beam = 0.;
    for (int i = 0; i < 4; i++) {
      float s = span * (float(i) + jit) / 4.;
      vec3 q = ro + rd * s;
      float lit = min(smoothstep(-.012, .03, q.y + KEY.y * .14 - terrL(q.xz + KEY.xz * .14)), smoothstep(-.02, .05, q.y + KEY.y * .7 - terrL(q.xz + KEY.xz * .7)));
      beam += lit * exp(-max(q.y, 0.) * 2.2);
    }
    float mu = dot(rd, KEY), pm = .25 * (1. - .5) / pow(1.5 - 1.4142 * mu, 1.5);
    col += KEYCOL * beam / 4. * span * (.012 + pm * .05) * SHAFT * (1. - .8 * uWx.x) * (1. - .5 * NIGHT);
  }
  {
    /* motes in the air, really out there (founder, 2026-11-21: "pollen, fireflies"): they sit on sheets
       across the route that the camera flies through, so near ones are big and soft and pass quickly, far
       ones are small and slow. Pollen catches the sun by day; by night fireflies blink low over the grass */
    const float SP = .07;
    float z0 = floor(ro.z / SP), pix = 2. / (uRes.y * lens), mo = 0., ff = 0.;
    for (int i = 1; i <= 6; i++) {
      float zi = (z0 + float(i)) * SP, tt = (zi - ro.z) / max(rd.z, .05);
      if (tt > tend) break;
      vec3 q = ro + rd * tt;
      vec2 g = q.xy * 30. + vec2(uTime * .06, sin(uTime * .2 + zi * 3.) * .3 - uTime * .02);
      vec2 id = floor(g), cell = id + vec2(zi * 37.1, zi * 11.7);
      vec2 c = (vec2(tx(cell), tx(cell + 41.)) - .5) * .7 + .18 * vec2(sin(uTime * .6 + tx(cell + 3.) * 6.3), cos(uTime * .45 + tx(cell + 9.) * 6.3));
      float d = length(fract(g) - .5 - c) / 30., r = .0003 + .0004 * tx(cell + 17.), px = pix * tt;
      float dot1 = smoothstep(r + px, r - px, d) * r * r / ((r + px) * (r + px));
      float fade = smoothstep(.03, .1, tt) * smoothstep(6. * SP, 4. * SP, tt);
      float on = step(.82, tx(cell + 23.)) * fade;
      mo += dot1 * on;
      /* fireflies stay near the ground and glow on and off */
      float near = NIGHT > .01 ? smoothstep(.07, .0, q.y - terrL(q.xz)) : 0., blink = pow(max(sin(uTime * (1.1 + tx(cell + 5.)) + tx(cell + 7.) * 6.3), 0.), 3.);
      ff += (dot1 * 2. + .5 * exp(-d / max(r * 2.5, px))) * on * near * blink;
    }
    float fwd = pow(max(dot(rd, KEY), 0.), 4.);
    col += (KEYCOL * (.25 + 2. * fwd) + AMB * .2) * mo * MOTES * (1. - NIGHT) * (1. - uWx.y);
    col += vec3(.85, 1., .4) * .5 * ff * MOTES * NIGHT * (1. - uWx.y);
    /* spirit lights: a few pale lanterns of light that rise slowly and sway, from dusk through the night */
    vec2 og = vec2(uv.x * 2.6 + .25 * sin(uTime * .13 + uv.y * 2.), uv.y * 2.6 - uTime * .035);
    vec2 oid = floor(og), of = fract(og) - .5 - (vec2(tx(oid + 3.), tx(oid + 21.)) - .5) * .7;
    float od = length(of);
    float orb = (smoothstep(.05, .0, od) + .35 * exp(-od * 9.)) * step(.78, tx(oid + 13.)) * (.6 + .4 * sin(uTime * .5 + tx(oid) * 6.3));
    col += vec3(.55, .85, 1.) * orb * (.1 + .2 * LOW) * NIGHT * MOTES * (1. - uWx.y);
  }
`;var WORLD_TEX=`
uniform sampler2D uRock, uRockN, uGrass, uGrassN, uSnow, uSnowN, uGround, uGroundN;
/* the firs: four trees side by side, each from its tip (top) to the foot of its crown; tilt in red and
   green (across, up), and in blue how much of the tree is there */
uniform sampler2D uTree, uTreeN;
uniform float uTex;   /* 0 until the photographs have arrived, then 1 */
vec3 EYE;             /* where the eye is */
/* a photograph's colour, as a ratio to its own average: 1 is the land's own colour */
vec3 ratio(vec3 c) { return exp2((c * 255. - 128.) / 40. * uTex); }
/* each photograph is laid twice, the second copy four times larger and turned (M2) against the first,
   so neither shows a repeat */
/* after reading a photograph: TN is how its surface tilts there (to add to the ground's own slope), TH how
   high it stands (0 to 1) */
vec3 TN;
float TH;
/* a photograph laid flat on the ground: meadow, snow, stony earth */
vec3 flat2(sampler2D c, sampler2D m, vec2 x, float s) {
  vec2 a = x * s, b = M2 * x * (s * .23) + .31;
  vec3 ma = texture2D(m, a).rgb - .5, mb = texture2D(m, b).rgb - .5;
  /* the photographs' tilts point up the picture, which on the ground is toward -z; the larger copy's
     are turned back */
  vec2 tb = vec2(mb.x, -mb.y) * M2;
  TN = vec3(ma.x + .6 * tb.x, 0., -ma.y + .6 * tb.y) * uTex;
  TH = .5 + .6 * (ma.z + .6 * mb.z) * uTex;
  return ratio(texture2D(c, a).rgb) * mix(vec3(1.), ratio(texture2D(c, b).rgb), .6);
}
/* rock stands on every slope, so its photograph is laid from three sides (on a cliff it hangs the right
   way up) and the three are blended by which way the slope faces */
vec3 rock3(vec3 p, vec3 n, float s) {
  vec3 w = n * n;
  w *= w;
  w /= w.x + w.y + w.z;
  vec2 ux = vec2(p.z, -p.y) * s, uy = p.xz * s, uz = vec2(p.x, -p.y) * s;
  vec2 vx = ux * .23 + .31, vy = M2 * uy * .23 + .31, vz = uz * .23 + .31;
  vec3 mx = texture2D(uRockN, ux).rgb + .6 * texture2D(uRockN, vx).rgb - .8;
  vec3 mz = texture2D(uRockN, uz).rgb + .6 * texture2D(uRockN, vz).rgb - .8;
  vec3 ma = texture2D(uRockN, uy).rgb - .5, mb = texture2D(uRockN, vy).rgb - .5;
  vec2 ty = vec2(ma.x, -ma.y) + .6 * vec2(mb.x, -mb.y) * M2;
  TN = (vec3(0., mx.y, mx.x) * w.x + vec3(ty.x, 0., ty.y) * w.y + vec3(mz.x, mz.y, 0.) * w.z) * uTex;
  TH = .5 + .6 * (mx.z * w.x + (ma.z + .6 * mb.z) * w.y + mz.z * w.z) * uTex;
  vec3 cx = ratio(texture2D(uRock, ux).rgb) * mix(vec3(1.), ratio(texture2D(uRock, vx).rgb), .6);
  vec3 cy = ratio(texture2D(uRock, uy).rgb) * mix(vec3(1.), ratio(texture2D(uRock, vy).rgb), .6);
  vec3 cz = ratio(texture2D(uRock, uz).rgb) * mix(vec3(1.), ratio(texture2D(uRock, vz).rgb), .6);
  return cx * w.x + cy * w.y + cz * w.z;
}
`;var WORLD_SEA=`
uniform sampler2D uWaves;   /* the sea's surface: slope across (r) and along (g) the wind, height (b) */
vec3 wav(vec2 uv) { vec3 t = texture2D(uWaves, uv).rgb; return vec3(t.xy * 2. - 1., t.z); }
/* the waves in the file run along +x, turned a little: this way */
const vec2 WIND = vec2(.969, .247);

vec3 sea(vec3 p, vec3 rd, float tw, float jit) {
  vec2 w = p.xz;
  vec4 w8 = land(p.z, 8.), w7 = land(p.z, 7.);
  vec4 w11 = land(p.z, 11.);
  float riv = w11.x, waves = w11.y;
  float ice = land(p.z, 9.).a, clearv = w8.a;
  /* the same ground the picture's ray meets (terrM), so the water's edge, its shallows and its foam sit
     where the shore is drawn */
  float depth = -terrM(w);
  float T = uTime;
  /* inside a river's banks the water runs down the valley, rippled and streaming */
  float inRiver = riv * smoothstep(.07, .03, abs(w.x - riverX(w.y)));
  float rough = mix(waves, .15, inRiver);
  /* the wind ruffles the water in patches and leaves calm lanes between */
  float slick = mix(.3, 1., smoothstep(.3, .72, n2(w * 2.6 + T * .015)));
  /* three sizes of wave, each moving downwind at its own speed: swell (about 60 m), chop (15 m) and
     ripples (4 m); each size's slope is turned back from its own copy to the ground's axes */
  vec3 a = wav(w * 1.1 + WIND * T * .011), b = wav(M2 * w * 4.2 + WIND * T * .022), c = wav(M2 * M2 * w * 15. + WIND * T * .04);
  vec2 sl = a.xy * (.05 + .32 * rough) + (b.xy * M2) * (.08 + .2 * rough) * slick + (c.xy * M2 * M2) * .1 * mix(.5, 1., slick);
  float crest = a.z * .55 + b.z * .45;
  if (riv > .01) {
    vec3 rb = wav(vec2(w.x * 9., w.y * 3.5 - T * .05)), rc = wav(vec2(w.x * 31., w.y * 11. - T * .12) + .37);
    sl = mix(sl, rb.xy * vec2(.09, .14) + rc.xy * .08, inRiver);
    crest = mix(crest, rb.z, inRiver);
  }
  sl *= 1. - ice;
  vec3 n = normalize(vec3(-sl.x, 1., -sl.y));
  /* how soft the mirror is: rough water, and far water whose waves are smaller than the eye can see */
  float r = clamp(.025 + .1 * rough * slick + tw * .04 * (rough + .15), .02, .45);

  /* what it mirrors: the shore if the reflected ray meets land, else the sky and its clouds */
  vec3 rr = reflect(rd, n); rr.y = abs(rr.y) + .002; rr = normalize(rr);
  vec3 refl = sky(rr, .25);
  float rt = .03, rhit = -1.;
  for (int i = 0; i < 20; i++) {
    vec3 q = p + rr * rt;
    float h = q.y - terrL(q.xz);
    if (h < .003 * rt) { rhit = rt; break; }
    rt += h * .6 + .004;
    if (rt > 5.) break;
  }
  if (rhit > 0.) {
    vec3 q = p + rr * rhit;
    vec4 m2 = land(q.z, 2.), m3 = land(q.z, 3.), m4 = land(q.z, 4.), m6 = land(q.z, 6.);
    float mt = m2.x * 1.2, ms = m2.y * 1.5;
    vec3 shore = mix(m6.rgb * .8, mix(m3.rgb, m4.rgb * 1.7, m2.z), smoothstep(mt, mt - .16, q.y));
    shore = mix(shore, vec3(.78, .83, .9), smoothstep(ms, ms + .12, q.y));
    /* slopes that face the sun are bright in the mirror too */
    float face = clamp(.6 + 9. * (q.y - terrL(q.xz + KEY.xz * .03)), .15, 1.3);
    shore *= KEYCOL * face * 1.5 + AMB * .6;
    refl = haze(shore, q, rr, rhit + tw);
  } else {
    vec4 cr = clouds(p, rr, 9., jit);
    refl = refl * (1. - cr.a) + cr.rgb;
  }
  /* a rough surface mirrors a blur: the sky's own soft colour, and the shore's shapes lose their edges */
  refl = mix(refl, skyBase(normalize(vec3(rr.x, rr.y + .35, rr.z))) * .9, min(r * 1.6, .6));
  float cv = max(dot(-rd, n), 0.);
  float fres = (.02 + .98 * pow(1. - cv, 5.)) * mix(1., .75, r);

  /* what lies under it, seen through it: down to the bed and back, the water swallows red first */
  float cosT = sqrt(1. - (1. - cv * cv) / 1.77);
  float path = max(depth, 0.) * (1. + 1. / max(cosT, .2));
  /* (the world's water is deeper than real water: a lagoon here is fifty metres deep, so the water is
     made clearer than real water by the same measure) */
  vec3 eat = mix(vec3(2.4, 1.5, 1.3), vec3(.42, .065, .034), clearv) * 350.;
  vec3 through = exp(-eat * path);
  vec3 lit = AMB * 1.15 + KEYCOL * .5 * max(KEY.y, 0.);
  /* deep water takes the land's own water colour: turquoise lagoons, teal fjords, green lakes */
  vec3 deep = w8.rgb * mix(.5, .62, clearv) * lit;
  /* the bed: sand, and coral beds under clear shallow water; light focused by the waves dances on it */
  vec2 bw = w + n.xz * depth * .6;
  float reefBed = w7.a * smoothstep(.1, .012, depth) * smoothstep(.46, .6, n2(bw * 13. + 2.));
  vec3 coral = mix(vec3(.5, .16, .2), vec3(.55, .32, .08), step(.5, n2(bw * 37.)));
  coral = mix(coral, vec3(.3, .16, .46), step(.74, n2(bw * 29. + 8.)));
  vec3 bedC = mix(w7.rgb, coral * (.5 + .7 * n2(bw * 90.)), reefBed * .8);
  float caus = smoothstep(.09, .0, abs(wav(bw * 52. + WIND * T * .03).z - wav(M2 * bw * 47. - WIND * T * .026).z));
  bedC *= AMB * .7 + KEYCOL * max(KEY.y, 0.) * (1. + 2.2 * caus * clearv);
  /* fish: small dark shapes in shoals under the shallows, all swimming one way; a few are gold in clear water */
  vec2 fg = w * 46. + vec2(T * .22, .12 * sin(T * .4 + w.x * 9.)), fid = floor(fg);
  vec2 ff = fract(fg) - .5 - (vec2(tx(fid + 3.), tx(fid + 19.)) - .5) * .6;
  float shoal = smoothstep(.5, .66, n2(w * 5. + vec2(T * .01, 4.)));
  float fish = smoothstep(.16, .06, length(ff * vec2(1., 3.))) * step(.5, tx(fid + 47.)) * shoal * smoothstep(.004, .02, depth) * smoothstep(.16, .05, depth) * (1. - ice) * clearv;
  vec3 body = bedC * through + deep * (1. - through);
  body = mix(body, mix(body * .25, vec3(.8, .3, .06) * lit, step(.8, tx(fid + 61.))), fish * .8);
  /* where a wave's crest stands between the eye and the sun, light shines through it, green-blue */
  body += mix(w8.rgb, vec3(.05, .35, .3), .5) * KEYCOL * pow(max(dot(rd, KEY), 0.), 3.) * max(crest - .5, 0.) * 1.6 * (.3 + rough);

  /* ice: a frozen lake, pale and dull, with long cracks; it mirrors much less */
  float crack = smoothstep(.03, .0, abs(n2(w * 9.) - .5)) + .6 * smoothstep(.02, .0, abs(n2(w * 23. + 4.) - .5));
  vec3 frozen = mix(vec3(.62, .72, .8), vec3(.3, .44, .56), clamp(crack, 0., 1.)) * (AMB * .9 + KEYCOL * .7);
  vec3 col = mix(mix(body, refl, fres), mix(frozen, refl, fres * .35), ice);

  /* sunlight glitters: each facet that tilts the sun to the eye flashes (GGX); far off they merge into a path */
  vec3 hv = normalize(SUN - rd), hm = normalize(MOON - rd);
  float a2 = r * r, nh = max(dot(n, hv), 0.), nm = max(dot(n, hm), 0.);
  float dS = a2 / (3.14159 * pow(nh * nh * (a2 - 1.) + 1., 2.)), dM = a2 / (3.14159 * pow(nm * nm * (a2 - 1.) + 1., 2.));
  float fs = .02 + .98 * pow(1. - max(dot(hv, -rd), 0.), 5.);
  col += (SUNCOL * dS * fs * .6 + NIGHT * vec3(.5, .6, .8) * dM * .012) * (1. - .7 * ice);

  /* foam: surf running up the beaches in lines, the open sea breaking white in a wind, a river along its banks */
  float surf = mix(.0012, .009, rough), lace = smoothstep(.42, .72, wav(w * 70. + WIND * T * .05).z);
  float runIn = fract(depth / surf * 1.6 + T * .2 + .35 * n2(w * 16.));
  float foam = smoothstep(surf, 0., depth) * (smoothstep(.72, .97, runIn) * lace * (1. - inRiver) + smoothstep(surf * .3, 0., depth) * mix(1., lace, inRiver));
  foam += smoothstep(.62, .86, crest) * smoothstep(.45, 1., rough) * slick * smoothstep(.3, .6, lace) * .8;
  /* a river's foam is a thin broken line along its banks, streaming with the current, not a band */
  foam += inRiver * (smoothstep(.72, .92, crest) * .35 + smoothstep(.003, .0, depth) * .45 * smoothstep(.3, .7, n2(vec2(w.x * 40., w.y * 40. - T * .7)))) * lace;
  foam = clamp(foam, 0., 1.) * (1. - ice);
  col = mix(col, vec3(.92, .94, .95) * (AMB * .95 + KEYCOL * (.4 + .8 * max(KEY.y, 0.))), foam * .85);
  /* by night the sea shines blue where it breaks on the shore, and in patches where it is stirred */
  col += NIGHT * vec3(.08, .55, .8) * (smoothstep(surf * 1.5, .0, depth) * .5 * smoothstep(.0, .03, max(depth, -terrL(w + vec2(0., .05)))) + .05 * smoothstep(.6, .8, n2(w * 9. + T * .05)) * smoothstep(.1, .0, depth)) * (1. - ice) * (1. - inRiver);

  /* swans near the shore, each trailing a wake; none on a river, where the eye rides so low that a swan
     was a white blob (found 2026-12-03) */
  vec2 sg = w * 16. + vec2(T * .02, 0.), sid = floor(sg);
  vec2 sf = fract(sg) - .5 - (vec2(tx(sid + 3.), tx(sid + 17.)) - .5) * .6;
  float swan = step(.8, tx(sid + 43.)) * smoothstep(.004, .012, depth) * smoothstep(.1, .05, depth) * (1. - ice) * (1. - smoothstep(0., .2, riv));
  float bird = max(smoothstep(.07, .045, length(sf * vec2(1., 1.7))), smoothstep(.03, .015, length(sf - vec2(.07, 0.))));
  float wake = smoothstep(.02, .0, abs(abs(sf.y) + (sf.x + .05) * .5)) * step(sf.x, -.05) * smoothstep(-.45, -.1, sf.x);
  col += (AMB + KEYCOL) * .12 * wake * swan;
  col = mix(col, vec3(.95, .94, .9) * (AMB * .9 + KEYCOL), bird * swan);
  return col;
}
`;var VERT=`attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;var FRAG=`
precision highp float;
uniform vec2 uRes;
uniform float uTime, uP, uNight, uIntro;
uniform sampler2D uNoise;
/* the visitor's weather (founder, 2026-11-14): x cloud cover, y rain, z mist, w snow, each 0 to 1 */
uniform vec4 uWx;
/* the portals' endless world (founder, 2026-11-14): the engine sets WORLD, and uWorld is how far the camera
   has flown through land that is made up as it goes (world.ts, world-glsl.ts) */
uniform float uWorld;

const mat2 M2 = mat2(.8, -.6, .6, .8);
#ifdef WORLD
const float CB = 1.55, CT = 1.9;   /* the cloud deck: bottom and top, above the highest peaks */
#else
const float CB = 1.05, CT = 1.3;   /* the cloud deck: bottom and top */
#endif

vec3 SUN, MOON, KEY, SUNCOL, KEYCOL, AMB;
float DAY, NIGHT, LOW, FINE, XM, XA;   /* XM, XA: extra mist and aurora while the opening plays */
#ifdef WORLD
${WORLD_AIR}
#endif

float tx(vec2 p) { return texture2D(uNoise, (p + .5) / 256.).r; }
float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return texture2D(uNoise, (i + f + .5) / 256.).r; }
vec3 noised(vec2 x) {
  vec2 p = floor(x), f = fract(x), u = f * f * (3. - 2. * f);
  float a = tx(p), b = tx(p + vec2(1., 0.)), c = tx(p + vec2(0., 1.)), d = tx(p + vec2(1., 1.));
  return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, 6. * f * (1. - f) * (vec2(b - a, c - a) + (a - b - c + d) * u.yx));
}
float fbm(vec2 p) { float a = 0., b = .5; for (int i = 0; i < 5; i++) { a += b * n2(p); p = M2 * p * 2.02; b *= .5; } return a; }
#ifdef WORLD
/* the wind: one way across the whole world, in gusts that roll over the grass and lean the trees */
const vec2 WD = vec2(.8, .6);
float GUST;
float gustAt(vec2 x) { return smoothstep(.3, .85, .65 * n2(x * 3.2 - WD * uTime * .32) + .35 * n2(x * 9. - WD * uTime * .7)); }
#endif

/* the route: the valley the camera follows, from the high peaks (z = 0) to the open sea (z > 8) */
float pathX(float z) { return .5 * sin(z * .55) + .22 * sin(z * 1.4 + 1.3); }
#ifdef WORLD
${WORLD_TERRAIN}
#else
float lowAt(float z) { return smoothstep(1.2, 4.2, z); }
float shape(vec2 x, float a) {
  float z = x.y;
  float sea = smoothstep(6.3, 8.4, z);
  float wet = smoothstep(3.9, 4.8, z);
  float amp = mix(1.25, .42, sea);
  float lift = mix(.3, -.2, smoothstep(1.2, 4.2, z)) - .1 * sea;
  float v = smoothstep(.04, mix(.8, 1.35, wet), abs(x.x - pathX(z)));
  return a * amp * mix(mix(.3, .05, wet), 1., v) + lift;
}
#endif
#define TERR(NAME, OCT) float NAME(vec2 x) { vec2 p = x; float a = 0., b = 1.; vec2 d = vec2(0.); for (int i = 0; i < OCT; i++) { vec3 n = noised(p); d += n.yz; a += b * n.x / (1. + dot(d, d)); b *= .5; p = M2 * p * 2.; } return shape(x, a); }
TERR(terrL, 3)
TERR(terrM, 6)
TERR(terrD, 10)
/* the finest version adds the bumps of a forest canopy below the tree line */
/* one tree: a cone somewhere in its cell, of its own height; some cells are clearings (dens: how few) */
vec2 treeCell(vec2 g, float dens) {
  vec2 id = floor(g), f = fract(g) - .5 - (vec2(tx(id), tx(id + 41.)) - .5) * .8;
  float size = tx(id + 13.);
  return vec2(max(0., 1. - length(f) * (2.2 + 1.6 * size)) * (.45 + .85 * size) * step(1. - dens, tx(id + 59.)), tx(id + 77.));
}
/* the forest: two sizes of tree laid over each other, thinning out in patches */
vec2 treeAt(vec2 x, float dens) {
  vec2 a = treeCell(x * 190., dens), b = treeCell(M2 * x * 330. + 17., dens);
  float patchy = smoothstep(.3, .62, n2(x * 21.));
  return vec2(max(a.x, b.x * .7) * mix(.35, 1., patchy), a.x > b.x * .7 ? a.y : b.y);
}
#ifdef WORLD
${WORLD_BUILT}
#else
float terrH(vec2 x) {
  float h = terrD(x);
  float low = lowAt(x.y);
  float band = smoothstep(mix(.74, .5, low), mix(.6, .36, low), h) * smoothstep(.004, .03, h);
  /* bare rock is cracked and ledged; the forest floor carries its trees */
  float crag = (fbm(x * 23.) - .47) * .02 + (fbm(x * 71. + 5.) - .47) * .006;
  return h + (band * .0056 * treeAt(x, .72).x + (1. - band) * crag) * FINE;
}
#endif

vec3 dirFrom(float elev, float az) { float e = radians(elev), a = radians(az); return vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e)); }

/* the sky without the sun's disc or the stars: also the colour of the haze */
vec3 skyBase(vec3 rd) {
  float y = max(rd.y, 0.);
  float mu = max(dot(rd, SUN), 0.);
#ifdef WORLD
  /* sunlight and moonlight scattered by the air; after sunset the high sky keeps a deep blue a while */
  vec3 air = atmo(rd, SUN, 3.) + atmo(rd, MOON, .05) * vec3(.75, .9, 1.25) + vec3(.003, .005, .014);
  /* after sunset the high sky keeps a deep blue a while (the ozone's blue hour) */
  air += vec3(.05, .11, .3) * smoothstep(-.24, -.02, SUN.y) * (1. - DAY) * sqrt(y);
  return air + SUNCOL * pow(mu, 300.) * .4;
#endif
  vec3 zen = mix(vec3(.006, .011, .03), vec3(.09, .26, .62), DAY);
  vec3 hor = mix(vec3(.016, .026, .06), vec3(.56, .72, .9), DAY);
  vec3 c = mix(hor, zen, pow(y, .45));
  vec3 warm = mix(vec3(1., .34, .1), vec3(1., .66, .34), min(y * 3., 1.));
  c = mix(c, warm, LOW * pow(1. - y, 5.) * (.3 + .7 * pow(mu, 1.5)));
  c += vec3(.8, .3, .5) * .1 * LOW * pow(1. - y, 3.) * (1. - mu);
  c += SUNCOL * (pow(mu, 90.) * .7 + pow(mu, 14.) * .22 + pow(mu, 4.) * .1);
  c += vec3(.5, .62, .9) * .05 * NIGHT * pow(max(dot(rd, MOON), 0.), 24.);
  return c;
}
vec3 aurora(vec3 rd) {
  vec3 c = vec3(0.);
  if (rd.y < .04) return c;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float hgt = 2.4 + fi * .5;
    vec2 q = rd.xz * (hgt / (rd.y + .1));
    float wave = q.y * .28 + 1.6 * n2(vec2(q.x * .18 + uTime * .012, fi * 3.7)) + fi * .9;
    float band = exp(-pow(sin(wave) * 3.2, 2.));
    float rays = .45 + .55 * n2(vec2(q.x * 3.5 + uTime * .05, q.y * .2 + fi));
    c += mix(vec3(.1, 1., .45), vec3(.5, .25, .95), fi / 5.) * band * rays;
  }
  return c * .085 * smoothstep(.04, .3, rd.y) * smoothstep(1., .5, rd.y);
}
vec3 sky(vec3 rd, float sharp) {
  vec3 c = skyBase(rd);
  float mu = max(dot(rd, SUN), 0.);
  c += SUNCOL * smoothstep(.99985, .99996, mu) * 30.;
  if (NIGHT > .01 && rd.y > 0.) {
    /* stars, the band of the galaxy, the northern lights and the moon */
    vec2 g = rd.xz / (rd.y + .6) * 150.;
    vec2 id = floor(g), f = fract(g) - .5;
    float h = tx(id), h2 = tx(id + 91.);
    float star = smoothstep(.22, 0., length(f + (vec2(h2, tx(id + 37.)) - .5) * .6)) * pow(h, 34.) * (10. + 50. * h2) * sharp;
    star *= .7 + .3 * sin(uTime * (1. + h2 * 3.) + h * 40.);
    float band = exp(-pow(dot(rd, normalize(vec3(.62, .25, -.74))) * 4.2, 2.));
    c += NIGHT * (vec3(.9, .95, 1.) * star + vec3(.5, .56, .8) * band * (.03 + .09 * fbm(g * .045)));
#ifdef WORLD
    float amt = max(.12, land(uWorld + 2., 9.).a);
#else
    float amt = smoothstep(.2, .34, uP) * smoothstep(.82, .62, uP);
#endif
    c += NIGHT * max(amt, XA) * (1. + 1.8 * XA) * aurora(rd);
    float mm = max(dot(rd, MOON), 0.);
    c += NIGHT * vec3(.95, .97, 1.) * (smoothstep(.99962, .99974, mm) * 2.2 + pow(mm, 900.) * .25);
  }
  return c;
}

/* clouds: a soft deck the camera starts above and sinks through */
#ifdef WORLD
float cover(float z) { return mix(.2 + CLOUDK + .24 * n2(vec2(z * .11, 3.)), .97, uWx.x); }
#else
float cover(float z) { return mix(mix(.6, .42, smoothstep(1.6, 3.2, z)) + .06 * smoothstep(6.5, 9., z), .97, uWx.x); }
#endif
float cdens(vec3 p) {
  float hh = (p.y - CB) / (CT - CB);
  float prof = smoothstep(0., .22, hh) * smoothstep(1., .45, hh);
  vec2 q = p.xz * 1.15 + vec2(uTime * .016, uTime * .005);
#ifdef WORLD
  /* real cumulus: a flat base, a heaped top, and edges torn ragged by smaller eddies, not soft ovals */
  prof = smoothstep(0., .07, hh) * smoothstep(1., .3, hh * (1.25 - .5 * n2(q * 2.3)));
  float f = fbm(q + p.y * .35) - .3 * (.6 * n2(q * 6.3 + p.y * 3. + uTime * .03) + .4 * n2(q * 15.1 - uTime * .02)) + .12;
  return clamp((f - (1. - cover(p.z))) * 7., 0., 1.) * prof;
#else
  float f = fbm(q + p.y * .35) + .2 * n2(q * 7. + p.y * 4. + uTime * .02) - .1;
  return clamp((f - (1. - cover(p.z))) * 4.5, 0., 1.) * prof;
#endif
}
vec4 clouds(vec3 ro, vec3 rd, float tmax, float jit) {
  float ta = (CB - ro.y) / rd.y, tb = (CT - ro.y) / rd.y;
  float t0 = max(min(ta, tb), 0.), t1 = min(min(max(ta, tb), tmax), t0 + 7.);
  vec4 acc = vec4(0.);
  if (t1 <= t0) return acc;
  vec3 lit = KEYCOL * 1.15 + AMB * .55, shade = AMB * .55 + KEYCOL * .06, far = skyBase(vec3(rd.x, .03, rd.z));
#ifdef WORLD
  /* a cloud is brightest at its edges when the sun is behind it */
  float fwd = max(dot(rd, KEY), 0.);
  lit = KEYCOL * (1. + 1.4 * pow(fwd, 6.) + .6 * pow(fwd, 40.)) + AMB * .7;
  shade = AMB * .7 + KEYCOL * .1;
#endif
  float last = t0;
  for (int i = 0; i < 24; i++) {
    float k = (float(i) + jit) / 24.;
    float t = t0 + (t1 - t0) * k * k;
    float dt = t - last; last = t;
    vec3 p = ro + rd * t;
    float d = cdens(p);
    if (d > .01) {
      float dl = cdens(p + KEY * .09);
      vec3 c = mix(shade, lit, clamp(1. - dl * 1.25, 0., 1.));
      c = mix(c, far, 1. - exp(-t * t * .02));
      float a = (1. - exp(-d * max(dt, .01) * 20.)) * (1. - acc.a);
      acc += vec4(c * a, a);
      if (acc.a > .98) break;
    }
  }
  return acc;
}

float shadow(vec3 p) {
  float s = 1., t = .012;
  for (int i = 0; i < 12; i++) {
    float h = p.y + KEY.y * t - terrL(p.xz + KEY.xz * t);
    s = min(s, 10. * h / t);
    t += clamp(h, .012, .12);
    if (s < .02) break;
  }
  return clamp(s, 0., 1.);
}

#ifdef WORLD
${WORLD_TEX}
#endif
vec3 ground(vec3 p, float t) {
  float e = .0009 * t + .0004;
  FINE = clamp(1.6 - t * .55, 0., 1.);
#ifdef WORLD
  landHere(p.z);
  TF = clamp(1.7 - t * .6, 0., 1.);
  vec2 hx0 = terrH2(p.xz - vec2(e, 0.)), hx1 = terrH2(p.xz + vec2(e, 0.)), hz0 = terrH2(p.xz - vec2(0., e)), hz1 = terrH2(p.xz + vec2(0., e));
  vec3 ng = normalize(vec3(hx0.x - hx1.x, 2. * e, hz0.x - hz1.x));
  vec3 n = normalize(vec3(hx0.x + hx0.y - hx1.x - hx1.y, 2. * e, hz0.x + hz0.y - hz1.x - hz1.y));
#else
  vec3 n = normalize(vec3(terrH(p.xz - vec2(e, 0.)) - terrH(p.xz + vec2(e, 0.)), 2. * e, terrH(p.xz - vec2(0., e)) - terrH(p.xz + vec2(0., e))));
#endif
  float h = p.y, r = n2(p.xz * 46.), r2 = fbm(p.xz * 7.);
  float near = 1. / (1. + t * t * .5);
  float ao = clamp(.8 + (h - terrL(p.xz)) * 3.2, .38, 1.12);
#ifdef WORLD
${WORLD_ALBEDO}
#else
  float low = lowAt(p.z);
  float tl = mix(.74, .5, low), sl = mix(.8, .7, low);
  float tree = smoothstep(tl, tl - .16, h + .16 * (r2 - .5)) * smoothstep(.36, .6, n.y);
  float mead = smoothstep(.8, .93, n.y) * smoothstep(.2, .06, h + .05 * (r2 - .5));
  float snow = smoothstep(sl, sl + .12, h + .2 * (r2 - .5)) * smoothstep(.4, .68, n.y);
  /* the grain of the rock: small ledges and cracks that catch the light, fading with distance */
  vec3 d1 = noised(p.xz * 34.), d2 = noised(p.xz * 97.);
  n = normalize(n + vec3(d1.y + .6 * d2.y, 0., d1.z + .6 * d2.z) * .26 * near * (1. - tree) * (1. - snow * .7));
  vec3 rock = mix(vec3(.07, .066, .064), vec3(.25, .21, .17), r2) * (.7 + .6 * n2(vec2(h * 80. + r2 * 5., r * 2.)));
  rock *= mix(.62, 1.08, smoothstep(.3, .75, n.y));
  vec2 tr = treeAt(p.xz, .72);
  vec3 forest = mix(vec3(.01, .034, .016), vec3(.045, .085, .024), mix(r, .3 * r + .7 * tr.y, FINE)) * mix(1., .7 + .6 * tr.x, FINE);
  vec3 grass = mix(vec3(.075, .13, .035), vec3(.19, .2, .06), r2);
  vec3 alb = mix(rock, forest, tree);
  alb = mix(alb, grass, mead);
  /* flower fields: drifts of pink, yellow and lavender through the meadows */
  float bloom = smoothstep(.52, .7, n2(p.xz * 34. + 3.)) * mead;
  vec3 petal = mix(vec3(.72, .24, .4), vec3(.86, .7, .18), step(.5, n2(p.xz * 8.)));
  petal = mix(petal, vec3(.58, .48, .82), step(.72, n2(p.xz * 5. + 20.)));
  alb = mix(alb, mix(grass, petal, .55 + .45 * r), bloom * .85);
  alb = mix(alb, vec3(.36, .31, .22), smoothstep(.018, .004, h));
  alb = mix(alb, vec3(.78, .83, .9), snow);
#endif
  /* what shines by its own light at night */
  vec3 glow = vec3(0.);
#ifdef WORLD
  /* by night the flowers hold a little light of their own, and it breathes */
  glow += NIGHT * petal * bloom * (.022 + .01 * sin(uTime * .7 + r * 6.3));
  /* a spirit tree's crown shines pale at night */
  glow += NIGHT * vec3(.3, .8, .78) * spirit * tree * TF * (.25 + .5 * wd.y) * (.8 + .2 * sin(uTime * .6 + wd.z * 40.));
#endif
  float sh = shadow(p + n * .004);
#ifdef WORLD
${WORLD_LIGHT}
#else
  float dif = max(dot(n, KEY), 0.) * sh;
  vec3 lin = KEYCOL * dif * 2.6 + AMB * (.35 + .35 * n.y) * ao + KEYCOL * max(dot(n, normalize(vec3(-KEY.x, 0., -KEY.z))), 0.) * .1;
#endif
  return glow + alb * lin + snow * KEYCOL * pow(max(dot(reflect(-KEY, n), normalize(vec3(0., 1., 0.))), 0.), 6.) * .08 * sh;
}

vec3 haze(vec3 col, vec3 p, vec3 rd, float t) {
  vec3 fogc = skyBase(normalize(vec3(rd.x, .04 + max(rd.y, 0.) * .25, rd.z)));
#ifdef WORLD
  /* the air is thickest low down: haze fills the valleys and thins toward the peaks (the exact sum of an
     air that thins with height, along this ray), and far land fades into the sky's own colour */
  float y0 = p.y - rd.y * t, k = rd.y * 2.4;
  float low = exp(-max(y0, -.1) * 2.4) * (abs(k) > 1e-4 ? (1. - exp(-t * k)) / k : t);
  col = mix(col, fogc, 1. - exp((-low * .07 * FOGK - t * t * .0016) * (1. + 9. * XM)));
#else
  col = mix(col, fogc, 1. - exp((-t * t * .013 - t * .02) * (1. + 9. * XM)));
#endif
  /* mist that lies on the water and in the low ground, and drifts */
  float mist = exp(-max(p.y, 0.) * mix(11., 1.7, XM)) * (1. - exp(-t * mix(.9, 5., XM))) * mix(.35 + .65 * fbm(p.xz * 2.4 + vec2(uTime * .03, 0.)), .75 + .25 * fbm(p.xz * 1.3 + vec2(uTime * .12, uTime * .05)), XM);
#ifdef WORLD
  mist *= mix(MISTK, 1., smoothstep(.4, .8, XM));
#endif
  return mix(col, fogc * 1.08 + KEYCOL * .05, mist * mix(mix(.38, .62, max(LOW, NIGHT)), .985, XM));
}

#ifdef WORLD
${WORLD_SEA}
#endif

void main() {
  float P = clamp(uP, 0., 1.);
  /* an opening: e runs 0 to 1, eased; left = how much of it is still to play */
  float e = clamp(uIntro, 0., 1.), es = e * e * (3. - 2. * e), left = 1. - es;
  XM = max(.8 * left * left, .5 * uWx.z);
#ifdef WORLD
  XM = max(XM, .09 + .3 * land(uWorld + 1., 10.).a);
#endif
  XA = sin(3.14159 * e);
  /* light mode runs from just after sunrise to just after sunset; dark mode from dusk to first light */
  float eL = mix(mix(8., 44., smoothstep(0., .45, P)), -8., smoothstep(.5, .96, P));
  float eD = mix(mix(-4.5, -30., smoothstep(0., .22, P)), 1.4, smoothstep(.76, 1., P));
  float elev = mix(eL, eD, uNight);
  /* the opening: the sun starts behind the ridge and climbs to where this page keeps it */
  float az = mix(-26., 8., P);
#ifdef WORLD
  elev = uSun.x; az = uSun.y;
#endif
  elev = mix(min(elev, -6.5), elev, es);
  SUN = dirFrom(elev, az);
  MOON = dirFrom(36., mix(40., 22., P));
  DAY = smoothstep(-.12, .16, SUN.y);
  NIGHT = 1. - smoothstep(-.3, -.06, SUN.y);
  LOW = exp(-abs(SUN.y) * 6.5) * smoothstep(-.34, -.02, SUN.y);
  SUNCOL = mix(vec3(1., .4, .13), vec3(1., .95, .86), smoothstep(0., .4, SUN.y)) * smoothstep(-.07, .04, SUN.y) * 1.25;
  float sunW = smoothstep(-.09, .01, SUN.y);
  KEY = normalize(mix(MOON, SUN, sunW));
  KEYCOL = mix(vec3(.3, .4, .62) * .2, SUNCOL, sunW);
  AMB = mix(vec3(.012, .018, .04), vec3(.34, .48, .72), DAY) + vec3(.3, .12, .1) * LOW * .5;
#ifdef WORLD
  /* sunlight is what is left after crossing the air, so it warms and dims as the sun gets low; the shade is
     lit by the sky itself, blue by day, gold at dusk */
  SUNCOL = exp(-(BR + HAZE) * (min(airm(SUN.y), 16.) - 1.)) * smoothstep(-.035, .03, SUN.y) * 1.45 * mix(vec3(1.), vec3(1.07, 1., .86), WARM);
  KEYCOL = mix(vec3(.3, .4, .62) * .2, SUNCOL, sunW);
  vec3 side = normalize(vec3(SUN.z, .25, -SUN.x));
  AMB = (skyBase(vec3(0., 1., 0.)) * .75 + (skyBase(side) + skyBase(vec3(-side.x, side.y, -side.z))) * .125) * .62 + vec3(.012, .018, .04) * (1. - DAY);
  /* the eye opens up as the light goes: a sunset is shown as bright as it feels, not as dim as it is */
  float EXPO = mix(1., 2.3, smoothstep(.22, .0, SUN.y));
  /* and at dusk the shade is never quite black: the whole sky is still glowing */
  AMB += vec3(.035, .05, .1) * LOW;
#endif
  /* under cloud or rain the sun is weak and the light is grey and even */
  float dull = max(uWx.x, uWx.y);
  KEYCOL *= 1. - .78 * dull;
  AMB = mix(AMB, vec3(dot(AMB, vec3(.34))) * 1.15, .7 * dull);

  /* the camera: forward along the valley and steadily down, with a slow breath so it never sits dead still */
  float z = .2 + 8.45 * P, alt = .05 + 1.72 * pow(1. - P, 2.6), tilt = mix(-.36, .05, smoothstep(0., .92, P));
#ifdef WORLD
  /* fly on and on, low enough to see the trees, rising and sinking a little */
  z = uWorld; alt = .15 + .05 * n2(vec2(z * .21, 5.)); tilt = -.11;
  /* or down the river (Endless mode's picture): at its own height above the water, following each bend */
  if (uView.x > .5) { alt = uView.y + .012 * n2(vec2(z * .21, 5.)); tilt = uView.z; }
#endif
  vec3 ro = vec3(pathX(z) + .004 * sin(uTime * .21), alt + .002 * sin(uTime * .33), z);
  /* the opening: the camera starts a little higher and sinks to its place */
  ro.y += .16 * left;
  /* the camera keeps well clear of the land without ever jolting: it rides a smoothed line drawn over the
     ground from a little behind it to well ahead, so it starts to rise long before a ridge arrives and
     settles long after (founder, 2026-11-25). The plain clearance under it is only a last guard. */
  float lift = 0., lw = 0.;
#ifdef WORLD
  ro.x += (riverX(z) - pathX(z)) * uView.x;
  for (int i = 0; i < 9; i++) {
    float s = float(i) / 8., zz = z - .5 + 1.7 * s, wt = sin(3.14159 * (s * .9 + .05));
    lift += wt * wt * terrL(vec2(mix(pathX(zz), riverX(zz), uView.x), zz)); lw += wt * wt;
  }
  ro.y = max(ro.y, lift / lw + mix(.12, .03, uView.x));
  vec2 ahead = vec2(mix(ro.x, riverX(z + .2), uView.x), z + .2);
  ro.y = max(ro.y, max(max(terrL(ro.xz), terrL(ahead)) + mix(.035, .014, uView.x), mix(.06, .012, uView.x)));
  EYE = ro;
#else
  for (int i = 0; i < 9; i++) {
    float s = float(i) / 8., zz = z - .5 + 1.7 * s, wt = sin(3.14159 * (s * .9 + .05));
    lift += wt * wt * terrL(vec2(pathX(zz), zz)); lw += wt * wt;
  }
  ro.y = max(ro.y, lift / lw + .13);
  ro.y = max(ro.y, max(terrL(ro.xz) + .04, .045));
#endif
  float zt = z + 1.3;
  vec3 ta = vec3(pathX(zt) + .004 * sin(uTime * .17), ro.y + tilt, zt);
#ifdef WORLD
  ta.x += (riverX(zt) - pathX(zt)) * uView.x;
#endif
  vec3 ww = normalize(ta - ro), uu = normalize(cross(vec3(0., 1., 0.), ww)), vv = cross(ww, uu);
  vec2 uv = (gl_FragCoord.xy * 2. - uRes) / uRes.y;
  /* a tall phone sees the same width of land as a wide screen sees height */
  float lens = uRes.x < uRes.y ? 1.5 * uRes.x / uRes.y + .25 : 1.5;
  vec3 rd = normalize(uv.x * uu + uv.y * vv + lens * ww);
  float jit = fract(tx(gl_FragCoord.xy) + tx(gl_FragCoord.yx * .37 + 11.));

  float tmax = 16., tw = rd.y < -.0002 ? -ro.y / rd.y : 1e5;
  /* hl: how high above the ground the last stride started */
  float lim = min(tmax, tw), t = .02, hit = -1., before = .02, hl = 1.;
  for (int i = 0; i < 96; i++) {
    vec3 p = ro + rd * t;
    float tm = terrM(p.xz), h = p.y - tm;
#ifdef WORLD
    if (h < .06) h -= stands(p.xz, tm, clamp(1.7 - t * .6, 0., 1.));
#endif
    if (h < .0012 * t) { hit = t; break; }
#ifdef WORLD
    before = t; hl = h;
    t += h * (h < .03 ? .34 : .46) + .0008;
#else
    t += h * .46 + .0008;
#endif
    if (t > lim || (p.y > 2.1 && rd.y > 0.)) break;
  }
#ifdef WORLD
  /* a ray that skims a ridge for a long way spends its strides before it gets past: it is on the ground,
     not through it (it drew thin lines of sky down the canyon walls, found 2026-12-03) */
  if (hit < 0. && t < lim && hl < .004 + .004 * t) hit = t;
  /* and a ray whose last stride carried it past the shore down to the water met the land first: where
     the ground stands above the water there, it is ground (the river's banks were drawn as jagged
     water and white patches, found 2026-12-03) */
  if (hit < 0. && tw < tmax) {
    vec3 pw = ro + rd * tw;
    float tm = terrM(pw.xz);
    if (tm + stands(pw.xz, tm, clamp(1.7 - tw * .6, 0., 1.)) > 0.) hit = tw;
  }
  /* a small steep thing (a roof, a tree, an animal) is met a little late by the long strides above, which
     draws it in steps; so close in on the true surface between the last two strides */
  if (hit > 0.) {
    float lo = before, hi = hit;
    for (int i = 0; i < 5; i++) {
      float mid = .5 * (lo + hi);
      vec3 p = ro + rd * mid;
      float tm = terrM(p.xz);
      if (p.y - tm - stands(p.xz, tm, clamp(1.7 - mid * .6, 0., 1.)) < 0.) hi = mid; else lo = mid;
    }
    hit = hi;
  }
#endif

  vec3 col;
  float tend = tmax;
  if (hit > 0.) {
    vec3 p = ro + rd * hit;
    col = haze(ground(p, hit), p, rd, hit);
    tend = hit;
  } else if (tw < tmax) {
    /* water: ripples that move, the sky and the far shore mirrored in it, the sun's path, foam at the edge */
    vec3 p = ro + rd * tw;
#ifdef WORLD
    col = sea(p, rd, tw, jit);
#else
    vec2 w = p.xz;
    float amp = .16 / (1. + tw * 2.2);
    vec3 nw = normalize(vec3(
      (n2(w * 70. + uTime * .5) - .5 + .5 * (n2(w * 170. - uTime * .9) - .5)) * amp, 1.,
      (n2(w * 70. + 9. - uTime * .4) - .5 + .5 * (n2(w * 170. + 5. + uTime * .7) - .5)) * amp));
    vec3 rr = reflect(rd, nw); rr.y = abs(rr.y) + .002; rr = normalize(rr);
    vec3 refl = sky(rr, .25);
    float rt = .03, rhit = -1.;
    for (int i = 0; i < 20; i++) {
      vec3 q = p + rr * rt;
      float h = q.y - terrL(q.xz);
      if (h < .003 * rt) { rhit = rt; break; }
      rt += h * .6 + .004;
      if (rt > 5.) break;
    }
    if (rhit > 0.) {
      vec3 q = p + rr * rhit;
      vec3 land = mix(vec3(.02, .045, .022), vec3(.14, .125, .11), smoothstep(.45, .8, q.y));
      land = mix(land, vec3(.7, .75, .82), smoothstep(.78, .95, q.y)) * (KEYCOL * .9 + AMB * .6);
      refl = haze(land, q, rr, rhit + tw);
    } else {
      vec4 cr = clouds(p, rr, 9., jit);
      refl = refl * (1. - cr.a) + cr.rgb;
    }
    float fres = .025 + .975 * pow(1. - max(dot(-rd, nw), 0.), 5.);
    float depth = -terrL(w);
    float ice = 0.;
    vec3 body = mix(vec3(.05, .2, .19), vec3(.008, .04, .07), smoothstep(0., .07, depth)) * (AMB * 1.3 + KEYCOL * .5);
    body = mix(vec3(.36, .31, .22) * (AMB * .7 + KEYCOL), body, smoothstep(0., .014, depth));
    col = mix(body, refl, fres);
    col += SUNCOL * pow(max(dot(rr, SUN), 0.), 520.) * 5. + NIGHT * vec3(.5, .6, .8) * pow(max(dot(rr, MOON), 0.), 700.) * 1.2;
    float edge = depth + .0025 * sin(uTime * 1.2 + n2(w * 30.) * 6.3);
    col = mix(col, (AMB + KEYCOL) * .6, smoothstep(.0045, .0, edge) * .7);
#endif
    col = haze(col, p, rd, tw);
    tend = tw;
  } else {
    col = sky(rd, 1.);
  }

  vec4 cl = clouds(ro, rd, tend, jit);
  col = col * (1. - cl.a) + cl.rgb;
  /* birds: two loose flocks flying on ahead, by day, below the clouds; hills hide them */
#ifdef WORLD
  float fly = (1. - NIGHT) * smoothstep(-.05, .05, SUN.y);
#else
  float fly = smoothstep(.27, .36, P) * (1. - smoothstep(.9, .99, P)) * (1. - NIGHT) * smoothstep(-.05, .05, SUN.y);
#endif
  if (fly > .01) {
    float ink = 0.;
    for (int k = 0; k < 2; k++) {
      float fk = float(k), size = mix(.036, .02, fk), far = mix(.5, 1.5, fk);
      vec2 c0 = vec2((.55 * sin(uTime * .045 + fk * 2.4) + .2 * sin(uTime * .017 + fk)) * min(1., uRes.x / uRes.y), .34 + .2 * fk + .08 * sin(uTime * .06 + fk * 4.));
      for (int i = 0; i < 5; i++) {
        float fi = float(i), rank = floor((fi + 1.) * .5), side = mod(fi, 2.) * 2. - 1.;
        vec2 c = c0 + vec2(side * rank * 2.7, -rank * 1.25) * size + .25 * size * vec2(sin(uTime * .7 + fi * 2.1), cos(uTime * .53 + fi * 1.3));
        vec2 q = (uv - c) / size;
        q.x = abs(q.x);
        float beat = sin(uTime * (3.4 + fk) + fi * 1.9 + fk * 2.);
        float lift = q.x * (1.3 - .9 * q.x) * (.25 + .6 * beat) + .22 * sin(min(q.x, 1.) * 3.14159);
        float wing = abs(q.y - lift) - .13 * (1. - .85 * q.x);
        float body = length(vec2(q.x * 2.2, q.y + .04)) - .2;
        ink = max(ink, smoothstep(.06, -.04, min(wing, body)) * step(q.x, 1.) * step(far, tend));
      }
    }
    col = mix(col, AMB * .12, ink * fly * .88);
  }
  /* snow: falls around the high peaks, under the clouds, in three depths */
#ifdef WORLD
  float snowing = max(.6 * land(uWorld + 1., 9.).a, uWx.w);
#else
  float snowing = max(smoothstep(.19, .25, P) * (1. - smoothstep(.33, .43, P)), uWx.w);
#endif
  if (snowing > .01) {
    float fl = 0.;
    for (int k = 0; k < 3; k++) {
      float fk = float(k), sc = 9. + fk * 9.;
      vec2 g = vec2(uv.x * sc + .6 * sin(uTime * .3 + fk * 2. + uv.y * 1.3) + uTime * (.16 + .06 * fk), uv.y * sc + uTime * (1.3 - .25 * fk) + fk * 7.);
      vec2 id = floor(g), f = fract(g) - .5 - (vec2(tx(id + fk * 19.), tx(id + 53.)) - .5) * .86;
      float big = tx(id + 23. + fk * 5.);
      fl += smoothstep(.035 + .05 * big * big, .0, length(f * vec2(1., .72))) * step(.5, tx(id + 7. + fk * 31.)) * (.9 - .22 * fk);
    }
    col = mix(col, (AMB * .9 + KEYCOL * .55 + .04) * 1.25, clamp(fl, 0., 1.) * snowing * .8);
  }
  /* rain: slanting streaks in three depths, and the colour washed out a little */
  if (uWx.y > .01) {
    float rn = 0.;
    for (int k = 0; k < 3; k++) {
      float fk = float(k), sc = 26. + fk * 16.;
      vec2 g = vec2((uv.x + uv.y * .12) * sc, uv.y * sc * .09 + uTime * (2.6 + fk * .7) + fk * 3.);
      vec2 id = floor(g), f = fract(g) - .5;
      rn += smoothstep(.06, .0, abs(f.x + (tx(id + fk * 7.) - .5) * .7)) * smoothstep(.5, .2, abs(f.y)) * step(.55, tx(id + 31.)) * (.5 - .12 * fk);
    }
    col = mix(col, AMB * 1.4 + .05, clamp(rn, 0., 1.) * uWx.y * .35);
    col = mix(col, vec3(dot(col, vec3(.3, .59, .11))), .25 * uWx.y);
  }
#ifdef WORLD
${WORLD_LIFE}
  /* light spilling through the air around the sun */
  col += SUNCOL * pow(max(dot(rd, SUN), 0.), 6.) * .06 * (1. - exp(-tend * .3));
#else
  col += SUNCOL * pow(max(dot(rd, SUN), 0.), 9.) * .1 * (1. - exp(-tend * .25));
#endif

#ifdef WORLD
  col *= mix(1.05 * EXPO, 2.6, NIGHT);
#else
  col *= mix(1.05, 2.6, NIGHT);
#endif
#ifdef WORLD
  col = mix(vec3(dot(col, vec3(.299, .587, .114))), col, SAT);
#else
  col = mix(vec3(dot(col, vec3(.299, .587, .114))), col, 1.14);
#endif
  col = clamp((col * (2.51 * col + .03)) / (col * (2.43 * col + .59) + .14), 0., 1.);
  col = pow(col, vec3(.4545));
#ifdef WORLD
  /* the darks lifted a touch toward blue, as air does, and the whole warmed by the look */
  col = col * vec3(.975, .975, .965) + vec3(.01, .013, .02);
  col *= mix(vec3(1.), vec3(1.035, 1., .93), WARM);
#endif
  vec2 sc = gl_FragCoord.xy / uRes;
  col *= .86 + .14 * pow(16. * sc.x * sc.y * (1. - sc.x) * (1. - sc.y), .2);
  col += (jit - .5) / 255.;
  gl_FragColor = vec4(col, 1.);
}
`;export{FRAG,VERT};
