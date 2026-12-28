/* Drops of water, each on its own way down. */
import { THREE } from "./kit";
import { WATERY } from "./can-paint";
import { PRE } from "./paint";

export const G = 5.4; /* how fast things fall in here: as they would beside people this size */

/* Drops: each a small round lens, drawn out by its own speed. */
const DROP_VERT = /* glsl */ `
attribute vec4 born, speed;
uniform float uClock, uTall, uTime;
uniform vec4 uFit;
varying vec3 vBay, vAt; varying vec4 vIs;
void main() {
  float t = uClock - born.x, k = t / speed.w, big = 0.0;
  vec3 p = vec3(9.0), w = vec3(0.0, -1.0, 0.0);
  float h = fract(born.x * 91.7 + born.y * 733.0);
  if (t >= 0.0 && k < 1.0) {
    p = born.yzw + speed.xyz * t; p.y -= ${(G / 2).toFixed(2)} * t * t;
    w = speed.xyz - vec3(0.0, ${G.toFixed(2)} * t, 0.0);
    big = (0.0028 + 0.0046 * h * h) * smoothstep(1.0, 0.92, k);
  }
  vAt = p; vBay = p * uFit.w + uFit.xyz;
  vec4 a = projectionMatrix * viewMatrix * modelMatrix * vec4(vBay, 1.0), b = projectionMatrix * viewMatrix * modelMatrix * vec4(vBay + w * 0.010, 1.0);
  vec2 d = b.xy / b.w - a.xy / a.w;
  d.x *= projectionMatrix[1][1] / projectionMatrix[0][0];
  float fast = clamp(length(w) * 1.3, 1.0, 4.5);
  gl_Position = a;
  gl_PointSize = big > 0.0 ? max(uTall * big * 0.834 * projectionMatrix[1][1] / a.w * fast, 2.0) : 0.0;
  vIs = vec4(length(d) > 1e-6 ? normalize(d) : vec2(0.0, 1.0), fast, big);
}`;
const DROP_FRAG = /* glsl */ `${PRE.replace("varying vec3 vAt, vRest, vN, vWorld, vBay;", "varying vec3 vAt, vBay; const vec3 vRest = vec3(0.0), vN = vec3(0.0), vWorld = vec3(0.0);").replace("varying vec4 vTone;", "varying vec4 vIs; const vec4 vTone = vec4(1.0);")}
${WATERY}
uniform float uLive;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * vec2(2.0, -2.0), w = vIs.xy;
  vec2 e = vec2(dot(q, vec2(w.y, -w.x)) * vIs.z, dot(q, w));
  float d = length(e);
  if (d > 1.0 || vIs.w <= 0.0) discard;
  vec3 v = normalize(uEyeAt - vAt), x = normalize(cross(vec3(0.0, 1.0, 0.0), v)), y = cross(v, x), n = normalize(x * e.x + y * e.y + v * sqrt(1.0 - d * d));
  float f;
  vec3 c = water_(n, v, 0.0, f) * 1.15 + mix(0.05, 0.12, uDay);
  float a = smoothstep(1.0, 0.7, d) * uLive * 0.85;
  gl_FragColor = uRaw > 0.5 ? vec4(c * a, a) : vec4(clamp(film(c), 0.0, 1.0) * a, a);
}`;
/* Drops of water, known from beginning to end. */
export class Drops {
  constructor(stage, sun) {
    this.stage = stage;
    this.sun = sun;
    this.list = [];
    this.k = 0;
  }
  chance() {
    const x = Math.sin(++this.k * 78.233 + 1.7) * 43758.5453;
    return x - Math.floor(x);
  }
  /** falls until it reaches `low` */
  add(t, p, w, low) {
    const h = Math.max(0.001, p[1] - low),
      life = (w[1] + Math.sqrt(w[1] * w[1] + 2 * G * h)) / G;
    this.list.push([t, ...p, ...w, life]);
    return life;
  }
  done() {
    const n = this.list.length,
      g = new THREE.BufferGeometry(),
      a = [new Float32Array(n * 4), new Float32Array(n * 4)];
    this.list.forEach((e, i) => {
      a[0].set(e.slice(0, 4), i * 4);
      a[1].set(e.slice(4), i * 4);
    });
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    ["born", "speed"].forEach((k, i) => g.setAttribute(k, new THREE.BufferAttribute(a[i], 4)));
    this.u = { ...this.stage.shared, ...this.sun, uClock: { value: 0 }, uTall: { value: 900 }, uLive: { value: 0 } };
    const m = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: DROP_VERT,
        fragmentShader: DROP_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      })
    );
    m.frustumCulled = false;
    m.renderOrder = 4;
    this.stage.group.add(m);
  }
}
