// Butterflies in true space: each has four wings on a body, beats them in bursts and glides between, and turns the
// way it flies. The sun behind the meadow shines through the wings; close to the lens they are out of focus.
import { NOISE, type Stage, type Target } from "../stage";
import { FIELD, type Frame } from "./field";
import { chance, drift } from "./fireflies";
import { across, add, dot, scaled, turned, unit, type Vec } from "./space";

const MANY = 90;
/** ... and on a narrow card, which looks at half as wide a piece of the meadow. */
const FEWER = 44;
/** Numbers for one part: its root (3), along the wing (3), forward (3), and what it is (4). */
const EACH = 13;
const PARTS = 5;
/** What a body counts as, after the three kinds of wing (monarch, common blue, large white). */
const BODY = 3;
const SHARP = 1.7;
/** Where the sun stands (sideways, up, ahead), as in the render script. */
const SUN: Vec = [0.485, 0.616, 0.621];

const WING_AT = `#version 300 es
precision highp float;
in vec3 root; in vec3 along; in vec3 ahead; in vec4 what;
out vec2 cell; flat out vec3 kind; flat out vec2 lens; out vec3 face; flat out vec3 span; flat out vec3 fore; out vec2 card; out float far;
uniform vec4 frame;
void main(){
  float i = float(gl_VertexID / 2) / 5.0, j = float(gl_VertexID % 2);
  float other = step(1.5, what.y); // the left wing is the right one in a mirror
  kind = vec3(what.x, what.y - 2.0 * other, what.z); lens = vec2(what.w, 0.0);
  float m = what.w + 0.08; // room round the wing for its own blur
  vec2 q = vec2(mix(-m, 1.0 + m, i), mix(-m, 1.0 + m, j));
  cell = q;
  vec3 up = normalize(cross(ahead, along)) * (1.0 - 2.0 * other); float size = length(along);
  // a wing is not stiff: its tip comes a little after its root
  float bend = q.x * q.x * kind.z;
  vec3 at = root + along * q.x + ahead * (q.y - (kind.x > 2.5 ? 0.5 : kind.y > 0.5 ? 0.80 : 0.30)) + up * size * bend;
  face = normalize(up - normalize(along) * 2.0 * q.x * kind.z);
  span = normalize(along); fore = normalize(ahead); far = at.z;
  card = (at.xy / at.z - frame.xy) / frame.zw;
  gl_Position = vec4(card * 2.0 - 1.0, 0.0, 1.0);
}`;
const WING = `#version 300 es
precision highp float;
in vec2 cell; flat in vec3 kind; flat in vec2 lens; in vec3 face; flat in vec3 span; flat in vec3 fore; in vec2 card; in float far; out vec4 o;
uniform sampler2D pattern, form, land; uniform vec3 sun;
${NOISE}
${FIELD}
vec4 wingAt(vec2 q, float row, float soft){
  vec2 k = vec2((kind.x + clamp(q.x, 0.004, 0.996)) / 3.0, 1.0 - (row + 1.0 - clamp(q.y, 0.004, 0.996)) / 4.0);
  vec4 c = soft > 0.0 ? textureLod(pattern, k, soft) : texture(pattern, k, 0.7);
  // where the picture of a wing ends it ends softly, over one point of the screen
  vec2 in_ = clamp((0.5 - abs(q - 0.5)) / max(fwidth(cell), vec2(0.004)) + 0.5, 0.0, 1.0);
  return vec4(c.rgb * c.rgb, c.a * in_.x * in_.y);
}
vec4 seen(float row){
  // a beating wing is a little smeared, its tip the most
  float swept = abs(kind.z) * cell.x * cell.x * 26.0, dim = max(lens.x * 150.0, swept);
  if (lens.x < 0.05) { vec4 c = wingAt(cell, row, dim < 1.8 ? 0.0 : log2(1.0 + dim)); return vec4(c.rgb * c.a, c.a); }
  vec4 sum = vec4(0.0); float lod = max(log2(lens.x * 256.0 * 0.7), 0.0);
  for (int k = 0; k < 6; k++) {
    float a = float(k) * 2.39996, r = sqrt((float(k) + 0.5) / 6.0) * lens.x;
    vec4 c = wingAt(cell + vec2(cos(a), sin(a)) * r, row, lod); sum += vec4(c.rgb * c.a, c.a);
  }
  return sum / 6.0;
}
// the body: a furry spindle with feelers; cell.y runs from the tail to the feelers' tips, cell.x across
void body(){
  float y = cell.y, x = (cell.x - 0.5) * 2.0, soft = 0.05 + lens.x * 5.0 * 0.2;
  float wide = 0.20 * smoothstep(0.02, 0.12, y) * smoothstep(0.46, 0.34, y) + 0.34 * exp(-pow((y - 0.50) / 0.085, 2.0)) + 0.22 * exp(-pow((y - 0.625) / 0.036, 2.0));
  float a = smoothstep(wide + soft, wide - soft, abs(x)) * step(0.02, y) * step(y, 0.70);
  float feel = 0.10 + (y - 0.64) * 1.75, dot1 = fwidth(x), thin = 0.022 + 0.05 * smoothstep(0.95, 0.99, y);
  float fine = min(1.0, thin / (dot1 * 0.7)); thin = max(thin, dot1 * 0.7);
  a = max(a, fine * smoothstep(thin + max(soft * 0.6, dot1), thin, abs(abs(x) - feel)) * step(0.64, y) * step(y, 0.995) * (1.0 - min(lens.x * 5.0, 1.0)) * 0.85);
  float round_ = 1.0 - pow(abs(x) / max(wide, 0.05), 2.0);
  vec3 fur = mix(vec3(0.030, 0.024, 0.022), vec3(0.16, 0.12, 0.085), clamp(round_, 0.0, 1.0) * (0.5 + 0.5 * noise(cell * vec2(9.0, 60.0))));
  float air = smoothstep(2.0, 9.0, far) * 0.24; fur = mix(fur, vec3(0.80, 0.86, 0.86), air);
  vec2 on = onPlate(card); float stem = farOf(texture(form, on).b);
  a *= 1.0 - texture(land, on).a * step(on.y, 0.998) * smoothstep(far, far * 0.88, stem);
  o = vec4(fur * a, a);
}
void main(){
  if (kind.x > 2.5) { body(); return; }
  vec2 p = frame.xy + card * frame.zw; vec3 eye = -normalize(vec3(p, 1.0));
  vec3 n = normalize(face); float side = sign(dot(n, eye)); // 1: we look at its upper side
  float row = kind.y + (side > 0.0 ? 0.0 : 2.0);
  // a wing seen on its edge is thinner than a point of the screen: it fades, or it would show as a row of dots
  vec4 c = seen(row) * smoothstep(0.04, 0.22, abs(dot(n, eye))); if (c.a < 0.003) discard;
  // a wing is a curved sheet with a fold along every vein, so no two parts of it take the sun alike
  vec3 up = n * side; vec2 q = clamp(cell, 0.0, 1.0);
  float turn = atan(q.y - (kind.y > 0.5 ? 0.80 : 0.30), q.x + 0.05);
  up = normalize(up + span * ((q.x - 0.45) * 0.55 + 0.10 * sin(turn * 21.0)) + fore * (q.y - 0.5) * 0.45);
  float to = dot(up, sun);
  vec3 own = c.rgb / max(c.a, 0.001);
  // at its root a wing lies in the shade of the body and of the other wing
  float shade = mix(0.50, 1.0, smoothstep(0.0, 0.42, q.x)) * (0.90 + 0.18 * noise(cell * vec2(26.0, 60.0)));
  vec3 front = own * (vec3(1.0, 0.92, 0.78) * smoothstep(-0.05, 0.9, to) * 1.75 + mix(vec3(0.30, 0.34, 0.26), vec3(0.46, 0.58, 0.74), up.y * 0.5 + 0.5) * 0.85);
  // the low sun behind the meadow comes through: the color between the veins glows, the dark scales stay dark
  float back = smoothstep(-0.10, 0.85, -to), gray = dot(own, vec3(0.3, 0.59, 0.11));
  vec3 through = own * mix(vec3(1.0), own / max(gray, 0.05), 0.30) * vec3(1.0, 0.89, 0.66) * back * 1.55;
  vec3 half_ = normalize(sun + eye); float sheen = pow(max(dot(up, half_), 0.0), 18.0) * 0.22;
  vec3 rgb = ((front + through) * shade + sheen * vec3(1.0, 0.97, 0.9)) * c.a;
  // far ones take on the color of the air
  float air = smoothstep(2.0, 9.0, far) * 0.24; rgb = mix(rgb, vec3(0.80, 0.86, 0.86) * c.a, air);
  vec2 on = onPlate(card); float stem = farOf(texture(form, on).b);
  float hidden = texture(land, on).a * step(on.y, 0.998) * smoothstep(far * 1.0, far * 0.88, stem);
  o = vec4(rgb, c.a) * (1.0 - hidden);
}`;

