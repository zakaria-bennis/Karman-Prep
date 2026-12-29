/* What is in the air over the two ships' sea: the lighthouse's beam, the sun's shafts, fog that drifts; and what flies and flutters: boards, streamers. */
import { THREE } from "./kit";
import { PRE } from "./paint";
import { AIR, SEA, clear, swell } from "./ship-sea";

/* a cone of light, seen by the fog in it. It goes on into the painting */
const BEAM_VERT = /* glsl */ `
uniform vec3 uFrom, uTo, uEyeAt; uniform vec2 uWide; uniform float uLong, uOver;
attribute vec2 round_;
varying vec3 vAt, vRest, vN, vWorld, vBay, vTrue; varying vec4 vTone; varying float vDeep;
void main() {
  vec3 z = normalize(uTo), x = normalize(cross(z, vec3(0.0, 1.0, 0.03))), y = cross(x, z);
  float s = round_.y * round_.y * 0.35 + round_.y * 0.65; vec3 n = x * cos(round_.x) + y * sin(round_.x);
  vec4 at = vec4(uFrom + z * uLong * s + n * mix(uWide.x, uWide.y, s), 1.0);
  vTrue = at.xyz; vN = n; vDeep = -at.z; vTone = vec4(s, 0.0, 0.0, 0.0); vRest = vTrue;
  if (at.z < 0.0) at.xy = uEyeAt.xy + (at.xy - uEyeAt.xy) * uEyeAt.z / (uEyeAt.z - at.z);
  if (at.z < 0.15) at.z = 0.03 + 0.12 / (1.0 + (0.15 - at.z) / 0.12);
  vBay = at.xyz; at.xy += (uEyeAt.xy - at.xy) * uOver / (uEyeAt.z - at.z); at.z += uOver; /* the frame's carving must not cut into it */
  vAt = at.xyz; vec4 w = modelMatrix * vec4(at.xyz, 1.0); vWorld = w.xyz / w.w;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const BEAM_FRAG = /* glsl */ `${PRE}
