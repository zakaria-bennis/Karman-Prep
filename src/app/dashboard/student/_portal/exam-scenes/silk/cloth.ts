// Long ribbons of silk in slow air. Each is a true sheet: a line that winds through the air, a width that turns about
// it, and folds that run down its length and wander across it. Where the sheet lies over itself or over another, the
// light has to pass through every layer, so single cloth is sheer and folded cloth is deep in color.
import { NOISE, type OpenScene, type Stage } from "../stage";

type Color = readonly [number, number, number];

export interface Silks {
  /** The ribbons' dyes in the order they join: how much of each color of light passes through one layer. */
  dyes: readonly Color[];
  /** Where the light comes from (right, up, toward us), its color, and the light of the air around. */
  light: Color;
  sun: Color;
  air: Color;
  /** How much of the light one layer stops. */
  dense: number;
  /** How bright the cloth is behind the words. */
  calm: number;
  /** How much light is left deep in a fold. */
  deep: number;
  /** How strong the satin gleam is, and how much light comes through from behind. */
  gleam: number;
  through: number;
  /** Pale cloth in the sun: its shadows turn richer instead of darker, and it brightens where it lies double. */
  pastel: number;
  /** GLSL: `vec3 behind(vec2 uv)`, and the last step to the card's color. */
  behind: string;
  finish: string;
}

/** One ribbon: its number, when it joins, its height on the card, its half width, how it lies over the others. */
interface Ribbon {
  from: number;
  high: number;
  wide: number;
  seed: number;
}
const RIBBONS: readonly Ribbon[] = [
  { from: -1, high: 0.02, wide: 0.4, seed: 1.3 },
  { from: 0.2, high: 0.1, wide: 0.36, seed: 4.1 },
  { from: 0.45, high: -0.12, wide: 0.38, seed: 7.7 },
  { from: 0.6, high: 0.16, wide: 0.34, seed: 2.6 },
  { from: 0.76, high: -0.04, wide: 0.42, seed: 9.2 },
];

// one point for each knot of the net: where it is in the air, and how deep in a fold
const SHAPE = `#version 300 es
precision highp float; out vec4 o; uniform float t, near, shape, along, across; uniform vec4 own; uniform vec4 more;
float bump(float x){ float s = sin(x); return s * (0.72 + 0.28 * s * s); }
void main(){
  // two knots beyond each end, so the slope is known at the hems too
  float s = (gl_FragCoord.x - 0.5) / (along - 1.0), v = ((floor(gl_FragCoord.y) - more.x) / (across - 1.0)) * 2.0 - 1.0;
  float x = mix(-0.7, shape + 0.7, s), p = own.w, wide = own.z;
  float calm = mix(0.75, 1.30, near);
  float y = own.y + calm * (0.20 * sin(x * 0.74 - t * 0.21 + p) + 0.10 * sin(x * 1.67 - t * 0.33 + p * 2.3) + 0.035 * sin(x * 3.3 - t * 0.55 + p * 1.7));
  float z = 0.40 * sin(x * 0.93 - t * 0.24 + p * 1.9) + 0.16 * sin(x * 2.1 - t * 0.37 + p * 0.7);
  // the width turns about the line, slowly, now broad to us, now edge on, now over
  float turn = 0.25 * sin(p * 5.0) + 1.10 * sin(x * 0.70 - t * 0.17 + p * 1.3) + 0.55 * sin(x * 1.63 - t * 0.29 + p * 2.9);
  // the folds: gathered in some places, let go in others
  float hold = smoothstep(-0.8, 0.8, sin(x * 1.13 - t * 0.20 + p * 3.1) + 0.4 * sin(x * 2.5 - t * 0.31 + p));
  float drift = 1.2 * sin(x * 1.2 - t * 0.27 + p) + 0.6 * sin(x * 2.7 - t * 0.42 + p * 2.0);
  float f1 = bump(v * 5.2 + drift + x * 1.6 - t * 0.16 + p), f2 = bump(v * 11.0 - drift * 0.9 + x * 2.6 - t * 0.23 + p * 2.0), f3 = sin(v * 23.0 + drift * 2.2 - x * 3.4 + t * 0.31 + p * 4.0);
  float swell = sin(v * 2.1 - x * 2.3 + t * 0.35 + p * 1.5);
  float h = (0.105 * f1 + 0.066 * f2 * (0.55 + 0.45 * hold) + 0.020 * f3 * (0.35 + 0.65 * hold)) * mix(0.75, 1.25, hold) + 0.05 * swell;
  float w = wide * mix(1.0, 0.58, hold) * (v + 0.05 * sin(v * 10.4 + drift + p) * hold);
  vec2 way = vec2(cos(turn), sin(turn));
  o = vec4(x + 0.10 * v * sin(x * 0.8 - t * 0.2 + p) + 0.03 * f2 * hold, y + way.x * w - way.y * h, z + way.y * w + way.x * h, h / 0.12);
}`;

