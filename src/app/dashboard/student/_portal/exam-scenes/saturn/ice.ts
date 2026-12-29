// Single pieces of the rings' ice, close by: broken lumps that turn slowly in the sun. Every piece is a true solid (a
// few cut faces), so light comes through where it is thin and flashes when a face turns to the sun.
import { NOISE, type Stage, type Target } from "../stage";

const PIECES = 46;

const PLACE = `#version 300 es
precision highp float; in vec3 a;
uniform float t, near, shape; uniform vec4 area;
out vec2 on; flat out float who, size, soft, show; flat out mat3 turn;
float h(float n){ return fract(sin(a.z * 91.7 + n * 37.1) * 43758.5453); }
void main(){
  who = a.z;
  // a few large ones pass near and out of focus, most are small
  float deep = pow(h(1.0), 4.0); size = mix(0.010, 0.17, deep); soft = 0.05 + 0.60 * smoothstep(0.25, 0.95, deep);
  float go = mix(0.0035, 0.0085, deep), along = fract(h(2.0) + t * go);
  // they stream the way the ring runs, each on its own lane beside the others
  float line = (h(3.0) + h(13.0) - 1.0); float x = mix(area.x, area.y, along);
  vec2 at = vec2(x, line * area.z + area.w + 0.20 * x * shape / 9.0 * (1.0 + 0.35 * x) + 0.02 * sin(t * 0.13 + who * 2.0));
  // each joins on its own day, and fades in and out at the ends of its way
  float from = 0.52 + 0.40 * h(4.0); show = smoothstep(from, from + 0.12, near) * smoothstep(0.0, 0.12, along) * smoothstep(1.0, 0.90, along);
  vec3 ax = normalize(vec3(h(5.0), h(6.0), h(7.0)) - 0.5); float an = mod(t * (0.10 + 0.22 * h(9.0)), 6.283185) + who, c = cos(an), s = sin(an), k = 1.0 - c;
  turn = mat3(c + ax.x * ax.x * k, ax.x * ax.y * k + ax.z * s, ax.x * ax.z * k - ax.y * s, ax.x * ax.y * k - ax.z * s, c + ax.y * ax.y * k, ax.y * ax.z * k + ax.x * s, ax.x * ax.z * k + ax.y * s, ax.y * ax.z * k - ax.x * s, c + ax.z * ax.z * k);
  // it grows into sight; a half-clear stone would look like glass
  size *= show; show = smoothstep(0.0, 0.25, show);
  on = a.xy * 1.75;
  vec2 p = at + on * size * vec2(1.0 / shape, 1.0);
  gl_Position = show > 0.0 ? vec4(p, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;

const PAINT = `#version 300 es
precision highp float; in vec2 on; flat in float who, size, soft, show; flat in mat3 turn; out vec4 o;
uniform vec3 light; uniform float dot1;
${NOISE}
float h(float n){ return fract(sin(who * 53.3 + n * 71.9) * 24634.6345); }
void main(){
  // the ray, in the piece's own space
  vec3 p = vec3(on, 3.0) * turn, d = vec3(0.0, 0.0, -1.0) * turn, s = light * turn;
  float into = -9.0, out_ = 9.0, gap = 9.0; vec3 ni = vec3(0.0), nx = vec3(0.0); float second = -9.0; vec3 n2 = vec3(0.0);
  for (int i = 0; i < 15; i++) {
    float f = float(i), z = 1.0 - 2.0 * (f + 0.5) / 15.0, a = f * 2.39996 + (h(f) - 0.5) * 1.5; z = clamp(z + (h(f + 20.0) - 0.5) * 0.30, -1.0, 1.0);
    vec3 n = vec3(sqrt(1.0 - z * z) * vec2(cos(a), sin(a)), z); n = normalize(n * vec3(1.0, 1.35, 1.7));
    float far = 0.62 + 0.36 * h(f + 40.0), b = dot(n, d), k = (far - dot(n, p)) / b;
    if (b < 0.0) { if (k > into) { second = into; n2 = ni; into = k; ni = n; } else if (k > second) { second = k; n2 = n; } }
    else if (k < out_) { out_ = k; nx = n; }
  }
  float inside = out_ - into, px = max(soft, 1.6 * dot1 / size);
  float cover = smoothstep(-px * 0.75, px * 0.75 + 0.02, inside * 0.5); if (cover <= 0.0) discard;
  inside = max(inside, 0.0); vec3 q = p + d * into;
  // the broken faces: worn edges, shallow dents
  vec3 n = normalize(ni + n2 * 0.9 * smoothstep(0.14, 0.0, into - second));
  float g1 = noise(q.xy * 5.0 + q.z * 6.0 + who), g2 = noise(q.yz * 5.0 - q.x * 6.0 + who), f1 = noise(q.xy * 19.0 + q.z * 17.0), f2 = noise(q.yz * 19.0 - q.x * 17.0);
  n = normalize(n + 0.30 * (vec3(g1, g2, g1 - g2 + 0.5) - 0.5) + 0.05 * (vec3(f1, f2, f2 - f1 + 0.5) - 0.5));
  // clear water ice: what we see in it is the dark behind, bent, and the sun that has found its way through
  vec3 sunny = vec3(1.0, 0.96, 0.90) * 1.6, half_ = normalize(s - d); float lit = max(dot(n, s), 0.0), graze = 1.0 - max(dot(n, -d), 0.0), rim = graze * graze * graze;
  vec3 bent = refract(d, n, 0.76), leave = normalize(nx + 0.25 * (vec3(g2, f1, g1) - 0.5));
  float found = pow(max(dot(normalize(bent + leave * 0.55), s), 0.0), 5.0), inner = pow(max(dot(reflect(bent, leave), s), 0.0), 9.0);
  // edges where two faces meet, in front and seen through behind, catch it too
  float seam = smoothstep(0.10, 0.0, into - second), veins = smoothstep(0.60, 0.80, noise((q + bent * inside * 0.6).xy * 5.0 + who * 3.0)) * smoothstep(0.35, 0.75, g2);
  vec3 blue = exp(-inside * vec3(0.95, 0.38, 0.16));
  vec3 c = vec3(0.030, 0.055, 0.090) * blue + sunny * blue * (found * 1.5 + inner * 1.1 + 0.42 * veins * (0.3 + lit) + 0.10 * lit);
  c += sunny * vec3(0.80, 0.92, 1.0) * (rim * (0.55 + 0.75 * max(dot(n, s) * 0.5 + 0.5, 0.0)) + seam * 0.34 * (0.35 + lit));
  c += sunny * (pow(max(dot(n, half_), 0.0), 90.0) * 5.0 + pow(max(dot(ni, half_), 0.0), 260.0) * 14.0);
  // now and then one whole face flashes blue white
  c += vec3(0.75, 0.90, 1.15) * pow(max(dot(ni, half_), 0.0), 30.0) * 0.55;
  float light_ = max(c.r, max(c.g, c.b)); c = pow(1.0 - exp(-c * 1.5), vec3(0.60));
  // the ring and the globe show through its middle
  float a = cover * show * clamp(0.30 + 0.55 * rim + 0.30 * veins + 0.9 * light_ + 0.25 * seam, 0.0, 1.0) * mix(1.0, 0.80, smoothstep(0.2, 0.6, soft)); o = vec4(c * a, a);
}`;

/** Paints the pieces over a picture. `light` is the sun as the card sees it: right, up, toward us. */
export function icePieces(stage: Stage) {
  const { gl } = stage;
  const piece = stage.program(PAINT, PLACE);
  const corners: number[] = [];
  for (let i = 0; i < PIECES; i++)
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ])
      corners.push(x, y, i + 1);
  const mesh = gl.createVertexArray();
  gl.bindVertexArray(mesh);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  const narrow = stage.shape < 5;
  return (to: Target | null, t: number, near: number, light: readonly number[]) => {
    if (near < 0.5) return;
    stage.into(to);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    piece.use({
      t,
      near,
      light,
      shape: stage.shape,
      dot1: 2 / stage.canvas.height,
      area: narrow ? [1.1, -0.35, 0.85, -0.1] : [1.05, -0.4, 0.8, -0.3],
    });
    gl.bindVertexArray(mesh);
    gl.drawArrays(gl.TRIANGLES, 0, PIECES * 6);
    gl.disable(gl.BLEND);
  };
}
