// Draws the koi: each a round body bent along its own middle line, with a tail and four thin fins that trail behind
// it, lit from above through the moving water, over a soft shadow that lies further off the higher the fish swims.
import type { Program, Stage } from "../stage";
import { FISH, POINTS, REACH, spine, type Fish } from "./swim";
import { LAMPLIGHT, type Lamps, type Look } from "./look";
import { mesh } from "./mesh";

/** Half the body's width seen from above, in body lengths, from the snout to where the tail fin begins. */
const WIDTH: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.008, 0.024],
  [0.03, 0.044],
  [0.08, 0.066],
  [0.15, 0.085],
  [0.25, 0.1],
  [0.37, 0.108],
  [0.5, 0.102],
  [0.65, 0.082],
  [0.8, 0.054],
  [0.92, 0.034],
  [1, 0.026],
  [1.4, 0.02],
];
const SAMPLES = 64;
const widths = Array.from({ length: SAMPLES + 1 }, (_, i) => {
  // closer together at the snout, where the outline turns fastest
  const s = (i / SAMPLES) ** 2;
  const n = Math.max(
    0,
    WIDTH.findIndex(([at]) => at > s)
  );
  const [a, b] = [WIDTH[Math.max(0, n - 1)], WIDTH[n]];
  const k = (s - a[0]) / (b[0] - a[0]);
  const soft = s < 0.03 ? Math.sqrt(k) : k;
  return (a[1] + (b[1] - a[1]) * (a[0] === 0 ? soft : k)).toFixed(4);
});

const PLACE = `#version 300 es
precision highp float;
in vec2 a;
uniform sampler2D lines; uniform float shape, row, size, kind, soft, flip; uniform vec2 shift, root, turn, reach;
out vec2 on; out vec2 side; out vec2 at; out float half_;
const float W[${SAMPLES + 1}] = float[](${widths.join(", ")});
float widthAt(float s){ float x = sqrt(clamp(s, 0.0, 1.0)) * ${SAMPLES}.0; int i = min(int(x), ${SAMPLES - 1}); return mix(W[i], W[i + 1], x - float(i)); }
vec4 lineAt(float s){
  float x = clamp(s / ${REACH.toFixed(3)}, 0.0, 1.0) * ${POINTS - 1}.0; int i = min(int(x), ${POINTS - 2}); int r = int(row);
  vec4 p = texelFetch(lines, ivec2(i, r), 0), q = texelFetch(lines, ivec2(i + 1, r), 0); float k = x - float(i);
  float bend = q.z - p.z; bend -= 6.283185 * floor(bend / 6.283185 + 0.5);
  return vec4(mix(p.xy, q.xy, k), p.z + bend * k, 0.0);
}
void main(){
  vec2 p; float angle; on = a; half_ = 0.0;
  if (kind < 0.5) {
    // the body; a shadow is a little wider, by how soft it is
    float s = a.x * a.x * 0.35 + a.x * 0.65; s = mix(-soft * 0.6, 1.0, s); vec4 l = lineAt(max(s, 0.0)); angle = l.z;
    half_ = widthAt(max(s, 0.0)) * size + soft * size * smoothstep(-soft * 0.6, soft * 0.6 + 0.001, s);
    vec2 t = vec2(cos(angle), sin(angle)); p = l.xy + min(s, 0.0) * -t * size + vec2(-t.y, t.x) * a.y * half_; on.x = s;
  } else if (kind < 1.5) {
    // the tail fin stands upright, so it is seen narrow, and opens as it leans over in the beat
    vec4 l = lineAt(0.955 + a.x * reach.x); angle = l.z;
    p = l.xy + vec2(-sin(angle), cos(angle)) * (a.y * reach.y + turn.x * a.x * a.x) * size;
  } else {
    angle = turn.x + turn.y * a.x; float mid = turn.x + turn.y * a.x * 0.5;
    p = root + reach.x * size * (a.x * vec2(cos(mid), sin(mid)) + flip * a.y * vec2(-sin(angle), cos(angle)) * reach.y);
  }
  at = p; p += shift; side = vec2(cos(angle), sin(angle));
  gl_Position = vec4(p / vec2(shape, 1.0) * 2.0 - 1.0, 0.0, 1.0);
}`;

