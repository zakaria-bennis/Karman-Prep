// What the two halves of the scene share: where the flower stands at each moment, the soft water behind it, the
// focus of the lens, and what floats in the air.
import { NOISE, type OpenScene, type Stage } from "../stage";
import { dew } from "./dew";
import { lotus, type FlowerLight, type Look } from "./flower";
import { solid } from "./mesh";
import { specks } from "./specks";

export interface Half {
  light: "night" | "day";
  flower: Omit<FlowerLight, "light">;
  /** The color of the pollen in the air, and of the soft coins of light on the water. */
  pollen: readonly [number, number, number];
  coins: readonly [number, number, number];
  /** The shader's own part: vec3 behind(vec2 uv), vec3 air(vec2 uv, vec3 c) and vec3 film(vec3 c). */
  paint: string;
}

const LENS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D from, more; uniform vec2 one; uniform float wide;
void main(){
  vec4 mine = texture(from, uv); float m = texture(more, uv).r / max(mine.a, 0.01); bool here = mine.a > 0.01;
  float own = here ? min(wide, abs(m) * wide) : wide;
  // most of the picture needs no work: what is sharp, and what is far from the flower
  if (mine.a > 0.99 && own < 0.7) { o = mine; return; }
  if (!here) {
    vec2 r = wide * one; float any = texture(from, uv + vec2(r.x, 0.0)).a + texture(from, uv - vec2(r.x, 0.0)).a + texture(from, uv + vec2(0.0, r.y)).a + texture(from, uv - vec2(0.0, r.y)).a;
    if (any + texture(from, uv + r * 0.6).a + texture(from, uv - r * 0.6).a < 0.01) { o = vec4(0.0); return; }
  }
  vec4 sum = mine; float all = 1.0;
  float spin = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) * 6.283;
  for (int i = 0; i < 9; i++) {
    float r = sqrt((float(i) + 0.5) / 9.0) * wide, a = float(i) * 2.39996 + spin; vec2 q = uv + vec2(cos(a), sin(a)) * r * one;
    vec4 k = texture(from, q); float z = texture(more, q).r / max(k.a, 0.01), c = k.a > 0.01 ? min(wide, abs(z) * wide) : own;
    // what is sharp and lies behind does not spill over; what is soft does
    if (here && k.a > 0.01 && z < m) c = min(c, own + 0.6);
    float w = smoothstep(r - 0.7, r + 0.7, c); sum += k * w; all += w;
  }
  o = sum / all;
}`;

const SOFT = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D from; uniform vec2 one;
void main(){ vec4 s = vec4(0.0); for (int i = 0; i < 20; i++) { float r = sqrt((float(i) + 0.5) / 20.0), a = float(i) * 2.39996; s += texture(from, uv + vec2(cos(a), sin(a)) * r * one); } o = s / 20.0; }`;

const picture = (half: Half) => `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D flower, friends, water, specks; uniform float t, near, shape; uniform vec2 heart; uniform vec3 coins;
${NOISE}
vec3 pond(vec2 q){
  // the water moves what it mirrors a very little
  q += 0.0035 * vec2(sin(q.y * 22.0 + t * 0.5) + sin(q.x * 31.0 - t * 0.37), 1.4 * sin(q.x * 17.0 + t * 0.43));
  float wide = 0.97, tall = min(1.0, 3.52 / shape); vec3 c = texture(water, vec2(mix(0.5, q.x, wide), mix(0.42, q.y, tall))).rgb; return c * c;
}
// a film's curve: deep shadows, soft highlights
vec3 curve(vec3 x){ return pow(clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0), vec3(1.0 / 2.2)); }
${half.paint}
void main(){
  vec3 c = behind(uv) + texture(specks, uv).a * coins; vec4 f = texture(friends, uv); c = c * (1.0 - f.a) + f.rgb;
  f = texture(flower, uv); c = c * (1.0 - f.a) + f.rgb; c = film(air(uv, c + texture(specks, uv).rgb));
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 160.0, 1.0);
}`;

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Where the flower stands: it comes nearer as it opens, and we see more of it from above. */
function lookAt(stage: Stage, t: number, near: number): Look {
  const phone = stage.shape < 5;
  const sway = 0.018 * Math.sin(t * 0.43) + 0.009 * Math.sin(t * 0.97 + 1);
  const k = near * near * (3 - 2 * near);
  return {
    over: mix(0.16, 0.56, k),
    lean: sway + mix(-0.1, -0.03, k),
    turn: 0.05 * Math.sin(t * 0.21),
    at: phone ? [0.49, mix(0.05, 0.1, k)] : [mix(0.575, 0.57, k), mix(0.03, 0.05, k)],
    size: phone ? mix(0.98, 1.06, k) : mix(1.04, 1.22, k),
  };
}

