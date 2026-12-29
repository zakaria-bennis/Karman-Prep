// Glass at the end of a glassblower's pipe, turning slowly. Nothing of the glass is a picture: every ray is followed
// into it, bent at each skin, through walls, hollow and walls again, and out into the room behind (a real room, out of
// focus), so rims are bright, thick places draw the room together, and the colored swirls of the far wall go the other
// way than those of the near one. While it is hot it glows as hot glass does, from yellow over orange to dark red.
import { NOISE, type OpenScene } from "../stage";
import { dyed } from "./dye";
import { SMOOTH } from "./smooth";
import { FIELD, shapes } from "./shape";

export interface Workshop {
  room: "night" | "day";
  /** The scene's own shader functions: `vec3 grade(vec3 c)` is the room's light, `vec3 finish(vec3 c)` turns light
   *  into the picture. */
  code: string;
  /** How bright: what the glass mirrors, its own glow, the light inside it, sparks in the air, the furnace; what is left of the
   *  light behind the words. */
  mirror: number;
  heat: number;
  inside: number;
  sparks: number;
  /** The furnace behind and before the glass. */
  fire: number;
  hush: number;
}

const PICTURE = (shop: Workshop) => `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D behind, room, field, dye; uniform float t, near, narrow, shape, pixel, spin;
uniform float mirror, heat, inside, sparks, hush, fire; uniform vec4 mix_; uniform vec3 place;
${NOISE}
const float TILT = 0.42, FROM = ${FIELD.from.toFixed(2)}, LONG = ${FIELD.long.toFixed(2)}, HIGH = ${FIELD.high.toFixed(2)};
vec3 kept(vec3 k){ k *= k; return k / max(1.0 - k, 0.012); }
${shop.code}
vec3 plate(vec2 p){
  vec2 q = vec2(narrow > 0.5 ? 0.44 + p.x * shape / 9.0 : p.x, clamp(p.y, 0.004, 0.996)); vec3 c = grade(kept(texture(behind, q).rgb));
  // the furnace stands far back in the room; its light breathes
  vec2 f = (p - vec2(narrow > 0.5 ? 0.30 : 0.38, 0.30)) * vec2(shape, 1.0) * vec2(0.42, 0.85);
  return c + vec3(1.0, 0.24, 0.04) * fire * exp(-dot(f, f) * 1.6) * (0.92 + 0.05 * sin(t * 0.9) + 0.03 * sin(t * 2.3 + 1.0));
}
vec3 around(vec3 d, float soft){
  vec2 p = vec2(atan(d.x, -d.z) / 6.2832 + 0.5, asin(clamp(d.y, -0.999, 0.999)) / 3.1416 + 0.5);
  // what the glass mirrors of the furnace's open mouth, which is on our side of it
  float mouth = smoothstep(0.90, 0.97, dot(d, normalize(vec3(-0.62, 0.36, 0.70))));
  return grade(kept(textureLod(room, p, soft).rgb)) + vec3(1.0, 0.42, 0.10) * fire * 2.2 * mouth;
}
// from the eye's space to the glass's own: its pipe is the x axis, its open end leans a little toward us
vec3 lean(vec3 p){ float c = cos(TILT), s = sin(TILT); return vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z); }
vec3 back(vec3 p){ float c = cos(TILT), s = sin(TILT); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
// soft glass hangs down, and swings as it is turned; the softer it is the more
float sag(float x){ float d = max(0.95 - x, 0.0), soft = (1.0 - near) * (1.0 - near); return soft * d * d * (0.10 * sin(spin) - 0.16) / (0.35 + d); }
float glass(vec3 p){
  float y = p.y - sag(p.x), rr = y * y + p.z * p.z + 1e-6;
  // nor is it quite round yet
  float oval = (1.0 - near) * 0.075 * ((y * y - p.z * p.z) * cos(2.0 * spin) + 2.0 * y * p.z * sin(2.0 * spin)) / rr;
  return dot(texture(field, vec2((p.x - FROM) / LONG, sqrt(rr) * (1.0 + oval) / HIGH)), mix_);
}
// which way the glass's skin looks at a point
vec3 stands(vec3 p){
  float y = p.y - sag(p.x), r = length(vec2(y, p.z)) + 1e-5; const float e = 0.014;
  vec2 q = vec2((p.x - FROM) / LONG, r / HIGH), a = vec2(e / LONG, 0.0), b = vec2(0.0, e / HIGH);
  float x = dot(texture(field, q + a) - texture(field, q - a), mix_), up = dot(texture(field, q + b) - texture(field, vec2(q.x, abs(q.y - b.y))), mix_);
  return normalize(vec3(x, up * y / r, up * p.z / r));
}
// how hot it is along the pipe: all of it at first; at last only where it still holds on to the pipe
float hot(float x){
  float cool = smoothstep(0.38, 0.98, near); float ends = smoothstep(0.30, 1.0, x) * 0.62 + smoothstep(-0.2, -0.75, x) * 0.40 * (1.0 - smoothstep(0.75, 1.0, near));
  // the steel draws heat out of the glass it holds
  return clamp(mix(1.0 - 0.38 * smoothstep(0.62, 0.98, x), ends, cool), 0.0, 1.0);
}
// the light of hot glass by its heat: dark red, orange, yellow, nearly white
vec3 glows(float h){
  vec3 c = mix(vec3(0.05, 0.0, 0.0), vec3(0.42, 0.028, 0.002), smoothstep(0.10, 0.38, h)); c = mix(c, vec3(1.25, 0.23, 0.014), smoothstep(0.34, 0.60, h));
  c = mix(c, vec3(2.3, 0.86, 0.10), smoothstep(0.56, 0.80, h)); return mix(c, vec3(3.6, 2.5, 0.85), smoothstep(0.76, 1.0, h)) * smoothstep(0.02, 0.2, h);
}
// the colored glass at a point of the wall (dye.ts painted it, unrolled)
vec4 swirl(vec3 p){ return texture(dye, vec2((p.x - FROM) / LONG, fract((atan(p.z, p.y) + spin) / 6.28319))); }
// follows one ray through the glass; gives its light, and how much of the pixel the glass covers
float graze = 1.0; // how flat the last ray met the glass
vec4 trace(vec2 at){
  // the ray starts where it meets the narrowest tube that holds all of the shape
  float tube = 0.2116 - at.y * at.y; if (tube <= 0.0) return vec4(0.0);
  float half_ = sqrt(tube), gone = 0.0, least = 9.0;
  vec3 p = lean(vec3(at, (half_ - sin(TILT) * at.x) / cos(TILT))), d = lean(vec3(0.0, 0.0, -1.0));
  for (int i = 0; i < 14; i++) {
    float s = glass(p); if (s < 0.0014) { least = min(least, s); break; }
    if (gone > 2.3 * half_) break;
    least = min(least, s); p += d * s; gone += s;
  }
  float cover = 1.0 - smoothstep(0.0, pixel * 1.6, least - 0.0014); if (cover <= 0.0) return vec4(0.0);
  vec3 sum = vec3(0.0), left = vec3(1.0), first = p; float color = smoothstep(0.16, 0.95, near); float rim = 1.0;
  // light in the heart of the finished piece, seen through whatever wall stands before it
  float core = 0.0; bool within = false;
  // each time the ray steps clear of the skin it has just met, or it would meet it again at once
  for (int skin = 0; skin < 5; skin++) {
    vec3 n = stands(p) * (within ? -1.0 : 1.0); float face = clamp(-dot(d, n), 0.0, 1.0), k = within ? 1.52 : 1.0 / 1.52;
    if (skin < 2) graze = skin == 0 ? face : min(graze, face);
    // the skin has cooled: where we look along it, it is red
    if (skin == 0) rim = 0.60 + 0.40 * smoothstep(0.05, 0.80, face);
    vec3 on = refract(d, n, k); float shine = 0.043 + 0.957 * pow(1.0 - face, 5.0);
    if (dot(on, on) < 0.01) { on = reflect(d, n); d = on; p += n * 0.004 + d * 0.002; }
    else {
      if (!within && skin < 3) sum += left * shine * around(back(reflect(d, n)), 0.6) * mirror * (skin == 0 ? 1.0 : 0.6);
      left *= 1.0 - min(shine, 0.9); d = on; p += d * 0.002 - n * 0.004; within = !within;
    }
    float far = 0.0; bool out_ = true;
    for (int i = 0; i < (narrow > 0.5 ? 13 : 20); i++) { float s = glass(p) * (within ? -1.0 : 1.0); if (s < 0.0016) { out_ = false; break; } p += d * max(s, 0.004); far += max(s, 0.004); if (far > 2.2) break; }
    if (within) {
      vec3 mid = p - d * far * 0.5; float h = hot(mid.x); vec4 rod = swirl(mid);
      vec3 taken = exp(-far * (rod.rgb * color * 5.0 + vec3(0.55, 0.22, 0.34) * 0.5));
      float milk = rod.w * color * 0.75 * (1.0 - h * 0.7); vec3 white = around(back(normalize(vec3(0.0, mid.y, mid.z))), 5.0) * 0.8 + vec3(1.0, 0.72, 0.45) * inside * near * near * 0.35;
      // hot glass shines all through, more the thicker it is; the colors in it are dark shapes until it cools
      // and its skin is cooler than its heart, so the edge is red and the middle nearly white
      if (h > 0.04) {
        float thin = 1.0, part = far / 5.0;
        for (int i = 0; i < 5; i++) {
          vec3 q = p - d * far * (0.9 - 0.2 * float(i)); float deep = clamp(-glass(q) / 0.22, 0.0, 1.0), a = atan(q.z, q.y - sag(q.x)) + spin;
          float cord = noise(vec2(q.x * 9.0 + 3.0 * sin(a), 2.0 * cos(a) + 5.0)) - 0.5;
          float w = 1.0 - exp(-part * 7.0); sum += left * thin * w * heat * glows(h * rim * (0.41 + 0.62 * pow(deep, 0.75)) + 0.22 * cord * h) * exp(-rod.rgb * vec3(0.12, 1.0, 1.0) * color * 0.5) * (1.0 + 1.5 * rod.w * color);
          thin *= 1.0 - w;
        }
      }
      sum += left * white * milk; left *= taken * (1.0 - milk) * mix(vec3(1.0), exp(-far * vec3(5.0, 7.0, 9.0)), min(h * 1.5, 1.0));
      // the colored walls hold some of the light that is inside
      sum += left * max(exp(-rod.rgb * 0.55) - 0.42, 0.0) * color * color * inside * 0.55 * (1.0 - exp(-far * 9.0)) * exp(-pow((mid.x - 0.1) / 0.62, 2.0));
    } else core += exp(-dot(p - d * far * 0.5 - vec3(0.12, 0.0, 0.0), p - d * far * 0.5 - vec3(0.12, 0.0, 0.0)) * 9.0) * min(far, 0.8) * dot(left, vec3(0.33));
    if (out_ || dot(left, vec3(1.0)) < 0.03) break;
  }
  vec3 e = back(d); float bent = 1.0 - clamp(-e.z, 0.0, 1.0);
  vec2 card = (at * place.z + place.xy) / vec2(shape, 1.0);
  vec3 seen = mix(plate(card + e.xy * vec2(0.10, 0.6)), around(e, 1.6), smoothstep(0.0, 0.05, bent));
  sum += left * seen + left * vec3(1.0, 0.56, 0.20) * core * inside * near * near * 1.6;
  return vec4(min(sum, vec3(6.0)), cover);
}
// the pipe: a steel tube that comes in from the side, red where it holds the glass
vec4 pipe(vec2 at){
  float c = cos(TILT), x = at.x / c, thick = 0.046; if (x < 0.93) return vec4(0.0);
  float y = at.y / thick, cover = smoothstep(1.0, 1.0 - 1.5 * pixel / thick, abs(y)) * smoothstep(0.93, 0.93 + 2.0 * pixel, x); if (cover <= 0.0) return vec4(0.0);
  vec3 n = vec3(0.0, y, sqrt(max(0.0, 1.0 - y * y))); float a = asin(clamp(y, -1.0, 1.0)) + spin;
  float worn = noise(vec2(x * 7.0, cos(a) * 3.0 + 7.0)) * 0.6 + noise(vec2(x * 60.0, sin(a) * 9.0 + 20.0)) * 0.4;
  vec3 steel = around(reflect(vec3(0.0, 0.0, -1.0), n), 2.6 + 1.5 * worn) * mix(vec3(0.60, 0.58, 0.56), vec3(0.34, 0.27, 0.23), worn) * (0.35 + 0.65 * n.z);
  float hold = clamp(1.0 - (x - 0.93) * mix(2.2, 5.0, near), 0.0, 1.0); steel += glows(hold * mix(0.62, 0.40, near)) * heat * (0.5 + 0.5 * n.z);
  // the glass shines along it
  steel += vec3(1.0, 0.36, 0.07) * heat * (1.0 - near) * 0.55 * exp(-(x - 0.93) * 2.6) * (0.25 + 0.75 * n.z) * (0.7 + 0.6 * worn);
  return vec4(steel, cover);
}
void main(){
  vec2 card = vec2(uv.x * shape, uv.y), at = (card - place.xy) / place.z;
  vec3 c = plate(uv);
  // hot glass lights the air and the room round it
  vec2 off = (at - vec2(mix(0.55, 0.1, near), 0.0)) * vec2(0.62, 1.0); float warm = mix(1.0, 0.12, smoothstep(0.3, 1.0, near));
  c += vec3(1.0, 0.27, 0.05) * heat * warm * 0.15 * exp(-dot(off, off) * 2.2) + vec3(1.0, 0.60, 0.30) * inside * near * near * 0.045 * exp(-dot(off, off) * 1.7);
  vec4 rod = pipe(at); c = mix(c, rod.rgb, rod.a);
  if (at.x > mix(0.1, -1.15, near) && at.x < 1.0 && abs(at.y) < mix(0.36, 0.46, smoothstep(0.1, 0.7, near))) {
    vec4 g = trace(at); g.rgb *= g.a;
    // where the glass turns away from us its pictures are squeezed together: such a pixel is asked four times
    if (g.a > 0.0 && (graze < 0.62 || g.a < 1.0)) {
      vec2 e = vec2(0.375, 0.125) * pixel;
      g = vec4(0.0);
      for (int i = 0; i < 4; i++) { vec2 q = i == 0 ? e : i == 1 ? vec2(-e.y, e.x) : i == 2 ? -e : vec2(e.y, -e.x); vec4 one = trace(at + q); one.rgb = one.rgb / (1.0 + max(one.r, max(one.g, one.b)) * 0.5); g += vec4(one.rgb * one.a, one.a) * 0.25; }
      g.rgb /= max(1.0 - 0.5 * max(g.r, max(g.g, g.b)), 0.1);
    }
    c = c * (1.0 - g.a) + g.rgb;
  }
  // sparks and dust, out of focus, rise slowly in the warm air
  float bits = 0.0;
  for (int k = 0; k < 3 && sparks > 0.1; k++) {
    float f = float(k), cell = 0.34 + 0.16 * f; vec2 q = (card + vec2(0.05 * sin(t * 0.17 + card.y * 4.0 + f * 2.0) + f * 3.1, -t * (0.012 + 0.006 * f))) / cell, i = floor(q); i.y = mod(i.y + 4096.0, 512.0);
    float r = hash(i + f * 13.0); vec2 e = fract(q) - 0.25 - 0.5 * vec2(hash(i + 2.0), hash(i + 4.0)); float size = (0.006 + 0.020 * r * f) / cell;
    bits += step(0.55, r) * smoothstep(size, size * 0.4, length(e)) * (0.45 + 0.55 * sin(t * (0.4 + 0.5 * r) + r * 50.0)) / (0.6 + 1.6 * f);
  }
  c += max(bits, 0.0) * vec3(1.0, 0.45, 0.13) * sparks;
  c *= mix(narrow > 0.5 ? hush * hush : hush, 1.0, smoothstep(0.10, narrow > 0.5 ? 0.33 : 0.40, uv.x));
  o = vec4(finish(c), 1.0);
}`;

