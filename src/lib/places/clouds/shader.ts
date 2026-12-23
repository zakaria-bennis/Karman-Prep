/*
 * The moving clouds, in the graphics card's own language (scene.ts runs these in order).
 *
 * The mountains and the light on them are a picture, rendered beforehand from measured land and scanned rock and
 * snow (scripts/dev/clouds-scene.py). The clouds are not in it: they flow around the mountains here.
 *
 * 1. WARP: where in the picture each point of the screen looks, as the view drifts, and how far away that is.
 * 2. MAP: the clouds from above: how high their tops stand (heaps on heaps, sliding over one another).
 * 3. REACH: how high you would have to stand over each place to see the sun over the clouds around it.
 * 4. MARCH: each line of sight walked through the clouds, at about half size.
 * 5. FINAL: the clouds laid into the picture, and the colours finished as film does.
 *
 * uDay goes from 0 (moonlight, dark mode) to 1 (early sun, light mode). Kilometres; x right, y ahead, z up, and
 * z = 0 is where the clouds' tops lie.
 */

/** The clouds repeat after this many kilometres, without a seam. */
export const TILE = 32;

const COMMON = /* glsl */ `
precision highp float;
precision highp sampler3D;
in vec2 vUv;
out vec4 colour;
uniform float uDay;
uniform vec3 uCam, uSun;
const float TILE = ${TILE}.;
vec3 sunC() { return mix(vec3(.190, .255, .365), vec3(6.6, 4.75, 2.6), uDay); }
vec3 airC() { return mix(vec3(.0085, .0150, .0320), vec3(.44, .64, 1.0), uDay); }
/** The air itself, seen along a line of sight: warm toward the sun, on the left. */
vec3 hazeC(vec3 d, float t) {
  float side = clamp(.5 - d.x * 1.1, 0., 1.);
  vec3 day = mix(vec3(.66, .66, .68), vec3(1.16, .90, .66), side);
  day = mix(vec3(.44, .55, .74), day, smoothstep(4., 26., t)); // close by it is blue
  return mix(mix(vec3(.0078, .0135, .0255), vec3(.0135, .0205, .034), side), day, uDay);
}
float hazeA(float t) {
  return 1. - exp(-pow(t * mix(.022, .026, uDay), 1.2) - 2.5 * smoothstep(28., 72., t));
}
float grain(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715))));
}
`;

const VIEW = /* glsl */ `
uniform float uHalf, uPitch;
uniform vec2 uSize, uPlate;
uniform vec3 uFrame;
vec3 pitched(vec3 v, float a) {
  return vec3(v.x, cos(a) * v.y - sin(a) * v.z, sin(a) * v.y + cos(a) * v.z);
}
/** Where on the picture (from its top left) a point of the screen falls before the view drifts. A tall screen
 *  sees a third of it, and looks at the summit. */
vec2 framed(vec2 p) {
  p.y = 1. - p.y;
  float screen = uSize.x / uSize.y, plate = uPlate.x / uPlate.y;
  vec2 at = screen > plate ? vec2(p.x, (p.y - .5) * plate / screen + .5)
                           : vec2((p.x - .5) * screen / plate + mix(.5, .325, smoothstep(1.2, .6, screen)), p.y);
  return (at - .5) * uFrame.z + .5 + uFrame.xy;
}
vec3 look(vec2 at) {
  return pitched(vec3((at.x * 2. - 1.) * uHalf, 1., (1. - at.y * 2.) * uHalf * uPlate.y / uPlate.x), uPitch);
}
vec2 onPicture(vec3 p) {
  p = pitched(p, -uPitch);
  return vec2(p.x / p.y / uHalf, -p.z / p.y / uHalf * uPlate.x / uPlate.y) * .5 + .5;
}
`;

/** One triangle over the whole picture. */
export const FULL_VERT = /* glsl */ `
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * .5 + .5;
  gl_Position = vec4(position.xy, 0., 1.);
}
`;