${AIR}
varying vec3 vTrue; varying float vDeep; uniform vec3 uGives; uniform float uFade;
void main() {
  if (vDeep > 0.0 && (abs(vBay.x + 0.006) > 1.035 || abs(vBay.y - 2.057) > 0.9375)) discard;
  if (vTrue.y < ${SEA.toFixed(3)}) discard;
  vec3 v = normalize(uEyeAt - vTrue); float nv = abs(dot(normalize(vN), v)), s = vTone.x;
  float puff = rough3(vec3(vTrue.xz * 2.4 + vec2(uClock * 0.10, 0.0), vTrue.y * 3.0)) * 0.65 + rough3(vTrue * 7.0 + vec3(uClock * 0.16, 0.0, 3.0)) * 0.35;
  float a = pow(nv, 1.7) * (0.35 + 1.15 * smoothstep(0.25, 0.75, puff)) * smoothstep(1.0, 0.35, s) * exp(-s * uFade) * smoothstep(0.0, 0.03, s);
  vec3 c = uGives * a * (uRaw > 0.5 ? 1.0 : 1.0); c = c / (1.0 + c * 0.55);
  gl_FragColor = vec4(c + (grainy(gl_FragCoord.xy) - 0.5) / 255.0 * step(0.002, a), 0.0);
}`;
export class Beam {
  constructor(stage, sky, wide, long, fade, over = 0) {
    const g = new THREE.BufferGeometry(),
      r = [],
      idx = [],
      A = 28,
      L = 44;
    for (let j = 0; j <= L; j++)
      for (let i = 0; i <= A; i++) {
        r.push((i / A) * Math.PI * 2, j / L);
        if (i < A && j < L) {
          const a = j * (A + 1) + i;
          idx.push(a, a + 1, a + A + 1, a + 1, a + A + 2, a + A + 1);
        }
      }
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((r.length / 2) * 3), 3));
    g.setAttribute("round_", new THREE.BufferAttribute(new Float32Array(r), 2));
    g.setIndex(idx);
    this.u = {
      ...sky,
      uFrom: { value: new THREE.Vector3() },
      uTo: { value: new THREE.Vector3(1, 0, 0) },
      uWide: { value: new THREE.Vector2(...wide) },
      uLong: { value: long },
      uFade: { value: fade },
      uOver: { value: over },
      uGives: { value: new THREE.Vector3() },
    };
    const m = (this.mesh = new THREE.Mesh(g, clear(this.u, BEAM_VERT, BEAM_FRAG)));
    m.frustumCulled = false;
    m.renderOrder = 3;
    stage.group.add(m);
  }
}

/* fog over the water: large soft puffs, each on its own slow way, for ever */
const FOG_VERT = /* glsl */ `
attribute vec4 seed;
uniform vec3 uEyeAt; uniform vec4 uFit; uniform float uTall, uMuch, uDay;
uniform vec3 uGlowAt2, uGlowIs2, uPaneSky, uPaneSun, uPaneAt;
${AIR}
varying vec4 vIs; varying vec3 vLit;
vec3 beamOn(vec3 p) { vec3 d = p - uBeamAt; float l = length(d.xz), off = 1.0 - dot(d.xz, uBeamTo.xz) / max(l, 1e-3); return uBeamIs * exp(-off * 60.0) / (0.55 + 0.16 * l * l); }
void main() {
  float life = 15.0 + 10.0 * seed.w, t = fract(uClock / life + seed.x), on_ = smoothstep(0.0, 0.25, t) * smoothstep(1.0, 0.70, t);
  vec3 p = vec3(mix(-1.62, 1.15, fract(seed.y + t * 0.16)), ${SEA.toFixed(3)} + 0.02 + 0.16 * seed.z * seed.z, 0.10 + 1.02 * fract(seed.w * 7.3 + 0.1 * t));
  on_ *= smoothstep(-1.62, -1.40, p.x) * smoothstep(1.15, 0.95, p.x);
  float big = 0.20 + 0.24 * fract(seed.z * 9.1);
  vLit = mix(vec3(0.050, 0.068, 0.096), mix(vec3(0.74, 0.68, 0.59), vec3(0.165, 0.205, 0.245), uStorm), uDay) + uSunIs * 0.06 + beamOn(p) * 0.22;
  vIs = vec4(on_ * uMuch, seed.x, seed.y * 6.283 + 0.10 * uClock * (seed.x - 0.5), seed.z);
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
  gl_PointSize = min(uTall * big * projectionMatrix[1][1] * 0.5 / gl_Position.w * 2.0, 900.0);
}`;
const FOG_FRAG = /* glsl */ `${PRE.replace("varying vec3 vAt, vRest, vN, vWorld, vBay;", "const vec3 vAt = vec3(0.0), vRest = vec3(0.0), vN = vec3(0.0), vWorld = vec3(0.0), vBay = vec3(0.0);").replace("varying vec4 vTone;", "varying vec4 vIs; varying vec3 vLit; const vec4 vTone = vec4(1.0);")}
uniform float uClock;
void main() {
  vec2 q = gl_PointCoord - 0.5; float d = length(q * vec2(1.0, 1.75)) * 2.0; if (d > 1.0 || vIs.x < 0.002) discard;
  float s = sin(vIs.z), o = cos(vIs.z), up_ = -q.y; vec2 w = mat2(o, -s, s, o) * q;
  float n = rough3(vec3(w * 3.6 + vIs.y * 40.0, uClock * 0.10 + vIs.y * 9.0)), a = smoothstep(1.0, 0.05, d + (n - 0.5) * 1.0); a *= a * smoothstep(1.0, 0.75, d) * vIs.x;
  vec3 c = vLit * (0.74 + 0.45 * n + 0.3 * up_);
  gl_FragColor = uRaw > 0.5 ? vec4(c * a, a) : vec4(clamp(film(c), 0.0, 1.0) * a, a);
}`;
export class Fog {
  constructor(stage, sky, n) {
    const g = new THREE.BufferGeometry(),
      c = (i) => {
        const x = Math.sin(i * 71.3 + 2.9) * 43758.5453;
        return x - Math.floor(x);
      };
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute(
      "seed",
      new THREE.BufferAttribute(
        Float32Array.from({ length: n * 4 }, (_, i) => c(i + 1)),
        4
      )
    );
    this.u = { ...sky, uTall: { value: 900 }, uMuch: { value: 0 } };
    const m = new THREE.Points(g, clear(this.u, FOG_VERT, FOG_FRAG));
    m.frustumCulled = false;
    m.renderOrder = 2.5;
    stage.group.add(m);
  }
}

/* a long streamer at each masthead: no country's, only a color */
export class Streamer {
  constructor(top, long, wide) {
    const n = (this.n = 26),
      g = (this.geometry = new THREE.BufferGeometry()),
      tone = new Uint8Array((n + 1) * 2 * 4),
      idx = [];
    Object.assign(this, { top, long, wide });
    for (let i = 0; i <= n; i++)
      for (const s of [0, 1]) {
        tone.set([255, 255, 140, 2 * 17], (i * 2 + s) * 4);
        if (i < n && !s) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
      }
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3));
    g.setAttribute("tone", new THREE.BufferAttribute(tone, 4));
    g.setIndex(idx);
  }
  /** `blow` 1: it stands out on the wind; 0: it hangs. The wind goes along x of the ship, a little to the side. */
  lay(t, blow, side) {
    const p = this.geometry.attributes.position.array,
      m = this.geometry.attributes.normal.array,
      d = this.long / this.n;
    let [x, y, z] = this.top;
    for (let i = 0; i <= this.n; i++) {
      const u = i / this.n,
        w = Math.sin(u * 9 - t * 7.2) * 0.75 * (0.25 + u) + Math.sin(u * 17 - t * 11.5) * 0.25 * u,
        fall = (1 - blow) * 1.25 + 0.1 + 0.22 * Math.sin(u * 5.5 - t * 4.1) * u;
      const X = Math.cos(fall) * Math.cos(side + w * blow),
        Z = Math.cos(fall) * Math.sin(side + w * blow) + 0.25 * w * (1 - blow),
        Y = -Math.sin(fall),
        h = this.wide * (1 - 0.72 * u) * 0.5;
      if (i) {
        x += X * d;
        y += Y * d;
        z += Z * d;
      }
      const k = i * 6,
        l = Math.hypot(X, Z) || 1;
      p[k] = x + ((Y * X) / l) * h * 0.6;
      p[k + 1] = y + h;
      p[k + 2] = z;
      p[k + 3] = x;
      p[k + 4] = y - h;
      p[k + 5] = z;
      for (const e of [0, 3]) {
        m[k + e] = -Z / l;
        m[k + e + 1] = 0;
        m[k + e + 2] = X / l;
      }
    }
    this.geometry.attributes.position.needsUpdate = this.geometry.attributes.normal.needsUpdate = true;
  }
}

/* the boards that burst out of her side: thrown, and then they swim */
const FLY = [
  [0.9, 1.45, 0.75, 7, 5],
  [1.35, 0.95, 0.55, -6, 8],
  [0.35, 1.75, 0.95, 9, -4],
  [1.1, 0.6, 0.95, 4, 11],
  [-0.15, 1.2, 1.15, -8, 6],
  [0.65, 1.95, 0.45, 11, 3],
];
const PLANK = new THREE.Vector3(1.35, 1.7, 1.7),
  spin = new THREE.Matrix4(),
  eul = new THREE.Euler();
export function boards(t, clock, rough, from, out) {
  FLY.forEach(([a, b, c, r, s], i) => {
    const e = Math.max(0, t - 0.02 * i),
      land = (b * 0.62 + Math.sqrt((b * 0.62) ** 2 + 2 * 2.6 * 0.06)) / 2.6,
      f = Math.min(e, land),
      swim = Math.max(0, e - land),
      slow = 1 - Math.exp(-swim * 0.8);
    const x = from[0] + a * 0.34 * f + a * 0.1 * slow + 0.01 * Math.sin(clock * 0.5 + i * 2) * slow,
      z = Math.min(1.09, from[2] + c * 0.36 * f + c * 0.06 * slow),
      h = swell(x, z, clock, rough);
    const y = swim > 0 ? SEA + h - 0.002 - 0.05 * Math.exp(-swim * 4) * Math.sin(Math.min(Math.PI, swim * 7)) : from[1] + b * 0.62 * f - 1.3 * f * f,
      flat = Math.min(1, swim * 3);
    eul.set(
      r * f * (1 - flat) + (Math.PI / 2) * flat + 0.1 * Math.sin(clock * 1.3 + i) * flat,
      i * 1.1 + s * f * 0.6 + 0.12 * swim * (i % 2 ? 1 : -1) * Math.exp(-swim * 0.1),
      s * f * (1 - flat)
    );
    out[i].copy(spin.makeRotationFromEuler(eul));
    out[i].scale(PLANK);
    if (t < 0) out[i].makeScale(0, 0, 0);
    out[i].setPosition(x, t < 0 ? 0.5 : y, z);
  });
}
