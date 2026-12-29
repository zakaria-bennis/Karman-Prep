// What the two halves of the scene share: the twig, the chrysalis that hangs from it, what the butterfly does from
// day to day, and the others that come by on exam day.
import { NOISE, type OpenScene } from "../stage";
import { solid } from "../bloom/mesh";
import { specks } from "../bloom/specks";
import { flock } from "./flock";
import { insect, type Light, type Pose } from "./insect";
import type { Mood } from "./shape";

export interface Half {
  light: "night" | "day";
  wings: Light;
  pollen: readonly [number, number, number];
  coins: readonly [number, number, number];
  /** How dark the twig's shade is on the wings before it. */
  shade: number;
  /** How bright the second twig is, far behind. */
  veil: number;
  /** How much brighter the chrysalis stands than it was rendered. */
  husk: number;
  /** The shader's own part: vec3 wood(vec2 uv), vec3 lit(vec3 c) for the twig, and vec3 film(vec2 uv, vec3 c). */
  paint: string;
}

const SOFT = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D from; uniform vec2 one;
void main(){ vec4 s = vec4(0.0); for (int i = 0; i < 24; i++) { float r = sqrt((float(i) + 0.5) / 24.0), a = float(i) * 2.39996; s += texture(from, uv + vec2(cos(a), sin(a)) * r * one); } o = s / 24.0; }`;

/** What both pictures need: the wood, and the twig with leaves that give to the air. */
const shared = (half: Half) => `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D trees, twig, second; uniform float t, near, shape; uniform vec2 hang;
${NOISE}
vec3 bokeh(vec2 q){
  q += 0.004 * vec2(sin(q.y * 9.0 + t * 0.31) + sin(q.x * 13.0 - t * 0.23), sin(q.x * 11.0 + t * 0.27));
  float wide = 0.97, tall = min(1.0, 3.52 / shape); vec3 c = texture(trees, vec2(mix(0.5, q.x, wide), mix(0.55, q.y, tall))).rgb; return c * c;
}
${half.paint}
// leaves give to the air, the more the further they reach from the wood
vec4 branch(vec2 q, float soft, float slow){
  float line = -0.045 + 0.045 * sin(q.x * 1.3 + 0.4); float reach = smoothstep(0.03, 0.42, abs(q.y - line));
  q += reach * vec2(0.022 * sin(t * 0.71 * slow + q.x * 2.1) + 0.010 * sin(t * 1.63 * slow + q.x * 5.0), 0.012 * sin(t * 0.93 * slow + q.x * 3.3));
  q.y += 0.006 * sin(t * 0.47 + q.x * 0.5);
  vec2 k = (q + vec2(3.15, 0.85)) / vec2(8.0, 0.95); if (k.x < 0.0 || k.x > 1.0 || k.y < 0.0) return vec4(0.0);
  vec4 c = textureLod(twig, vec2(k.x, min(k.y, 0.985)), soft); c.rgb = lit(pow(c.rgb, vec3(2.2))); return c;
}`;

/** Everything far behind; it is soft, so a small picture of it will do. */
const behind = (half: Half) => `${shared(half)}
uniform float veil;
void main(){
  vec2 q = uv * vec2(shape, 1.0) - hang; vec3 c = wood(uv);
  // a second twig further back and below, far out of focus (its color is kept as its root, times its cover)
  vec2 b = vec2(-(q.x - 0.7), -(q.y + 0.80)) / 1.25 + vec2(1.4, 0.0);
  b += smoothstep(0.03, 0.42, abs(b.y)) * vec2(0.022 * sin(t * 0.5 + b.x * 2.1), 0.012 * sin(t * 0.65 + b.x * 3.3));
  vec2 k = (b + vec2(3.15, 0.85)) / vec2(8.0, 0.95); vec4 far = texture(second, k) * step(0.0, k.y) * smoothstep(1.0, 0.985, k.x) * smoothstep(0.0, 0.015, k.x); far.rgb = lit(far.rgb * far.rgb);
  c = c * (1.0 - far.a * 0.55) + far.rgb * veil;
  o = vec4(c, 1.0);
}`;

const picture = (half: Half) => `${shared(half)}
uniform sampler2D behind, insect, others, shell, specks; uniform float below, fine, shade, husk; uniform vec3 coins, moment;
vec4 pupa(vec2 q){
  // it hangs by a thread of silk and swings a little; before the day it stirs now and then
  float swing = 0.022 * sin(t * 0.83) + 0.010 * sin(t * 1.71 + 1.0), stir = pow(max(0.0, sin(t * 0.37 + 0.9)), 12.0) * sin(t * 7.0) * 0.022 * (moment.x + moment.y);
  float a = swing + stir * smoothstep(0.0, -0.6, q.y); q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
  vec2 k = (q + vec2(0.2419, 0.805)) / vec2(0.48375, 0.86); if (k.x < 0.01 || k.x > 0.99 || k.y < 0.0 || k.y > 1.0) return vec4(0.0);
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 3; i++) {
    float w = i == 0 ? moment.x : i == 1 ? moment.y : moment.z; if (w <= 0.0) continue;
    vec4 c = textureLod(shell, vec2((float(i) + k.x) / 3.0, k.y), fine); sum += vec4(pow(c.rgb, vec3(2.2)) * c.a, c.a) * w;
  }
  sum.rgb = lit(sum.rgb) * husk; return sum;
}
void over(inout vec3 c, vec4 f){ c = c * (1.0 - f.a) + f.rgb; }
void main(){
  vec4 dust = texture(specks, uv); vec2 q = uv * vec2(shape, 1.0) - hang;
  vec3 c = texture(behind, uv).rgb + dust.a * coins;
  over(c, texture(others, uv));
  vec4 k = branch(q, clamp((abs(q.x - 0.2) - 0.9) * 0.9, 0.0, 2.6), 1.0); 
  vec4 fly = texture(insect, uv), husk = pupa(q);
  c = mix(c, k.rgb, k.a);
  // the sun behind throws the twig's soft shade on the thin wings
  if (shade * fly.a > 0.0) fly.rgb *= 1.0 - shade * branch(q + vec2(0.05, 0.11), 3.2, 1.0).a;
  // the shade of the butterfly on what is close behind it
  if (below > 0.5) over(c, fly);
  over(c, husk);
  if (below < 0.5) { float shade = texture(insect, uv + vec2(-0.012, 0.05) * vec2(1.0 / shape, 1.0)).a; c *= 1.0 - 0.35 * shade * max(k.a, husk.a) * (1.0 - fly.a); over(c, fly); }
  c = film(uv, c + dust.rgb);
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 160.0, 1.0);
}`;

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Slow fanning with rests, never twice the same: 0 to 1. */
const fanning = (t: number) => {
  const now = 0.5 + 0.5 * Math.sin(t * 0.9 + 0.8 * Math.sin(t * 0.23));
  return now * now * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 0.31 + 1)));
};
const folded = (near: number, t: number) => {
  const open = ease(0.62, 1, near);
  return mix(1.5, 0.2, open) + mix(0.03, 0.62, open) * (fanning(t) - 0.25);
};

export const openTwig = (half: Half): OpenScene => {
  return async (stage) => {
    const small = stage.canvas.width <= 1300 ? "-small" : "";
    const load = (name: string) => stage.picture(`/exam-scenes/butterfly/${name}.webp`);
    const [wings, twig, shell, second, trees] = await Promise.all([
      load(`wings-${half.light}${small}`),
      load(`twig-${half.light}${small}`),
      load(`shell-${half.light}${small}`),
      load(`far-${half.light}`),
      stage.picture(
        `/exam-scenes/butterfly/${half.light === "day" ? "garden" : "wood"}.webp`,
        "mirror"
      ),
    ]);
    const { width: w, height: h } = stage.canvas;
    const { shape } = stage;
    const phone = shape < 5;
    const one = insect(stage, wings, half.wings);
    const sharp = solid(stage, w, h);
    const far = solid(stage, w / 3, h / 3, 0);
    const others = stage.target(w / 3, h / 3);
    const soft = stage.program(SOFT);
    const further = stage.program(behind(half));
    const paint = stage.program(picture(half));
    const back = stage.target(w / 3, h / 3);
    const air = specks(stage, half.pollen);
    const hang = [phone ? 1.58 : 5.0, 0.905] as const;
    return {
      paint({ t, near }) {
        // closed, then clear with its wings showing, then left empty
        const clear = ease(0.02, 0.3, near);
        const left = ease(0.32, 0.4, near);
        const moment = [(1 - clear) * (1 - left), clear * (1 - left), left] as const;
        const filled = ease(0.36, 0.8, near);
        const free = ease(0.31, 0.42, near);
        const mood: Mood = { filled, fold: folded(near, t), foldBefore: folded(near, t - 0.16), t };
        const show = ease(0.55, 1, near);
        const pose: Pose = {
          at: [
            hang[0] + mix(0.0, 0.05, free) + mix(0, phone ? 0.03 : 0.34, show),
            mix(0.5, 0.52, free) + mix(0, -0.03, show),
          ],
          size:
            mix(0.6, 0.665, Math.max(free * 0.75, filled)) *
            (phone ? 0.92 : 1.04) *
            mix(0.3, 1, free),
          turn: mix(1.12, 0.16, show) + 0.03 * Math.sin(t * 0.31),
          tilt: mix(0.05, -0.18, show),
          roll: mix(0.1, -0.12, show) + 0.02 * Math.sin(t * 0.83),
        };
        sharp.begin();
        for (const { mood: m, pose: p } of flock("near", t, near, shape))
          one.draw(sharp, m, p, 0.95, true);
        // ours is before them all
        stage.gl.clear(stage.gl.DEPTH_BUFFER_BIT);
        if (near > 0.31) one.draw(sharp, mood, pose);
        sharp.end();

        far.begin();
        for (const { mood: m, pose: p } of flock("far", t, near, shape))
          one.draw(far, m, p, 0.85, true);
        far.end();
        soft.use({ from: far.color.tex, one: [0.02 / shape, 0.02] });
        stage.fill(others);

        further.use({ trees, second, veil: half.veil, t, near, shape, hang });
        stage.fill(back);

        const floating = air(t, near);
        paint.use({
          behind: back.tex,
          insect: sharp.color.tex,
          others: others.tex,
          twig,
          shell,
          specks: floating.tex,
          coins: half.coins,
          moment,
          hang,
          t,
          near,
          shape,
          below: near < 0.36 ? 1 : 0,
          shade: half.shade,
          husk: half.husk,
          fine: Math.max(0, Math.log2((small ? 0.6 : 1) * (512 / 0.86 / h))),
        });
        stage.fill(null);
      },
    };
  };
};