export const WARP_FRAG =
  COMMON +
  VIEW +
  /* glsl */ `
uniform sampler2D uDepth, uNear;
uniform vec3 uDrift;
void main() {
  vec2 at = framed(vUv), q = at;
  vec3 dir = normalize(look(at));
  float z = 2.5 * exp(texture(uNear, q).r * log(24.8));
  for (int i = 0; i < 4; i++) {
    q = onPicture(uDrift + dir * z);
    z = mix(z, 2.5 * exp(texture(uNear, q).r * log(24.8)), .7);
  }
  vec3 d = texelFetch(uDepth, ivec2(clamp(q, 0., .9999) * uPlate), 0).rgb;
  float far = 2.5 * exp((floor(d.r * 255. + .5) * 16. + floor(d.g * 15. + .5)) / 4096. * log(24.8));
  colour = vec4(q, d.b > .5 ? 200. : far, 1.);
}
`;

/** Red: the height of the clouds' tops. Green: how torn and thin their edge is. Blue: how lumpy they
 *  are. Each uSlide is a drift already
 *  wrapped to one square, so nothing runs out of exactness however long it runs. */
export const MAP_FRAG =
  COMMON +
  /* glsl */ `
uniform sampler2D uDome, uSoft;
uniform vec2 uSlide[5];
void main() {
  float swell = texture(uSoft, vUv - uSlide[0]).r;
  vec2 b = (vUv - uSlide[1]) * 3.;
  // (bent by the broad shape of the noise alone: its fine grain would fold the heaps over themselves)
  vec2 w = (vec2(textureLod(uSoft, b, 5.).r, textureLod(uSoft, b.yx + .37, 5.).r) - .5) * .032;
  float big = texture(uDome, (vUv - uSlide[2]) * 2. + w).r;
  float mid = texture(uDome, ((vUv - uSlide[3]) * 5. + w * 2.4).yx).r;
  float thin = texture(uSoft, (vUv - uSlide[4]) * 7.).r;
  float heap = smoothstep(.36, .68, swell);
  float h = -.14 + (swell - .5) * .26 + (big - .5) * mix(.26, .60, heap) + (mid - .5) * mix(.05, .23, heap);
  // no tower may reach the eye, or the place where each line of sight begins
  h = min(h, .13 + .17 * (1. - exp(-max(h - .13, 0.) / .17)));
  // calm stretches between the billows: blue is how lumpy the clouds are there
  float lumpy = smoothstep(.40, .62, texture(uSoft, (vUv - uSlide[4]) * 4. + .19).r);
  colour = vec4(h, smoothstep(.42, .72, thin) * (1. - .5 * heap), lumpy, 1.);
}
`;

export const REACH_FRAG =
  COMMON +
  /* glsl */ `
uniform sampler2D uMap;
void main() {
  vec2 way = normalize(uSun.xy) / TILE;
  float up = uSun.z / length(uSun.xy), t = .05, s = -9.;
  for (int i = 0; i < 18; i++) {
    s = max(s, textureLod(uMap, vUv + way * t, clamp(log2(t * 6.), 0., 3.)).r - t * up);
    t *= 1.27;
  }
  colour = vec4(s, 0., 0., 1.);
}
`;

