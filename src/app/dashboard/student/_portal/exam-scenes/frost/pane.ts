// A window pane that freezes over. The ice was grown beforehand (scripts/dev/exam-scenes/frost-grow.c): one picture
// holds how thick it is and, under that, when it came, so any day shows exactly the ferns that are there by then.
// What makes it ice is light: every crystal is a small roof that bends the picture behind it, holds back light on its
// steep sides, spreads what is left as white, and flashes when a flat side faces the lamp.
import { NOISE, type OpenScene, type Stage } from "../stage";

/** What is different by night and by day. */
export interface Light {
  behind: "night" | "day";
  /** The scene's own shader functions: `vec3 room(vec3 c, float near)` grades what is behind the glass,
   *  `vec3 finish(vec3 c)` turns light into the picture. */
  code: string;
  /** Where the light that comes through stands, 0 to 1 across and up: on a wide card, on a narrow one. */
  lamp: readonly [readonly [number, number], readonly [number, number]];
  /** The lamp's color, and that of the ice away from it. */
  gold: readonly [number, number, number];
  cold: readonly [number, number, number];
  /** How much of the light is left behind the words, 0 to 1. */
  hush: number;
  /** How much the low light colors the white of the ice near it: 0 to 1. */
  warm: number;
  /** What is left of the light on the steep sides of the ice: their color in shade. */
  shade: readonly [number, number, number];
  /** How much light ice holds back on its steep sides, how much it spreads, how milky it is. */
  ice: readonly [number, number, number];
}

