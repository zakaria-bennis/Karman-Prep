// Saturn from a craft that drifts toward it. A week before the exam it hangs far off, small and whole among the stars;
// each day it stands nearer, and on exam day its rings sweep across the whole card, with single pieces of their ice
// turning by in the sun.
import { NOISE, type OpenScene } from "../stage";
import { SATURN, seenFrom, type Eye } from "./globe";
import { icePieces } from "./ice";
import { ringStrip } from "./rings";

const PICTURE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform float t, near, dot1, calm; uniform vec4 moonA, moonB, moonC;
${NOISE}
${SATURN}
vec3 stars(vec3 d){
  vec3 sum = vec3(0.0); vec2 p = vec2(dot(d, right), dot(d, up)) / lens.y;
  for (int k = 0; k < 3; k++) {
    float fine = k == 0 ? 3.2 : k == 1 ? 7.5 : 13.0; vec2 g = p * fine + 40.0, i = floor(g); float r = hash(i + float(k) * 19.0);
    if (r < 0.74) continue;
    vec2 c = 0.15 + 0.7 * vec2(hash(i + 3.1), hash(i + 7.7)); float q = length(g - i - c) / (fine * dot1);
    float mag = pow((r - 0.74) / 0.26, 8.0) * 1.2 + 0.035;
    vec3 tint = mix(vec3(1.0, 0.84, 0.68), vec3(0.72, 0.83, 1.0), hash(i + 11.0));
    sum += tint * mag * exp(-q * q * mix(1.6, 0.6, clamp(mag, 0.0, 1.0)));
  }
  float band = fbm(p * 0.9 + 7.0); return sum + vec3(0.010, 0.014, 0.026) * smoothstep(0.35, 0.8, band);
}
/* a moon: a small ball of ice with old craters */
vec4 moon(vec4 m, vec3 d){
  vec3 to = m.xyz - eye; float k = dot(to, d); vec3 off = to - d * k; float r = length(off) / m.w, w = fwidth(r);
  if (r > 1.0 + w || k < 0.0) return vec4(0.0);
  vec3 n = normalize(-off / m.w - d * sqrt(max(1.0 - r * r, 0.0))); float s = dot(n, sun);
  float pits = noise(n.xy * 5.0 + n.z * 4.0 + 9.0) * 0.6 + noise(n.yz * 13.0 + n.x * 9.0) * 0.4;
  vec3 c = vec3(0.96, 0.95, 0.92) * (0.62 + 0.45 * pits) * smoothstep(-0.03, 0.10, s + (pits - 0.5) * 0.16) * pow(max(s, 0.0), 0.6) + 0.006;
  return vec4(c, smoothstep(1.0 + w, 1.0 - w, r));
}
/* the ring's ice catches the sun: single points flash as they turn on their way round */
float glitter(vec3 p, float px){
  float r = length(p.xy), a = atan(p.y, p.x), sum = 0.0;
  float level = log2(max(px, 1e-5) * 3.0), l0 = floor(level), f = level - l0;
  for (int k = 0; k < 2; k++) {
    float size = exp2(l0 + float(k)), row = floor(r / size), many = floor(6.28318 * row * size / (size * 2.0));
    float go = 0.055 / pow(max(row * size, 1.0), 1.5) + 0.002 * (hash(vec2(row, 5.0)) - 0.5);
    float along = fract(a / 6.28318 + 0.5 + fract(go * t / 6.28318)) * many, cell = floor(along);
    float h = hash(vec2(mod(row, 977.0), mod(cell, 1013.0) + 3.0)); if (h < 0.80) continue;
    vec2 q = vec2(fract(r / size) - 0.5, (fract(along) - 0.5) * 2.0);
    float turn = pow(0.5 + 0.5 * sin(t * (0.5 + 1.6 * fract(h * 91.0)) + h * 400.0), 14.0);
    sum += (k == 0 ? 1.0 - f : f) * turn * exp(-dot(q, q) * 30.0) * (h - 0.80) * 5.0;
  }
  return sum;
}
void over(inout vec3 c, inout float open_, vec4 x){ c += open_ * x.rgb * x.a; open_ *= 1.0 - x.a; }
void main(){
  vec3 d = rayAt(uv);
  // where the ray meets the plane of the rings, and how much of them one pixel holds
  float kr = -eye.z / d.z; vec3 pr = eye + d * kr; float r = length(pr.xy), px = length(vec2(dFdx(r), dFdy(r)));
  float blur = log2(max(px * 4096.0 / ${(1.153).toFixed(3)}, 1.0)) - 0.35; bool ring = kr > 0.0 && r < 2.4;
  // the globe
  vec3 q = eye / vec3(1.0, 1.0, FLAT), e = d / vec3(1.0, 1.0, FLAT); float ee = dot(e, e), qe = dot(q, e), miss = length(q - e * qe / ee), wide = fwidth(miss);
  float full = smoothstep(1.0 + wide * 0.8, 1.0 - wide * 0.8, miss), kg = (-qe - sqrt(max(qe * qe - ee * (dot(q, q) - 1.0), 0.0))) / ee;

  vec3 c = vec3(0.0); float open_ = 1.0; vec4 rl = vec4(0.0, 0.0, 0.0, 1.0);
  if (ring) {
    rl = ringLight(pr, d, blur); float lit = pastGlobe(pr);
    float g = (glitter(pr, px) + 1.3 * glitter(pr * 1.37, px * 0.75) * smoothstep(3.0, 1.0, kr)) * (1.0 - rl.a) * lit; rl.rgb += vec3(1.0, 0.95, 0.86) * g * mix(0.0, 1.5, smoothstep(0.45, 1.0, near));
  }
  bool before = ring && (full < 0.01 || kr < kg);
  vec4 ma = moon(moonA, d), mb = moon(moonB, d), mc = moon(moonC, d);
  if (before) { c += rl.rgb; open_ *= rl.a; }
  over(c, open_, ma);
  if (full > 0.0) over(c, open_, vec4(globe(eye + d * kg, d, wide, 0.0), full));
  if (ring && !before) { c += open_ * rl.rgb; open_ *= rl.a; }
  over(c, open_, mb); over(c, open_, mc);
  c = c * 1.30 + open_ * (stars(d) + vec3(0.004, 0.007, 0.016));

  c *= mix(1.0, mix(0.30, 1.0, smoothstep(0.16, 0.44, uv.x)), calm);
  float top = max(c.r, max(c.g, c.b)); c = mix(c, vec3(top), 0.18 * smoothstep(0.9, 2.4, top));
  c = 1.0 - exp(-c * 1.5);
  c = pow(c, vec3(1.0 / 1.75));
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 60.0) - 0.5) / 140.0, 1.0);
}`;

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export const open: OpenScene = async (stage) => {
  const rings = ringStrip(stage);
  const picture = stage.program(PICTURE);
  const pieces = icePieces(stage);
  const narrow = stage.shape < 5;
  return {
    paint({ t, near }) {
      const k = near ** 1.5;
      // it never stands still: a slow, wide sway that takes minutes
      const sway = Math.sin(t * 0.021);
      const from: Eye = {
        far: Math.exp(mix(Math.log(21), Math.log(narrow ? 5 : 3.1), k)),
        round: 0.02 * sway,
        above: mix(0.36, 0.1, k) + 0.008 * Math.sin(t * 0.031 + 1),
        roll: mix(-0.3, -0.12, k),
        half: mix(0.075, 0.115, k),
        at: narrow ? [mix(0.3, 0.45, k), mix(0, 0.45, k)] : [mix(0.9, 0.3, k), mix(0, 0.2, k)],
      };
      const lit = [-0.95, 0.38] as const;
      const sun = [
        Math.cos(lit[1]) * Math.cos(lit[0]),
        Math.cos(lit[1]) * Math.sin(lit[0]),
        Math.sin(lit[1]),
      ];
      const orbit = (r: number, a: number, size: number) => [
        r * Math.cos(a),
        r * Math.sin(a),
        0,
        size,
      ];
      const view = seenFrom(from, stage.shape);
      picture.use({
        rings,
        ...view,
        sun,
        spin: (t * 0.006) % (2 * Math.PI),
        t,
        near,
        // on a narrow card the words stand over it
        calm: narrow ? 1 : 0,
        dot1: 1.9 / stage.canvas.height,
        moonA: orbit(3.2, 0.5 + t * 0.0009, 0.018),
        moonB: orbit(4.2, 2.5 + t * 0.0007, 0.03),
        moonC: orbit(5.6, -2.6 + t * 0.0005, 0.035),
      });
      stage.fill(null);
      const toward = (way: readonly number[]) => way.reduce((sum, v, i) => sum + v * sun[i], 0);
      pieces(null, t, near, [toward(view.right), toward(view.up), -toward(view.ahead)]);
    },
  };
};