const SHADE_AT = `#version 300 es
precision highp float; in vec4 spot; in vec2 dark; out vec2 q; flat out float much; uniform vec4 frame;
void main(){
  q = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2.0 - 1.0; much = dark.x;
  gl_Position = vec4((spot.xy + q * spot.zw - frame.xy) / frame.zw * 2.0 - 1.0, 0.0, 1.0);
}`;
const SHADE = `#version 300 es
precision highp float; in vec2 q; flat in float much; out vec4 o;
void main(){ float r = dot(q, q); o = vec4(vec3(1.0), 1.0) * much * exp(-r * 3.2) * smoothstep(1.0, 0.6, r); }`;

interface Butterfly {
  kind: number;
  home: Vec;
  reach: Vec;
  ways: number[];
  pace: number;
  size: number;
  beat: number;
}

/** Where it is, and by looking a moment ahead which way it goes. */
const placeOf = (b: Butterfly, t: number): Vec => {
  const [a, c, d, e, f, g] = b.ways;
  return [
    b.home[0] + drift(t, b.pace, a, c) * b.reach[0],
    b.home[1] + drift(t, b.pace * 1.37, d, e) * b.reach[1] + Math.sin(t * 1.7 + a) * 0.006,
    b.home[2] + drift(t, b.pace * 0.83, f, g) * b.reach[2],
  ];
};