const BODY = `#version 300 es
precision highp float;
in vec2 on, side, at; in float half_; out vec4 o;
uniform sampler2D coats, form, net; uniform float coat, shape, deep, size, metal; uniform vec3 toSun, sunlight, skylight, tint; uniform float murk, bright;
${LAMPLIGHT}
void main(){
  float v = clamp(on.y, -0.985, 0.985); vec2 uv = vec2(clamp(on.x, 0.002, 0.995), 0.5 - v * 0.47);
  vec3 skin = pow(texture(coats, vec2(uv.x, 1.0 - (coat + 1.0 - uv.y) / 8.0), -0.6).rgb, vec3(2.45)); float gray = dot(skin, vec3(0.3, 0.59, 0.11)); skin = max(vec3(0.0), mix(vec3(gray), skin, 1.16));
  vec3 f = texture(form, vec2(uv.x, uv.y)).rgb;
  // round across, and falling off toward the snout and the tail
  float round_ = v * mix(0.92, 0.72, smoothstep(0.25, 0.0, on.x));
  float slope = -smoothstep(0.16, 0.0, on.x) * 0.75 + smoothstep(0.55, 1.0, on.x) * 0.10;
  vec2 lean = vec2(-slope, round_) + vec2(-(f.x - 0.5), -(f.y - 0.5)) * 1.15;
  // the ridge of the back
  lean.y += 0.16 * sign(v) * exp(-abs(v) * 9.0) * smoothstep(0.3, 0.42, on.x);
  vec2 across = vec2(-side.y, side.x);
  vec3 n = normalize(vec3(side * lean.x + across * lean.y, sqrt(max(0.05, 1.0 - round_ * round_))));
  float caustic = textureLod(net, (at + toSun.xy * 0.1) / vec2(shape, 1.0), 0.0).r;
  float sun = max(0.0, dot(n, toSun) * 1.12 - 0.02);
  vec3 lit = sunlight * sun * (0.62 + 0.42 * min(caustic, 3.0)) + skylight * (0.18 + 0.82 * n.z * n.z);
  lit += lamplight(at) * (0.45 + 0.55 * n.z);
  // gold skin throws back the warm part of any light
  lit = mix(lit, dot(lit, vec3(0.3, 0.5, 0.2)) * vec3(1.28, 1.0, 0.72), min(metal, 0.85));
  // light that went into the pale flesh comes out again a little further on, warm
  lit += sunlight * vec3(0.10, 0.045, 0.03) * (1.0 - abs(v)) * skin.r;
  vec3 c = skin * lit;
  float shine = max(0.0, dot(n, normalize(toSun + vec3(0.0, 0.0, 1.0))));
  // the wet line of light along the back, broken by the scales, and a softer sheen beside it
  float ridge = (v - 0.20 * dot(across, toSun.xy) * 2.0) / 0.10; float wet = exp(-ridge * ridge) * smoothstep(0.03, 0.12, on.x) * smoothstep(1.0, 0.7, on.x) * (0.35 + 0.9 * smoothstep(0.42, 0.75, f.z));
  c += (sunlight * 0.75 + skylight) * wet * 0.20;
  c += sunlight * (pow(shine, 70.0) * 0.42 + pow(shine, 14.0) * 0.08) * f.z * (0.5 + 0.5 * caustic) * mix(vec3(1.0), skin * 2.2, metal) * (1.0 + metal);
  c = mix(c, tint, murk * deep * 0.5) * bright;
  // the edge turns away under the body
  c *= 1.0 - 0.62 * smoothstep(0.55, 1.0, abs(on.y));
  float edge = fwidth(on.y) * 1.2; float a = smoothstep(1.0, 1.0 - edge, abs(on.y));
  o = vec4(c * a, a);
}`;

const FIN = `#version 300 es
precision highp float;
in vec2 on, side, at; out vec4 o;
uniform sampler2D fins, net; uniform float kind, shape, deep, thick; uniform vec3 toSun, sunlight, skylight, tint, dye, base; uniform float murk, bright;
${LAMPLIGHT}
void main(){
  vec2 uv = vec2((clamp(on.x, 0.004, 0.996) + (kind > 1.5 ? 0.0 : 1.0)) * 0.5, 0.5 + on.y * 0.495);
  vec4 f = texture(fins, uv); float a = min(clamp(f.g * 1.5 - 0.03, 0.0, 1.0) * thick, 0.96);
  float caustic = textureLod(net, at / vec2(shape, 1.0), 0.0).r;
  vec3 skin = mix(base, dye, smoothstep(0.08, 0.55, on.x));
  // thin skin lets the light through and glows with it
  vec3 c = skin * (0.55 + 0.6 * f.r) * (sunlight * (0.62 + 0.3 * min(caustic, 3.0)) + skylight + lamplight(at));
  c = mix(c, tint, murk * deep) * bright;
  o = vec4(c * a, a);
}`;

const SHADOW = `#version 300 es
precision highp float;
in vec2 on; in float half_; out vec4 o;
uniform sampler2D fins; uniform float kind, soft, size, dark; uniform vec3 shade;
void main(){
  float a;
  if (kind < 0.5) {
    float in_ = (1.0 - abs(on.y)) * half_ / (soft * size);
    a = smoothstep(0.0, 1.6, in_) * smoothstep(1.0, 1.0 - soft, on.x);
  } else a = textureLod(fins, vec2((on.x + (kind > 1.5 ? 0.0 : 1.0)) * 0.5, 0.5 + on.y * 0.495), 2.0 + soft * 40.0).g * 0.42;
  o = vec4(mix(vec3(1.0), shade, a * dark), 1.0);
}`;