const PLACE = `#version 300 es
precision highp float; precision highp int; in vec2 a;
uniform sampler2D net; uniform float shape, row, along, across; uniform vec4 own;
out vec3 at, over, down; out vec2 on; out float deep;
vec4 knot(vec2 g){ return texelFetch(net, ivec2(clamp(g.x, 0.0, along - 1.0), row + g.y), 0); }
void main(){
  vec4 p = knot(a); at = p.xyz; deep = p.w;
  over = knot(a + vec2(1, 0)).xyz - knot(a - vec2(1, 0)).xyz; down = knot(a + vec2(0, 1)).xyz - knot(a - vec2(0, 1)).xyz;
  on = vec2(p.x, (a.y / (across - 1.0)) * 2.0 - 1.0);
  vec2 q = vec2(p.x - shape * 0.5, p.y) / (1.0 - 0.16 * p.z);
  gl_Position = vec4(q.x / (shape * 0.5), q.y * 2.0, 0.0, 1.0);
}`;

const PAINT = (look: Silks) => `#version 300 es
precision highp float; in vec3 at, over, down; in vec2 on; in float deep; layout(location = 0) out vec4 o; layout(location = 1) out vec4 mass;
uniform vec3 dye, light; uniform vec4 own; uniform float show;
${NOISE}
const vec3 SUN = vec3(${look.sun.join(",")}), AIR = vec3(${look.air.join(",")});
void main(){
  vec3 warp = normalize(over), weft = normalize(down), n = normalize(cross(over, down));
  if (n.z < 0.0) n = -n;
  // where the cloth bends within one point, its gleam is spread as wide as the bend
  vec3 bend = fwidth(n); float tight = min(dot(bend, bend), 0.5), rough = sqrt(0.0225 + 0.6 * tight);
  // the weave: warp threads down the ribbon, weft across it, seen only where they are wider than a point
  vec2 g = vec2(on.x * 110.0, on.y * own.z * 110.0), px = fwidth(g); float fine = smoothstep(0.9, 0.25, max(px.x, px.y));
  float slub = noise(vec2(on.x * 3.0, on.y * 70.0 + own.w)) - 0.5, weave = (sin(g.x * 6.2832) * sin(g.y * 6.2832)) * fine;
  n = normalize(n + warp * (0.05 * slub) + weft * (0.10 * slub + 0.10 * weave));
  float nl = dot(n, light), nv = max(n.z, 0.04);
  vec3 h = normalize(light + vec3(0.0, 0.0, 1.0));
  // satin: the gleam is drawn out along the thread, so it runs down the folds
  float nh = max(dot(n, h), 1e-3), a1 = dot(h, warp) / 0.42, a2 = dot(h, weft) / rough, e = (a1 * a1 + a2 * a2) / (nh * nh); float sheen = exp(-e) * (0.15 / rough) * smoothstep(-0.1, 0.35, nl), glow = exp(-e * 0.16) * smoothstep(-0.2, 0.4, nl);
  float broad = pow(max(nl, 0.0), 1.5);
  // folds shade themselves: deep down between them less light arrives
  float open_ = mix(${look.deep.toFixed(3)}, 1.0, smoothstep(-0.90, 0.60, deep));
  vec3 body = dye * dye * (AIR * (0.55 + 0.45 * n.y) + SUN * broad * 0.42) * open_ + dye * dye * SUN * glow * 0.42 * open_;
  // light from behind comes through the cloth in its own deep color
  float behind_ = pow(clamp(0.5 - 0.5 * nl, 0.0, 1.0), 1.3) + 0.08; body += dye * sqrt(dye) * SUN * behind_ * ${look.through.toFixed(3)} * mix(0.6, 1.0, open_);
  float day_ = open_ * (0.35 + 0.65 * smoothstep(-0.5, 0.9, nl)); vec3 rich = pow(dye, vec3(3.0 - 2.1 * day_));
  body = mix(body, rich * (0.76 + 0.42 * day_) * (0.55 * AIR + 0.55 * SUN) + pow(dye, vec3(1.3)) * SUN * behind_ * 0.42, ${look.pastel.toFixed(1)});
  vec3 c = body * (1.0 + 0.25 * slub + 0.18 * weave) + SUN * mix(dye, vec3(1.0), 0.42) * sheen * ${look.gleam.toFixed(3)} * (0.75 + 0.5 * open_) + SUN * pow(sheen, 6.0) * ${(look.gleam * 0.35).toFixed(3)};
  // slantwise there is more thread in the way: thin cloth turns deep at its turns
  float a = 1.0 - pow(1.0 - ${look.dense.toFixed(3)}, 1.0 / max(nv, 0.12));
  // a rolled hem on both sides
  float side = 1.0 - abs(on.y), ps = fwidth(on.y); float hem = smoothstep(0.030, 0.018, side) * smoothstep(0.0, 0.008, side) * smoothstep(0.012, 0.004, ps); a = mix(a, 0.93, hem * 0.8); c *= 1.0 - 0.18 * hem + 0.5 * hem * sheen;
  a *= smoothstep(0.0, max(ps * 2.0, 0.002), side) * show;
  // what lies nearer counts for more
  float w = exp(at.z * 10.0) * a * a; o = vec4(c * w, a); mass = vec4(w, 0.0, 0.0, a);
}`;