export function butterflies(
  stage: Stage,
  frame: Frame,
  pictures: { land: WebGLTexture; form: WebGLTexture; pattern: WebGLTexture }
) {
  const { gl } = stage;
  const most = stage.shape < 5 ? FEWER : MANY;
  const next = chance(11);
  const narrow = stage.shape < 5;
  const [left, foot, wide, tall] = frame;
  const first: readonly (readonly [number, number, number, number])[] = narrow
    ? [
        [0.47, 0.67, 1.5, 0],
        [0.53, 0.3, 1.5, 2],
        [0.76, 0.88, 1.5, 1],
        [0.58, 0.88, 2.4, 2],
      ]
    : [
        [0.5, 0.64, 1.52, 0],
        [0.64, 0.8, 1.52, 2],
        [0.42, 0.62, 1.5, 1],
        [0.61, 0.4, 2.1, 2],
        [0.765, 0.66, 1.52, 0],
      ];
  const flock: Butterfly[] = Array.from({ length: MANY }, (_, i) => {
    const own = first[i];
    const far = own?.[2] ?? 2.1 + 4 * next() ** 1.15;
    const u = own?.[0] ?? ((i * 0.618 + 0.22) % 1) * 1.06 - 0.03;
    const v = own?.[1] ?? 0.4 + 0.56 * next() ** 0.8;
    const roam = own ? 0.16 : 0.24;
    return {
      kind: own?.[3] ?? [0, 2, 1, 2, 0, 1, 2, 0, 1, 2][i % 10],
      home: [(left + u * wide) * far, (foot + v * tall) * far, far],
      reach: [roam * (narrow ? 0.5 : 1) * Math.sqrt(far), 0.022 * far, (own ? 0.03 : 0.08) * far],
      // the very first, which is nearly alone for a while, opens the card with its wings turned to us
      ways: Array.from({ length: 6 }, () => next() * 6.2832 + (i === 0 ? 2.2 : 0)),
      pace: (own ? 0.2 : 0.23) + 0.1 * next(),
      size: 1,
      beat: 21 + 8 * next(),
    };
  });
  // how long a forewing is, in meters
  const LONG = [0.052, 0.026, 0.038];

  const wing = stage.program(WING, WING_AT, ["root", "along", "ahead", "what"]);
  const shadow = stage.program(SHADE, SHADE_AT, ["spot", "dark"]);
  const parts = new Float32Array(MANY * PARTS * EACH);
  const spots = new Float32Array(MANY * 6);
  const list = (data: Float32Array, sizes: readonly number[]) => {
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    const step = sizes.reduce((a, b) => a + b, 0) * 4;
    let from = 0;
    sizes.forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, step, from);
      gl.vertexAttribDivisor(i, 1);
      from += size * 4;
    });
    return {
      send(n: number) {
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n);
      },
    };
  };
  const partList = list(parts, [3, 3, 3, 4]);
  const spotList = list(spots, [4, 2]);

  /** Writes one butterfly's five parts, the farthest first. */
  const write = (b: Butterfly, at: number, t: number, here: number) => {
    const p = placeOf(b, t);
    const q = placeOf(b, t + 0.12);
    const gone: Vec = [q[0] - p[0], (q[1] - p[1]) * 0.6, q[2] - p[2]];
    // it never stops in the air: at the end of a swing it turns through toward us or away
    const way = unit(add(gone, [0, 0, 0.004 * Math.sin(b.ways[2])]));
    // its back is turned a little to us, or we would see most of them edge on
    const right0 = unit(across([0, 1, -0.6], way));
    const before = placeOf(b, t - 0.25);
    const turn = Math.max(
      -0.7,
      Math.min(0.7, dot([q[0] - 2 * p[0] + before[0], 0, q[2] - 2 * p[2] + before[2]], right0) * 9)
    );
    // it flies nose up, leaning into its turns
    const nose = unit(turned(way, right0, -0.32));
    const right = unit(turned(right0, nose, turn));
    const up = across(nose, right);
    const burst = Math.min(1, Math.max(0, 0.62 + 0.75 * drift(t, 1.15, b.ways[0], b.ways[3])));
    const beat = t * b.beat * 0.92 + b.ways[1];
    const lift = 0.3 + burst * (0.42 + 0.72 * Math.sin(beat));
    const lag = -0.3 * burst * Math.cos(beat);
    const long = LONG[b.kind] * here;
    const c = add(p, scaled(up, -0.1 * long * burst * Math.sin(beat - 0.6)));
    const blur = (Math.abs(1 / p[2] - 1 / SHARP) * (p[2] < SHARP ? 0.0082 : 0.004) * p[2]) / long;
    const wings = [1, -1].flatMap((side) =>
      [1, 0].map((hind) => {
        const angle = lift * (hind ? 0.92 : 1) + (hind ? -0.03 : 0.02);
        const out = add(scaled(right, side * Math.cos(angle)), scaled(up, Math.sin(angle)));
        return { side, hind, out: scaled(out, long), z: out[2] };
      })
    );
    wings.sort((m, n) => n.z - m.z || n.hind - m.hind);
    const put = (row: number, root: Vec, along: Vec, ahead: Vec, what: readonly number[]) =>
      parts.set([...root, ...along, ...ahead, ...what], (at * PARTS + row) * EACH);
    wings.forEach((w, i) =>
      put(i < 2 ? i : i + 1, c, w.out, scaled(nose, long), [
        b.kind,
        w.hind + (w.side < 0 ? 2 : 0),
        lag,
        Math.min(blur, 0.6),
      ])
    );
    // the body lies flat to us
    const flat = unit(across(nose, unit(p)));
    const thick = long * 0.3;
    const root = add(add(c, scaled(flat, -thick / 2)), scaled(nose, long * 0.02));
    put(2, root, scaled(flat, thick), scaled(nose, long * 1.12), [BODY, 0, 0, Math.min(blur, 0.6)]);

    // its shadow, where the sun's way through it meets the flowers
    const fall = Math.max(0, (p[1] + 0.075) / SUN[1]);
    const s = add(p, scaled(SUN, -fall));
    const open = 0.35 + 0.65 * Math.abs(Math.cos(lift));
    const size = (long * 1.5 + fall * 0.05) / Math.max(s[2], 0.5);
    const dark = s[2] > 0.9 ? (0.62 * here) / (1 + fall * 5) : 0;
    spots.set([s[0] / s[2], s[1] / s[2], size * open, size * 0.5, dark, 0], at * 6);
  };

  return (to: { wings: Target; shade: Target }, breeze: WebGLTexture, t: number, near: number) => {
    const count = 1.6 + (most - 1.6) * near ** 2.1;
    const shown = flock
      .slice(0, Math.min(most, Math.ceil(count + 0.5)))
      .map((b, i) => ({ b, here: Math.min(1, Math.max(0, count - i + 0.5)) }))
      .filter(({ here }) => here > 0.02)
      .sort((m, n) => placeOf(n.b, t)[2] - placeOf(m.b, t)[2]);
    shown.forEach(({ b, here }, i) => write(b, i, t, here));
    const n = shown.length;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    stage.into(to.shade);
    gl.clear(gl.COLOR_BUFFER_BIT);
    spotList.send(n * 6);
    shadow.use({ frame });
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);

    stage.into(to.wings);
    gl.clear(gl.COLOR_BUFFER_BIT);
    partList.send(n * PARTS * EACH);
    const { land, form, pattern } = pictures;
    wing.use({ pattern, form, land, breeze, frame, sun: SUN });
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 12, n * PARTS);
    gl.disable(gl.BLEND);
  };
}
