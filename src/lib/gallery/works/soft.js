/* What the sculptures wear and stir up: cloth that hangs and trails, dust and sparks; and the opening lines of every painted picture. */
import { THREE, row } from "./kit";
import { FRAG } from "./paint";

export const FILM = FRAG.slice(FRAG.indexOf("\nvec3 film("), FRAG.indexOf("\nuniform vec3 uGlowAt"));
export const LUMP = FRAG.slice(FRAG.indexOf("float hash(vec3 p)"), FRAG.indexOf("vec3 bumped("));
export const HEAD = /* glsl */ `
precision highp float;
varying vec3 vAt, vRest, vN, vWorld, vBay;
varying vec4 vTone;
uniform float uDay, uRaw, uTime, uNear;
uniform vec3 uEyeAt, uLamp, uSun;
${FILM}
${LUMP}
/* premultiplied: what it gives off, and how much of what is behind it hides */
void give(vec3 c, float a) {
  a = clamp(a, 0.0, 1.0);
  gl_FragColor = uRaw > 0.5 ? vec4(c * a, a) : vec4(clamp(film(c) + (grainy(gl_FragCoord.xy) - 0.5) / 255.0, 0.0, 1.0) * a, a);
}`;

/* A band of cloth, two edges for every link, drawn smooth. */
export class Cloth {
  constructor(links, fine = 4, across = 10) {
    Object.assign(this, { links, fine, across, rows: (links - 1) * fine + 1 });
    const n = this.rows * (across + 1),
      g = (this.geometry = new THREE.BufferGeometry()),
      tone = new Uint8Array(n * 4),
      idx = [];
    for (let i = 0; i < this.rows; i++)
      for (let k = 0; k <= across; k++) {
        const o = (i * (across + 1) + k) * 4;
        tone.set([225, 235, (i / (this.rows - 1)) * 255, (k / across) * 255], o);
        if (i < this.rows - 1 && k < across) {
          const a = i * (across + 1) + k,
            b = a + across + 1;
          idx.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    for (const w of ["position", "normal"]) g.setAttribute(w, new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("tone", new THREE.BufferAttribute(tone, 4));
    g.setIndex(idx);
    this.now = new Float32Array(links * 6);
  }
  lay(track, f, ripple) {
    const { links: L, fine, across: C, rows, now } = this,
      p = this.geometry.attributes.position,
      P = p.array;
    row(track, f, now);
    const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let i = 0; i < rows; i++) {
      const k = Math.min(L - 2, Math.floor(i / fine)),
        t = i / fine - k,
        g = [Math.max(0, k - 1), k, k + 1, Math.min(L - 1, k + 2)].map((x) => x * 6);
      const e = Array.from({ length: 6 }, (_, q) => cr(now[g[0] + q], now[g[1] + q], now[g[2] + q], now[g[3] + q], t));
      const d = Array.from({ length: 3 }, (_, q) => (now[g[2] + q] + now[g[2] + q + 3] - now[g[1] + q] - now[g[1] + q + 3]) / 2),
        s = [e[3] - e[0], e[4] - e[1], e[5] - e[2]];
      const n = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]],
        l = Math.hypot(...n) || 1;
      for (let c = 0; c <= C; c++) {
        const u = c / C,
          fold = 0.003 * Math.sin(u * 7.0 + ripple * 2.2 - i * 0.16) * Math.min(1, Math.max(0, (i - 11 * fine) / 12)) + 0.005 * Math.sin(u * Math.PI);
        for (let q = 0; q < 3; q++) P[(i * (C + 1) + c) * 3 + q] = e[q] + s[q] * u + (n[q] / l) * fold;
      }
    }
    p.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }
}