/** What the fins of each coat are made of: near the body, further out, and how metallic the skin is. */
const DYES: readonly { base: readonly number[]; dye: readonly number[]; metal: number }[] = [
  { base: [0.86, 0.72, 0.62], dye: [0.9, 0.9, 0.88], metal: 0 },
  { base: [0.86, 0.48, 0.08], dye: [0.95, 0.72, 0.32], metal: 0.8 },
  { base: [0.8, 0.76, 0.7], dye: [0.86, 0.87, 0.87], metal: 0 },
  { base: [0.72, 0.26, 0.09], dye: [0.72, 0.76, 0.82], metal: 0 },
  { base: [0.02, 0.02, 0.03], dye: [0.82, 0.8, 0.78], metal: 0 },
  { base: [0.84, 0.78, 0.7], dye: [0.92, 0.92, 0.9], metal: 0.15 },
  { base: [0.02, 0.02, 0.03], dye: [0.8, 0.8, 0.8], metal: 0 },
  { base: [0.86, 0.24, 0.05], dye: [0.95, 0.52, 0.24], metal: 0.6 },
];

export function koi(stage: Stage, pictures: Record<"coats" | "form" | "fins", WebGLTexture>) {
  const { gl } = stage;
  const body = stage.program(BODY, PLACE);
  const fin = stage.program(FIN, PLACE);
  const shadow = stage.program(SHADOW, PLACE);
  const lines = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, lines);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const points = new Float32Array(POINTS * FISH * 4);
  const long = mesh(stage, 34, 4, -1);
  const short = mesh(stage, 9, 2, -1);

  /** A fish's parts, back to front: what each is and where it grows. */
  const parts = (f: Fish, row: number) => {
    const at = (s: number) => {
      const i = Math.round((s / REACH) * (POINTS - 1));
      return points.subarray((row * POINTS + i) * 4, (row * POINTS + i) * 4 + 3);
    };
    const out: { kind: number; flip: number; root: number[]; turn: number[]; reach: number[] }[] =
      [];
    // the fins spread when it is slow or turns, and fold along it when it swims hard
    const row_ = Math.sin(f.beat * 0.5);
    for (const [s, off, long, wide, rest] of [
      [0.6, 0.075, 0.125, 0.7, 0.42],
      [0.255, 0.088, 0.225, 0.86, 0.95],
    ])
      for (const flip of [-1, 1]) {
        const [x, y, a] = at(s);
        const inner = Math.max(-0.35, Math.min(0.35, f.turning * flip * 0.7));
        const open = rest * (1.18 - 0.5 * f.effort) + 0.16 * row_ * flip * rest + inner * rest;
        const way = a + Math.PI - flip * open;
        out.push({
          kind: 2,
          flip: -flip,
          root: [x - Math.sin(a) * flip * off * f.size, y + Math.cos(a) * flip * off * f.size],
          turn: [way, flip * (0.35 + 0.25 * Math.cos(f.beat * 0.5) * flip)],
          reach: [long, wide],
        });
      }
    const lean = Math.sin(f.beat - 6.6);
    out.push({
      kind: 1,
      flip: 1,
      root: [0, 0],
      turn: [0.03 * lean, 0],
      reach: [0.36, 0.1 + 0.05 * Math.abs(lean)],
    });
    return out;
  };

  const draw = (program: Program, values: Parameters<Program["use"]>[0]) => {
    program.use(values);
    (values.kind === 0 ? long : short)();
  };

  return (fish: readonly Fish[], ahead: number, look: Look, net: WebGLTexture, lamps: Lamps) => {
    fish.forEach((f, i) => spine(f, ahead, points, i));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, lines);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, POINTS, FISH, 0, gl.RGBA, gl.FLOAT, points);
    gl.enable(gl.BLEND);
    const { shape } = stage;
    const order = fish
      .map((f, row) => ({ f, row }))
      .filter(({ f }) => f.x < shape + 1.4 * f.size && f.y > -1.4 && f.y < 2.4)
      .sort((a, b) => b.f.deep - a.f.deep);
    for (const { f, row } of order) {
      const all = parts(f, row);
      const still = { kind: 0, flip: 1, root: [0, 0], turn: [0, 0], reach: [0, 0] };
      const base = { lines, shape, row, size: f.size };
      const up = 1 - f.deep;
      const shift = [-look.toSun[0] * (0.12 + 0.36 * up), -look.toSun[1] * (0.12 + 0.36 * up)];
      gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
      const cast = { ...base, fins: pictures.fins, shift, soft: 0.012 + 0.034 * up };
      for (const part of [...all, still])
        draw(shadow, { ...cast, ...part, shade: look.shade, dark: 1 - 0.2 * up });
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const { base: near, dye, metal } = DYES[f.coat];
      const light = {
        toSun: look.toSun,
        sunlight: look.sunlight,
        skylight: look.skylight,
        tint: look.tint,
        murk: look.murk,
        bright: look.fish,
        deep: f.deep,
        net,
        ...lamps,
        shift: [0, 0],
        soft: 0,
      };
      for (const part of all)
        draw(fin, {
          ...base,
          ...light,
          fins: pictures.fins,
          ...part,
          base: near,
          dye,
          thick: part.kind === 1 ? 1.25 : 0.86,
        });
      draw(body, {
        ...base,
        ...light,
        coats: pictures.coats,
        form: pictures.form,
        ...still,
        coat: f.coat,
        metal,
      });
    }
    gl.disable(gl.BLEND);
  };
}