export const blown =
  (shop: Workshop): OpenScene =>
  async (stage) => {
    const from = `/exam-scenes/glassblower/${shop.room}`;
    const [behind, room] = await Promise.all([
      stage.picture(`${from}.webp`),
      stage.picture(`${from}-room.webp`, "mirror"),
    ]);
    const { mirror, heat, inside, sparks, fire, hush } = shop;
    const field = shapes(stage).tex;
    const dye = dyed(stage);
    const picture = stage.program(PICTURE(shop));
    const smooth = stage.program(SMOOTH);
    const { width: w, height: h } = stage.canvas;
    // painted a little coarser than the card, and smoothed as it is brought to size
    const whole = stage.target(w * 0.9, h * 0.9);
    const narrow = stage.shape < 5;
    // where the middle of the glass stands on the card, and how big it is
    const place = narrow ? ([1.72, 0.5, 0.54] as const) : ([4.75, 0.5, 1.06] as const);
    return {
      paint({ t, near }) {
        const day = Math.min(3, Math.max(0, (near * 7 - 1) / 2));
        const part = [0, 1, 2, 3].map((n) => Math.max(0, 1 - Math.abs(day - n)));
        picture.use({
          behind,
          room,
          field,
          dye,
          t,
          near,
          narrow: narrow ? 1 : 0,
          shape: stage.shape,
          pixel: 1 / whole.h / place[2],
          spin: (t * 0.32) % (2 * Math.PI),
          mix_: part,
          // while it is small it hangs further out, so it is seen beside the button
          place: [place[0] - (narrow ? 0.32 : 0.2) * (1 - near), place[1], place[2]],
          mirror,
          heat,
          inside,
          sparks,
          fire,
          hush,
        });
        stage.fill(whole);
        const [x, , big] = place;
        smooth.use({
          from: whole.tex,
          dot1: [1 / whole.w, 1 / whole.h],
          t,
          // the only place with edges sharp enough to need it
          part: [(x - 1.8 * big) / stage.shape, (x + 1.1 * big) / stage.shape],
        });
        stage.fill(null);
      },
    };
  };