/** `steps`: how many times each line of sight may stop in the clouds. */
export const marchFrag = (steps: number) =>
  COMMON +
  VIEW +
  /* glsl */ `
uniform sampler2D uWarp, uMap, uReach, uLand;
uniform sampler3D uPuff;
uniform vec2 uMove;
uniform vec3 uBoil;
vec3 landAt(vec2 p) { return texture(uLand, vec2(p.x / 32. + .5, p.y / 32.)).rgb; }
float close(vec3 p) { return smoothstep(5., 1.4, length(p - uCam)); }
/** How far inside the clouds a place is, in kilometres; below zero outside. m: how torn the edge is there, and how
 *  far out of its creases it stands. */
float inside(vec3 p, float lod, float fine, out vec2 m) {
  vec3 h = textureLod(uMap, p.xy / TILE, lod).rgb;
  m = vec2(h.g, .5);
  float g = h.r + landAt(p.xy).b * .10 - p.z - dot(p.xy, p.xy) * 6.7e-5;
  if (g < -.19 || fine < .02) return g;
  vec3 q = vec3(p.xy - uMove, p.z);
  float a = textureLod(uPuff, q * .625 + vec3(0., 0., uBoil.x), lod * .5).r;
  float b = textureLod(uPuff, q * 2.5 + vec3(0., 0., uBoil.y), lod).r;
  g += ((a - .55) * mix(.13, .27, h.b) + (b - .55) * mix(.05, .19, h.b) * (.6 + m.x)) * fine;
  float n = close(p);
  if (n > 0.) {
    float c = (textureLod(uPuff, q * 8.75 + vec3(.3, .1, uBoil.z), 0.).r - .55) * n;
    g += c * mix(.030, .075, h.b);
    b += c * mix(.2, .4, h.b);
  }
  m.y = mix(.5, a * .5 + b * .5, fine * mix(.6, 1., h.b));
  return g;
}
/** The light a place in the clouds sends to the eye. */
vec3 lightAt(vec3 p, vec3 V, float g, vec2 m, float lod, float fine) {
  // clouds throw most light onward, a little back
  float mu = dot(V, uSun), phase = .62 + .95 * pow(max(mu, 0.), 5.) + .16 * mu * mu;
  // the sun: over the far clouds and mountains, then through what is close by
  vec3 land = landAt(p.xy);
  float shade = mix(land.g, land.r, uDay) * 2.2 - .6;
  float open = smoothstep(-.09, .06, p.z - textureLod(uReach, p.xy / TILE, 0.).r) * smoothstep(-.06, .10, p.z - shade);
  vec2 k;
  float d1 = max(inside(p + uSun * .026, lod, fine, k), 0.), d2 = max(inside(p + uSun * .10, lod, fine, k), 0.);
  float deep = d1 * 16. + d2 * 12.;
  float sun = open * (.62 * exp(-deep * 2.2) + .38 * exp(-deep * .5));
  // the sky: less of it down in the hollows and creases
  float mean = textureLod(uMap, p.xy / TILE, 5.).r;
  float sky = clamp(exp(-(mean + .10 - p.z) * 2.6), .25, 1.2) * (.55 + .45 * exp(-g * 9.)) * smoothstep(-.15, .75, m.y);
  return sunC() * (sun * phase * .34 + .012 * sky) + airC() * sky * .74;
}
void main() {
  vec3 V = normalize(look(framed(vUv)));
  float end = min(texture(uWarp, vUv).b, 75.), top = .52, t = .3;
  if (V.z < 0.) t = max(t, (top - uCam.z) / V.z);
  else if (uCam.z > top) end = 0.;
  vec3 col = vec3(0.);
  float T = 1.;
  if (t < end) {
    float gap = .005 + .0032 * t, hurry = 1., last = 0., most = 9., before = -1.;
    float j = grain(gl_FragCoord.xy);
        vec3 p;
    vec2 m;
    for (int i = 0; i < ${steps}; i++) {
      if (t > end || T < .02) break;
      p = uCam + V * t;
      float fine = exp(-t * .04), lod = clamp(log2(t * .28) + .8 * smoothstep(6., 18., t), 0., 5.);
      float g = inside(p, lod, fine, m);
      if (i > ${steps >> 1}) hurry *= 1.05;
      gap = (.005 + .0032 * t) * hurry;
      if (g <= 0.) {
        last = min(max(gap, -g * .75), max(gap, most));
        most *= 1.3;
        before = g;
        t += last;
        continue;
      }
      // a long stride can land deep inside a steep wall of cloud: step back and come up to it slowly
      if (last > gap * 1.3) {
        t -= last;
        last = most = max(gap, last * .25);
        t += last;
        continue;
      }
      // start from where the line really enters, not from wherever the strides happened to fall: as the clouds
      // move, that would sparkle
      if (last > 0.) {
        t += gap * j - last * g / (g - before);
        last = 0.;
        continue;
      }
      float edge = mix(.009, .11, m.x) + .0018 * t;
      float rho = smoothstep(0., edge, g) * mix(75., 18., m.x);
      float a = 1. - exp(-rho * min(gap, end - t));
      col += T * a * mix(lightAt(p, V, g, m, lod, fine), hazeC(V, t), hazeA(t));
      T *= 1. - a;
      t += gap;
    }
    // what ran out of steps was skimming the far clouds
    if (V.z < 0. && t < end && T > .02) {
      float left = smoothstep(.5, .2, uCam.z + V.z * t);
      float there = clamp(-uCam.z / V.z, t, 75.);
      col += T * left * mix(lightAt(uCam + V * t, V, .03, vec2(.5), 3., 0.), hazeC(V, there), hazeA(there));
      T *= 1. - left;
    }
  }
  colour = vec4(col, T);
}
`;

