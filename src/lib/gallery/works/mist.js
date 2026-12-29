/* Fog, steam and smoke that part when the wind comes; and the wind itself. */
import { THREE, V } from "./kit";
import { FILM, LUMP } from "./soft";

/* Fog and steam. Each puff goes from one place to another and thins out; a wind can take it round and away. */
const MIST_VERT = /* glsl */ `
attribute vec4 born, way, how; /* when, from where; to where, how long; how big, chance, how thick, whose */
uniform float uClock, uTall, uDay, uDim;
uniform vec4 uFit, uBlow[3]; /* round which place, how far turned, how far flung */
uniform vec3 uFade, uGlowAt, uGlowIs, uGlowAt2, uGlowIs2, uPaneSky, uPaneSun, uPaneAt;
varying vec4 vIs;
varying vec3 vLit;
void main() {
  float t = uClock - born.x, k = t / way.w, big = 0.0, thick = 0.0;
  vec3 p = vec3(9.0);
  int who = int(how.w + 0.5);
  if (t >= 0.0 && k < 1.0) {
    p = mix(born.yzw, way.xyz, 1.0 - exp(-1.5 * t / min(1.6, way.w * 0.5)));
    p += 0.055 * vec3(sin(t * 0.55 + how.y * 40.0), 0.5 * sin(t * 0.7 + how.y * 70.0), cos(t * 0.45 + how.y * 50.0)) * min(1.0, t);
    big = how.x * (0.35 + 0.65 * smoothstep(0.0, 0.30, k)) * (1.0 + 0.5 * k);
    thick = how.z * smoothstep(0.0, 0.14, k) * smoothstep(1.0, 0.72, k);
    if (who > 0) {
      vec4 b = uBlow[who - 1];
      vec2 q = p.xz - b.xy; float r = length(q), a = b.z * (0.75 + 0.5 * how.y) / (0.35 + r), s_ = sin(a), c_ = cos(a);
      q = mat2(c_, s_, -s_, c_) * q * (1.0 + b.w * (0.9 + 0.8 * how.y));
      p.xz = b.xy + q; p.y += b.w * 0.42 * how.y;
      thick *= exp(-b.w * 2.1) * (who == 1 ? uFade.x : who == 2 ? uFade.y : uFade.z);
    }
    p.y = max(p.y, 0.64);
  }
  vec3 d1 = uGlowAt - p, d2 = uGlowAt2 - p, d3 = uPaneAt - p;
  vLit = mix(vec3(0.052, 0.066, 0.092), vec3(0.62, 0.63, 0.63), uDay) * uDim + uPaneSky * mix(0.16, 0.10, uDay) + uPaneSun * 0.06 / (0.4 + dot(d3, d3))
    + uGlowIs * vec3(1.0, 0.72, 0.5) * 0.105 / (dot(d1, d1) + 0.12) + uGlowIs2 * 0.07 / (dot(d2, d2) + 0.12);
  vIs = vec4(thick, how.y, how.y * 6.283 + 0.15 * t * (how.y - 0.5), fract(how.y * 7.7));
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p * uFit.w + uFit.xyz, 1.0);
  gl_PointSize = thick > 0.002 ? min(uTall * big * 0.834 * projectionMatrix[1][1] / gl_Position.w, 1000.0) : 0.0;
}`;
const MIST_FRAG = /* glsl */ `
precision highp float;
uniform float uRaw, uLive, uClock, uBlack;
varying vec4 vIs;
varying vec3 vLit;
${FILM}
${LUMP}
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float d = length(q) * 2.0;
  if (d > 1.0 || vIs.x <= 0.002) discard;
  float s = sin(vIs.z), o = cos(vIs.z), up_ = -q.y;
  q = mat2(o, -s, s, o) * q;
  float n = rough3(vec3(q * 3.4 + vIs.y * 40.0, uClock * 0.22 + vIs.y * 9.0)), a = smoothstep(1.0, 0.10, d + (n - 0.5) * 1.15); a *= a * smoothstep(1.0, 0.8, d) * vIs.x * uLive;
  vec3 c = vLit * (0.70 + 0.55 * n + 0.35 * up_) * (1.0 - uBlack);
  gl_FragColor = uRaw > 0.5 ? vec4(c * a, a) : vec4(clamp(film(c), 0.0, 1.0) * a, a);
}`;
export class Mist {
  constructor(stage, black = 0) {
    this.stage = stage;
    this.black = black;
    this.list = [];
    this.k = black * 1000;
  }
  chance() {
    const x = Math.sin(++this.k * 57.31 + 6.1) * 43758.5453;
    return x - Math.floor(x);
  }
  add(t, from, to, life, size, thick, who = 0) {
    this.list.push([t, ...from, ...to, life, size, this.chance(), thick, who]);
  }
  done(order) {
    const n = this.list.length,
      g = new THREE.BufferGeometry(),
      sh = this.stage.shared;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    ["born", "way", "how"].forEach((k, i) => {
      const a = new Float32Array(n * 4);
      this.list.forEach((e, j) => a.set(e.slice(i * 4, i * 4 + 4), j * 4));
      g.setAttribute(k, new THREE.BufferAttribute(a, 4));
    });
    this.u = {
      ...sh,
      uClock: { value: 0 },
      uTall: { value: 900 },
      uLive: { value: 0 },
      uBlack: { value: this.black },
      uBlow: { value: Array.from({ length: 3 }, () => new THREE.Vector4()) },
      uFade: { value: V(1, 1, 1) },
    };
    const m = (this.mesh = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: MIST_VERT,
        fragmentShader: MIST_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      })
    ));
    m.frustumCulled = false;
    m.renderOrder = order;
    this.stage.group.add(m);
  }
}