/** The cloth's light, already thinned by what shows through it. */
const LAYERS = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D cloth, mass;
void main(){
  ivec2 at = ivec2(gl_FragCoord.xy); vec4 c = texelFetch(cloth, at, 0);
  o = vec4(c.rgb / max(texelFetch(mass, at, 0).r, 1e-4) * (1.0 - c.a), c.a);
}`;

const PICTURE = (look: Silks) => `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D silk; uniform float t, near, shape;
${NOISE}
${look.behind}
void main(){
  // edges are smoothed along the way they run
  vec2 px = 1.0 / vec2(textureSize(silk, 0)); vec3 l = vec3(0.3, 0.5, 0.2);
  float nw = dot(texture(silk, uv + px * vec2(-0.7, 0.7)).rgb, l), ne = dot(texture(silk, uv + px * vec2(0.7, 0.7)).rgb, l), sw = dot(texture(silk, uv + px * vec2(-0.7, -0.7)).rgb, l), se = dot(texture(silk, uv + px * vec2(0.7, -0.7)).rgb, l);
  vec2 run = vec2(sw + se - nw - ne, nw + sw - ne - se); float least = max((nw + ne + sw + se) * 0.04, 0.004);
  run = clamp(run / (min(abs(run.x), abs(run.y)) + least), -5.0, 5.0) * px;
  vec4 s4 = 0.25 * (texture(silk, uv + run * 0.17) + texture(silk, uv - run * 0.17) + texture(silk, uv + run * 0.42) + texture(silk, uv - run * 0.42)); vec3 c = s4.rgb; float clear_ = s4.a;
  // the words stand on the calm end of it
  c *= mix(${look.calm.toFixed(2)} * mix(${look.calm < 1 ? "0.55" : "1.0"}, 1.0, step(5.0, shape)), 1.0, smoothstep(mix(0.27, 0.16, step(5.0, shape)), mix(0.60, 0.42, step(5.0, shape)), uv.x));
  c *= 1.0 + 0.16 * ${look.pastel.toFixed(1)} * smoothstep(0.35, 0.05, clear_);
  c += behind(uv) * clear_;
  ${look.finish}
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 150.0, 1.0);
}`;

const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

export function silk(stage: Stage, look: Silks): ReturnType<OpenScene> {
  const { gl, shape } = stage;
  const { width: w, height: h } = stage.canvas;
  const narrow = shape < 5;
  const along = narrow ? 150 : 360;
  const across = narrow ? 36 : 48;
  const rows = across + 2;
  const net = stage.target(along, rows * RIBBONS.length);
  const form = stage.program(SHAPE);
  const sheet = stage.program(PAINT(look), PLACE);
  const layers = stage.program(LAYERS);
  const picture = stage.program(PICTURE(look));
  // on a large card a little larger than it, so the edges of the folds are smooth when it is drawn down
  const [cw, ch] = narrow ? [w * 0.85, h * 0.85] : [w * 1.06, h * 1.06];
  const cloth = stage.target(cw, ch);
  const mass = stage.target(cw, ch);
  const whole = stage.target(cw, ch);
  // both pictures are painted at once
  gl.bindFramebuffer(gl.FRAMEBUFFER, cloth.fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, mass.tex, 0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);

  const knots: number[] = [];
  for (let i = 0; i < along; i++) for (let j = 0; j < across; j++) knots.push(i, j);
  const faces: number[] = [];
  for (let i = 0; i < along - 1; i++)
    for (let j = 0; j < across - 1; j++) {
      const k = i * across + j;
      faces.push(k, k + across, k + 1, k + 1, k + across, k + across + 1);
    }
  const mesh = gl.createVertexArray();
  gl.bindVertexArray(mesh);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(knots), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(faces), gl.STATIC_DRAW);
  const long = Math.hypot(...look.light);

  return Promise.resolve({
    paint({ t, near }) {
      const up = RIBBONS.map((r) => smooth(r.from, r.from + 0.16, near));
      const own = RIBBONS.map((r, i) => [
        r.from,
        r.high * (0.4 + 0.6 * near),
        r.wide * (0.78 + 0.22 * near) * (0.6 + 0.4 * up[i]),
        r.seed,
      ]);
      const size = { shape, along, across };
      stage.into(net);
      gl.enable(gl.SCISSOR_TEST);
      RIBBONS.forEach((_, i) => {
        if (up[i] === 0) return;
        gl.scissor(0, i * rows, along, rows);
        form.use({ ...size, t, near, own: own[i], more: [i * rows + 1, 0, 0, 0] });
        stage.fill(net);
      });
      gl.disable(gl.SCISSOR_TEST);

      stage.into(cloth);
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]);
      gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 1]);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
      RIBBONS.forEach((_, i) => {
        if (up[i] === 0) return;
        sheet.use({
          ...size,
          net: net.tex,
          row: i * rows + 1,
          own: own[i],
          dye: look.dyes[i],
          light: look.light.map((v) => v / long),
          show: up[i],
        });
        gl.bindVertexArray(mesh);
        gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_INT, 0);
      });
      gl.disable(gl.BLEND);
      layers.use({ cloth: cloth.tex, mass: mass.tex });
      stage.fill(whole);
      picture.use({ silk: whole.tex, t, near, shape });
      stage.fill(null);
    },
  });
}