// the grain of the thin ice, worked out once: a fine one, another, and how far the ice has crept, tiling each 512 pixels
const GRAINS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
${NOISE}
float tiled(vec2 p, float many){
  vec2 i = floor(p * many), f = fract(p * many); f = f * f * (3.0 - 2.0 * f); vec2 j = mod(i + 1.0, many);
  return mix(mix(hash(i + many), hash(vec2(j.x, i.y) + many), f.x), mix(hash(vec2(i.x, j.y) + many), hash(j + many), f.x), f.y);
}
void main(){ o = vec4(tiled(uv, 215.0) * 0.6 + tiled(uv, 460.0) * 0.4, tiled(uv, 256.0), tiled(uv, 23.0), 1.0); }`;

const PICTURE = (light: Light) => `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D ice, behind, grains; uniform float t, near, now, shape, hush; uniform vec2 dot1, lamp, size; uniform vec3 gold, cold, ways, shade; uniform float warm;
uniform vec4 cut; uniform vec2 far_; uniform float fine;
${NOISE}
vec3 kept(vec3 k){ k *= k; return k / max(1.0 - k, 0.012); }
${light.code}
// a narrow card sees less of what is outside, not a squeezed picture of it
vec3 out_(vec2 p, float soft){ return room(kept(textureLod(behind, vec2(far_.x + clamp(p.x, 0.0, 1.0) * far_.y, clamp(p.y, 0.004, 0.996)), soft).rgb), near); }
float thick(vec2 p){ return textureLod(ice, vec2(p.x, mix(0.3355, 0.9985, p.y)), fine).r; }
float blurred(vec2 p, float soft){ return textureLod(ice, vec2(p.x, mix(0.36, 0.98, p.y)), soft).r; }
float came(vec2 p){ return textureLod(ice, vec2(p.x, mix(0.003, 0.331, p.y)), 0.0).r * 1.5; }
// snow out of focus, in three depths: soft discs that fall and sway
float snow(vec2 p){
  float sum = 0.0;
  for (int k = 0; k < 2; k++) {
    float f = float(k), fine = 2.8 + 3.2 * f; vec2 g = p * fine; float fall = t * (0.30 + 0.05 * f);
    g.x += 0.22 * sin(t * 0.21 + f * 2.0 + g.y * 0.6) + f * 5.3; g.y += fall;
    vec2 i = floor(g); i.y = mod(i.y, 512.0); float r = hash(i + f * 17.0);
    if (r < 0.62) continue;
    vec2 c = 0.3 + 0.4 * vec2(hash(i + 3.7), hash(i + 9.1)); float d = length(fract(g) - c), big = 0.07 + 0.09 * hash(i + 5.0);
    sum += smoothstep(big, big * 0.55, d) * (0.35 + 0.65 * hash(i + 1.3)) * (0.75 + 0.5 * smoothstep(0.4, 1.0, d / big));
  }
  return sum;
}
void main(){
  vec2 p = cut.xy + uv * cut.zw, flat_ = vec2(uv.x * shape, uv.y);
  // each tip has its own pace: it creeps on, rests, melts back a little
  float own = noise(flat_ * 2.2);
  float pace = 0.016 * sin(t * 0.13 + 5.0 * own) + 0.010 * sin(t * 0.31 + 11.0 * own);
  float then = now + pace, age = then - came(p);
  float there = smoothstep(0.0, 0.020, age);
  float h = 0.0; vec2 slope = vec2(0.0);
  if (there > 0.0) {
    h = thick(p) * there;
    slope = vec2(thick(p + vec2(dot1.x, 0.0)) - thick(p - vec2(dot1.x, 0.0)), thick(p + vec2(0.0, dot1.y)) - thick(p - vec2(0.0, dot1.y))) * there;
  }
  float body = blurred(p, 3.0) * smoothstep(0.0, 0.05, age);
  // between the ferns lies a skin of ice, grainy as frozen breath, thin at its edge
  vec2 grain = p * size; float skin = 0.0, grit = 0.0;
  if (age > -0.02) {
    vec3 g = texture(grains, fract(grain / 512.0)).rgb;
    skin = smoothstep(-0.05, 0.42, age - 0.30 * g.b - 0.12 * g.r) * (0.4 + 0.6 * own);
    grit = skin * smoothstep(0.42, 0.80, g.r) * (1.0 - smoothstep(0.05, 0.3, h));
    slope += skin * 0.16 * (g.gr - 0.5);
  }

  vec2 to = vec2(lamp.x * shape + 0.35 * sin(t * 0.11), lamp.y + 0.08 * sin(t * 0.17)) - flat_; float far = length(to * vec2(0.62, 1.0)); vec2 way = to / max(length(to), 0.05);
  float shine = exp(-far * 1.15) + 0.16 * exp(-far * 0.35); shine *= smoothstep(-0.1, 1.0, near) * (0.94 + 0.06 * sin(t * 0.37) * sin(t * 0.23 + 1.0));
  // by day the sun is still behind the trees until the last days
  shine *= mix(1.0, 0.35 + 0.65 * near * near * near, warm);
  vec3 wide = out_(vec2(uv.x, mix(uv.y, 0.5, 0.3)), 5.5);

  vec3 glass = out_(uv, 0.0); float flakes = snow(flat_);
  glass += flakes * (wide * 0.55 + cold * 0.10) * ways.y;
  glass += gold * shine * 0.10 + gold * pow(shine, 3.0) * 0.5;
  // beads of water on the glass that is still clear: each is a small lens that shows the room behind upside down
  for (int k = 0; k < 2 && age < 0.03; k++) {
    float f = float(k), cell = 58.0 - 14.0 * f; vec2 q = grain / cell + f * 7.3, i = floor(q); float r = hash(i + 3.0);
    if (r > 0.17) continue;
    float big = mix(0.075, 0.14, hash(i + 21.0) * hash(i + 22.0)) * smoothstep(0.0, 0.25, near + 0.1 - 0.6 * r);
    vec2 e = q - i - 0.25 - 0.5 * vec2(hash(i + 5.0), hash(i + 8.0)); e.x *= 1.0 + 0.25 * hash(i + 2.0); e.y *= e.y > 0.0 ? 0.86 : 1.06;
    float d = length(e) / big, on = smoothstep(1.0, 0.82, d) * smoothstep(0.02, -0.03, age);
    if (on <= 0.0) continue;
    vec2 n = e / big; vec3 lens = out_(vec2(uv.x - n.x * 0.05, 0.55 - n.y * 0.42), 1.5) * (1.25 - 0.6 * pow(d, 5.0)) + (wide * 0.35 + cold) * 0.4;
    lens += (wide + cold + gold * shine) * (1.6 * exp(-dot(n - vec2(-0.32, 0.42), n - vec2(-0.32, 0.42)) * 38.0) + 0.45 * smoothstep(0.45, 0.95, -n.y * d));
    glass = mix(glass, lens, on);
  }
  // the ice shows what is behind it shifted by its own slope
  vec3 bent = out_(uv - slope * vec2(0.55 / shape, 0.55) * 2.0, 1.5);
  float steep = clamp(length(slope) * 2.6, 0.0, 1.0);
  bent *= mix(vec3(1.0), shade, ways.x * steep);
  float cover = clamp(h * 2.6 + skin * 0.30 + grit * 0.4, 0.0, 1.0);
  float toward = dot(slope, way) * 4.0;
  vec3 lit = wide * 0.75 + cold;
  // near the low light even the white of the ice is colored by it
  lit *= mix(vec3(1.0), gold / gold.r * vec3(1.15, 1.25, 1.6), clamp(shine * 1.5, 0.0, 1.0) * warm);
  float white = h * 0.85 + body * ways.z * 0.5 + skin * 0.05 + grit * 0.12;
  vec3 spread = lit * white * (0.62 + 0.9 * clamp(0.5 + 0.5 * toward + slope.y * 1.2, 0.0, 1.4));
  // light from behind runs through the thick ribs and comes out of the sides that face away from it
  spread += gold * shine * (h * (0.9 + 5.0 * clamp(-toward, 0.0, 1.0)) + body * 0.45 + grit * 0.30 + skin * 0.05);
  vec3 c = mix(glass, bent, cover) + spread * ways.y;

  // flashes: here and there a flat side stands just so, and goes out again as the light moves on
  vec2 g = grain / 3.4, i = floor(g); float r = hash(i);
  if (h > 0.12 && r > 0.80) {
    vec2 e = g - i - 0.3 - 0.4 * vec2(hash(i + 7.0), hash(i + 13.0));
    float flash = pow(max(0.0, cos(hash(i + 41.0) * 6.283 + t * (0.10 + 0.22 * r) + flat_.x * 2.0)), 40.0) * exp(-dot(e, e) * 10.4);
    c += flash * smoothstep(0.12, 0.5, h) * (lit * 2.0 + gold * shine * 5.0);
  }
  // it is darker toward the words, so they are read with ease
  c *= mix(shape < 5.0 ? hush : mix(1.0, hush, 0.45), 1.0, smoothstep(0.16, shape < 5.0 ? 0.56 : 0.42, uv.x));
  if (shape < 5.0) c *= mix(1.0, 0.4 + 0.6 * hush, smoothstep(0.50, 0.68, uv.x) * smoothstep(0.75, 0.4, abs(uv.y - 0.5) * 2.0));
  c = finish(c);
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 150.0, 1.0);
}`;

/** The ferns for this card, and which part of their picture it shows. */
async function ferns(stage: Stage) {
  const narrow = stage.shape < 5;
  const [w, h] = narrow ? [732, 208] : [2648, 296];
  const tex = await stage.picture(`/exam-scenes/frost/ice${narrow ? "-small" : ""}.webp`);
  const wide = Math.min(1, (stage.shape * h) / w);
  const tall = Math.min(1, w / h / stage.shape);
  return { tex, w, h, cut: [(1 - wide) / 2, (1 - tall) / 2, wide, tall] as const, narrow };
}

export const pane =
  (light: Light): OpenScene =>
  async (stage) => {
    const [ice, behind] = await Promise.all([
      ferns(stage),
      stage.picture(`/exam-scenes/frost/${light.behind}.webp`),
    ]);
    const picture = stage.program(PICTURE(light));
    const grains = stage.target(512, 512);
    stage.program(GRAINS).use({});
    stage.fill(grains);
    const finest = Math.max(1 / ice.w, ice.cut[2] / stage.canvas.width);
    return {
      paint({ t, near }) {
        picture.use({
          ice: ice.tex,
          behind,
          grains: grains.tex,
          t,
          near,
          now: 0.04 + 0.98 * near,
          shape: stage.shape,
          hush: light.hush,
          dot1: [finest, (finest * ice.w) / ice.h],
          size: [ice.w, ice.h],
          fine: Math.max(0, Math.log2(finest * ice.w)),
          cut: ice.cut,
          far_: ice.narrow ? [0.35, stage.shape / 9] : [0, 1],
          lamp: light.lamp[ice.narrow ? 1 : 0],
          gold: light.gold,
          cold: light.cold,
          ways: light.ice,
          shade: light.shade,
          warm: light.warm,
        });
        stage.fill(null);
      },
    };
  };