/* Wind: thin bright wisps of air going round. */
const WISP_VERT = /* glsl */ `
attribute vec2 along; attribute vec4 chance;
uniform vec3 uAround; uniform vec4 uTurn; /* how far round, how wide, how high, how strong */
uniform vec4 uFit;
varying vec4 vIs;
void main() {
  float a = uTurn.x + chance.x * 6.283 + along.x * (1.5 + 1.6 * chance.y), r = uTurn.y * (0.62 + 0.62 * chance.z) * (1.0 + 0.10 * sin(along.x * 5.0 + chance.w * 9.0));
  float h = uTurn.z * (chance.w - 0.42) + 0.10 * uTurn.z * sin(a * 1.0 + chance.y * 9.0) + 0.16 * uTurn.z * along.x;
  vec3 p = uAround + vec3(sin(a) * r, h + along.y * (0.006 + 0.016 * chance.y) * sin(3.1416 * along.x), cos(a) * r * 0.86);
  vIs = vec4(along.x, along.y, chance.x, uTurn.w);
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p * uFit.w + uFit.xyz, 1.0);
}`;
const WISP_FRAG = /* glsl */ `
precision highp float;
uniform float uDay, uLive, uDim;
varying vec4 vIs;
void main() {
  float a = pow(sin(3.1416 * clamp(vIs.x, 0.0, 1.0)), 1.6) * (1.0 - vIs.y * vIs.y) * vIs.w * uLive * (0.45 + 0.55 * sin(vIs.x * 11.0 + vIs.z * 40.0));
  a = max(a, 0.0) * mix(0.36, 0.55, uDay);
  gl_FragColor = vec4(mix(vec3(0.62, 0.76, 0.92), vec3(1.0), uDay) * a, a * mix(0.4, 0.8, uDay));
}`;
export class Wisps {
  constructor(stage, n) {
    const L = 40,
      g = new THREE.BufferGeometry(),
      al = [],
      ch = [],
      idx = [],
      c = (i, k) => {
        const x = Math.sin(i * 91.3 + k * 37.7 + 2.2) * 43758.5453;
        return x - Math.floor(x);
      };
    for (let i = 0; i < n; i++)
      for (let j = 0; j <= L; j++)
        for (const s of [-1, 1]) {
          const at = al.length / 2;
          al.push(j / L, s);
          ch.push(c(i, 1), c(i, 2), c(i, 3), c(i, 4));
          if (j < L && s < 0) idx.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
        }
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((al.length / 2) * 3), 3));
    g.setAttribute("along", new THREE.BufferAttribute(new Float32Array(al), 2));
    g.setAttribute("chance", new THREE.BufferAttribute(new Float32Array(ch), 4));
    g.setIndex(idx);
    const { uFit, uDay, uDim } = stage.shared;
    this.u = { uFit, uDay, uDim, uAround: { value: V(0, 1, 0) }, uTurn: { value: new THREE.Vector4() }, uLive: { value: 0 } };
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: WISP_VERT,
        fragmentShader: WISP_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4.5;
    stage.group.add(this.mesh);
  }
}