/* Dust, sparks and moon dust. Each grain's whole life is known beforehand, so any moment can be drawn by itself. */
const GRAIN_VERT = /* glsl */ `
attribute vec4 born, speed; /* when and where; which way and how long it lives */
attribute vec4 kind;        /* how big, how heavy, how much the air holds it, what it is */
uniform float uClock, uTall;
uniform vec4 uFit;
varying vec3 vIs;
void main() {
  float t = uClock - born.x, k = t / speed.w;
  vec3 p = vec3(9.0);
  float big = 0.0;
  vIs = vec3(0.0, kind.w, fract(born.x * 91.7 + kind.x * 733.0));
  if (t >= 0.0 && k < 1.0) {
    p = born.yzw + speed.xyz * (1.0 - exp(-kind.z * t)) / kind.z;
    p.y -= kind.y * (t - (1.0 - exp(-kind.z * t)) / kind.z) / kind.z;
    p += 0.012 * vec3(sin(t * 3.1 + vIs.z * 60.0), 0.0, cos(t * 2.7 + vIs.z * 40.0)) * k;
    big = kind.x * (kind.w < 0.5 ? 0.55 + 1.9 * sqrt(k) : 1.0 - 0.5 * k);
    vIs.x = kind.w < 0.5 ? (1.0 - k) * (1.0 - k) * smoothstep(0.0, 0.05, k) : (1.0 - k * k) * (0.75 + 0.25 * sin(t * 30.0 + vIs.z * 50.0));
    if (kind.w < 0.5) p.y = max(p.y, ${"0.625"});
  }
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p * uFit.w + uFit.xyz, 1.0);
  gl_PointSize = max(uTall * big * 0.834 * projectionMatrix[1][1] / gl_Position.w, big > 0.0 ? 1.6 : 0.0);
}`;
const GRAIN_FRAG = /* glsl */ `
precision highp float;
uniform float uDay, uLive;
uniform vec3 uDust; /* the dust's own color, against gray stone's */
varying vec3 vIs;
${LUMP}
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float d = length(q) * 2.0;
  if (d > 1.0 || vIs.x <= 0.0) discard;
  if (vIs.y < 0.5) {
    float a = vIs.x * uLive * smoothstep(1.0, 0.0, d + 0.9 * (rough3(vec3(q * 5.0, vIs.z * 40.0)) - 0.45)) * 0.34;
    gl_FragColor = vec4(mix(vec3(0.30, 0.25, 0.20), vec3(0.80, 0.74, 0.66), uDay) * uDust * a, a);
  } else {
    float a = vIs.x * uLive * (exp(-d * d * 9.0) + 0.25 * (1.0 - d) * (1.0 - d));
    vec3 c = vIs.y < 1.5 ? mix(vec3(1.0, 0.66, 0.26), vec3(1.0, 0.62, 0.16), uDay) : mix(vec3(0.80, 0.90, 1.0), vec3(1.0, 1.0, 0.98), uDay);
    gl_FragColor = vec4(c * a * mix(1.5, 1.1, uDay), a * mix(0.1, 0.8, uDay));
  }
}`;
export class Grains {
  constructor(stage) {
    this.stage = stage;
    this.list = [];
    this.k = 0;
  }
  chance() {
    const x = Math.sin(++this.k * 127.1 + 3.7) * 43758.5453;
    return x - Math.floor(x);
  }
  add(t, at, way, life, size, heavy, hold, what) {
    this.list.push([t, ...at, ...way, life, size, heavy, hold, what]);
  }
  burst(t, at, n, f) {
    for (let i = 0; i < n; i++)
      f(
        t,
        at,
        () => this.chance() * 2 - 1,
        () => this.chance()
      );
  }
  done() {
    const n = this.list.length,
      g = new THREE.BufferGeometry(),
      a = ["born", "speed", "kind"].map(() => new Float32Array(n * 4));
    this.list.forEach((e, i) => a.forEach((b, k) => b.set(e.slice(k * 4, k * 4 + 4), i * 4)));
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    ["born", "speed", "kind"].forEach((k, i) => g.setAttribute(k, new THREE.BufferAttribute(a[i], 4)));
    this.u = {
      uClock: { value: 0 },
      uTall: { value: 900 },
      uLive: { value: 0 },
      uDust: { value: new THREE.Vector3(1, 1, 1) },
      uFit: this.stage.shared.uFit,
      uDay: this.stage.shared.uDay,
    };
    const m = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: GRAIN_VERT,
        fragmentShader: GRAIN_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      })
    );
    m.frustumCulled = false;
    m.renderOrder = 6;
    this.stage.group.add(m);
  }
}