export const FINAL_FRAG =
  COMMON +
  VIEW +
  /* glsl */ `
uniform sampler2D uWarp, uClouds, uPlateDay, uPlateNight, uStars;
uniform vec2 uPart, uTop;
uniform float uTwinkle;
void main() {
  vec3 warp = texture(uWarp, vUv).rgb;
  vec3 dir = normalize(look(framed(vUv)));
  // the picture, by both lights
  vec3 a = texture(uPlateDay, warp.xy).rgb, b = texture(uPlateNight, warp.xy).rgb;
  vec3 day = a * a * uTop.x, night = b * b * uTop.y;
  // by moonlight the eye sees hardly any colour, and blue
  night = (dot(night, vec3(.2, .55, .25)) * .75 + night * .25) * vec3(.135, .180, .262);
  if (warp.b > 100.) {
    float h = max(dir.z, 0.);
    day *= mix(vec3(1.10, .93, 1.), vec3(1.), smoothstep(.0, .24, h)); // the photographed horizon is a little green
    night = mix(hazeC(dir, 80.), vec3(.0019, .0042, .0108), 1. - exp(-h * 9.));
    vec3 s = texture(uStars, vec2(warp.x, warp.y * 2.)).rgb;
    float beat = 1. - .3 * smoothstep(.25, .6, s.g) * (.5 + .5 * sin(uTwinkle * floor(3. + 9. * grain(floor(warp.xy * 90.)))));
    night += s * s * vec3(.070, .078, .095) * beat * smoothstep(.07, .22, h);
  }
  else {
    // shade on the rock is blue with sky; only the sun is warm
    float lit = smoothstep(.10, .55, dot(day, vec3(.35, .5, .15)));
    day *= mix(vec3(.74, .90, 1.16), vec3(1.06, 1., .94), lit);
  }
  vec3 col = mix(night, day, uDay);
  col = mix(col, hazeC(dir, warp.b), warp.b > 100. ? exp(-max(dir.z, 0.) * 26.) * .8 : hazeA(warp.b));
  // the clouds were drawn smaller: gather the near ones that belong to the same distance
  // (the distance to where the line of sight goes under for good: what lies deeper is never seen)
  float sum = 0., under = (-.12 - uCam.z) / min(dir.z, -.001), here = min(warp.b, under);
  float loose = mix(1.5, .6, smoothstep(5., 16., here)); // far off, one step is many billows: gather wider

  vec2 q = vUv * uPart - .5, i = floor(q), f = q - i;
  vec4 c = vec4(0.);
  for (int y = -1; y <= 2; y++)
    for (int x = -1; x <= 2; x++) {
      vec2 o = vec2(float(x), float(y)), uv = (i + o + .5) / uPart, d = o - f;
      float w = exp(-dot(d, d) * loose) / (1. + 14. * abs(min(texture(uWarp, uv).b, under) - here) / here) + .0001;
      c += textureLod(uClouds, uv, 0.) * w;
      sum += w;
    }
  c /= sum;
  col = col * c.a + c.rgb;
  // a film's curve, then a little warmth in the lights and cool in the darks
  col *= mix(4.9, 1.95, uDay);
  col = ((col * (.22 * col + .03) + .002) / (col * (.22 * col + .3) + .06) - .0333) / .7951;
  col = pow(clamp(col, 0., 1.), vec3(1. / 2.2));
  col = mix(col, col * col * (3. - 2. * col), mix(.55, .12, uDay));
  float l = dot(col, vec3(1. / 3.));
  float silver = (1. - uDay) * (1. - c.a); // moonlit clouds are nearly without colour
  col = l + (col - l) * mix(1.1, .8, silver) + vec3(.024, 0., -.028) * (l - .45);
  colour = vec4(col + (grain(gl_FragCoord.xy) - .5) / 200., 1.);
}
`;