export const openPond = (half: Half): OpenScene => {
  return async (stage) => {
    const small = stage.canvas.width <= 1300 ? "-small" : "";
    const [light, water] = await Promise.all([
      stage.picture(`/exam-scenes/bloom/light-${half.light}${small}.webp`),
      stage.picture(`/exam-scenes/bloom/water-${half.light}.webp`, "mirror"),
    ]);
    const { gl } = stage;
    // no smaller copies of the light: petals of different places would run into each other
    gl.bindTexture(gl.TEXTURE_2D, light);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const { width: w, height: h } = stage.canvas;
    const by: FlowerLight = { ...half.flower, light };
    const plant = lotus(stage, by);
    const drops = dew(stage, by);
    // a phone's screen is finer than the flower needs
    const size = small ? 0.86 : 1;
    const sharp = solid(stage, w * size, h * size);
    const far = solid(stage, w / 4, h / 4, 0);
    const friends = stage.target(w / 4, h / 4);
    const flower = stage.target(w * size, h * size);
    const lens = stage.program(LENS);
    const soft = stage.program(SOFT);
    const paint = stage.program(picture(half));
    const air = specks(stage, half.pollen);
    const phone = stage.shape < 5;
    return {
      paint({ t, near: day }) {
        // it breathes: opens and closes by a hair
        const near = Math.max(0, day - 0.011 * (1 + Math.sin(t * 0.36)));
        // others in the pond, behind and out of focus
        plant.grow(t, near);
        const look = lookAt(stage, t, near);
        far.begin();
        const others = phone
          ? ([[0.86, 0.3, 0.62, 2.1]] as const)
          : ([
              [0.785, 0.2, 0.7, 2.2],
              [0.4, 0.34, 0.5, 4.1],
            ] as const);
        others.forEach(([x, y, size, turn], i) => {
          const sway = 0.03 * Math.sin(t * 0.37 + i * 2);
          plant.draw(far, { over: 0.2, lean: sway + 0.06, turn, at: [x, y], size }, near, 0);
        });
        far.end();
        const spread = 0.055;
        soft.use({ from: far.color.tex, one: [spread / stage.shape, spread] });
        stage.fill(friends);

        drops.settle(plant.points, plant.normals);
        const focus = mix(0.16, 0.2, near);
        sharp.begin();
        plant.draw(sharp, look, near, focus);
        drops.draw(sharp, look, near, focus);
        sharp.end();
        lens.use({
          from: sharp.color.tex,
          more: sharp.more.tex,
          one: [1 / flower.w, 1 / flower.h],
          wide: 0.024 * flower.h,
        });
        stage.fill(flower);
        const floating = air(t, near);
        paint.use({
          specks: floating.tex,
          coins: half.coins,
          flower: flower.tex,
          friends: friends.tex,
          water,
          t,
          near,
          shape: stage.shape,
          heart: [look.at[0], look.at[1] + 0.2 * look.size],
        });
        stage.fill(null);
      },
    };
  };
};
