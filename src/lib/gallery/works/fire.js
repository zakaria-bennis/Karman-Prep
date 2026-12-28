/* Real fire, puff by puff: it leaves a mouth or a hand, or stands on the ground, and goes out as smoke. */
import { THREE } from "./kit";
import { FILM, LUMP } from "./soft";

/* Fire: every tongue of it known from the mouth to the last of its smoke. It runs straight until the shield, and there it parts. */
const FIRE_VERT = /* glsl */ `
attribute vec4 born, speed, after, how; /* when, where; which way, until when; which way then, how long in all; how big, chance, how hot, turn */
uniform float uClock, uTall, uRise;
uniform vec4 uFit;
varying vec4 vIs;
void main() {
  float t = uClock - born.x, k = t / after.w;
  vec3 p = vec3(9.0);
  float big = 0.0;
  if (t >= 0.0 && k < 1.0) {
    float a = min(t, speed.w), b = max(0.0, t - speed.w);
    p = born.yzw + speed.xyz * a + after.xyz * (1.0 - exp(-2.6 * b)) / 2.6;
    p.y += uRise * b * b;
    p += 0.035 * k * vec3(sin(t * 11.0 + how.y * 40.0), sin(t * 9.0 + how.y * 70.0), cos(t * 10.0 + how.y * 50.0));
    p.y = max(p.y, 0.635);
    big = how.x * (0.22 + 1.9 * pow(k, 0.7));
  }
  vIs = vec4(k, how.yzw);
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p * uFit.w + uFit.xyz, 1.0);
  gl_PointSize = uTall * big * 0.834 * projectionMatrix[1][1] / gl_Position.w;
}`;
const FIRE_FRAG = /* glsl */ `
precision highp float;
uniform float uDay, uRaw, uLive, uClock;
varying vec4 vIs;
${FILM}
${LUMP}
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float s = sin(vIs.w), o = cos(vIs.w), d = length(q) * 2.0, k = vIs.x;
  if (d > 1.0 || k <= 0.0) discard;
  q = mat2(o, -s, s, o) * q;
  float n = rough3(vec3(q * vec2(5.5, 3.0) + vIs.y * 40.0, uClock * 2.2 + vIs.y * 9.0)), body_ = smoothstep(1.0, 0.0, d + (n - 0.5) * 1.3 + k * 0.30); body_ *= body_ * (3.0 - 2.0 * body_) * smoothstep(1.0, 0.75, d);
  float heat = body_ * (1.0 - smoothstep(0.10, 0.85, k)) * vIs.z;
  vec3 c = mix(mix(vec3(0.55, 0.045, 0.004), vec3(1.0, 0.20, 0.02), uDay), vec3(1.0, 0.27, 0.025), smoothstep(0.10, 0.42, heat));
  c = mix(c, vec3(1.0, 0.72, 0.22), smoothstep(0.40, 0.88, heat)) * (0.45 + 2.3 * heat * heat + 0.7 * heat);
  float flame = smoothstep(0.04, 0.30, heat), smoke = body_ * smoothstep(0.35, 0.75, k) * (1.0 - k) * 0.34;
  c = c * flame * mix(0.36, 0.42, uDay) + mix(vec3(0.020, 0.017, 0.016), vec3(0.16, 0.14, 0.13), uDay) * smoke;
  float a = clamp(flame * mix(0.16, 0.10 + 0.20 * heat, uDay) + smoke, 0.0, 1.0);
  c *= uLive; a *= uLive;
  gl_FragColor = uRaw > 0.5 ? vec4(c, a) : vec4(clamp(film(c), 0.0, 1.0), a);
}`;
export class Fire {
  constructor(stage) {
    this.stage = stage;
    this.list = [];
    this.k = 0;
  }
  chance() {
    const x = Math.sin(++this.k * 93.7 + 2.3) * 43758.5453;
    return x - Math.floor(x);
  }
  done() {
    const n = this.list.length,
      g = new THREE.BufferGeometry(),
      { uDay, uRaw, uFit } = this.stage.shared;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    ["born", "speed", "after", "how"].forEach((k, i) => {
      const a = new Float32Array(n * 4);
      this.list.forEach((e, j) => a.set(e.slice(i * 4, i * 4 + 4), j * 4));
      g.setAttribute(k, new THREE.BufferAttribute(a, 4));
    });
    this.u = { uClock: { value: 0 }, uTall: { value: 900 }, uLive: { value: 0 }, uRise: { value: 0.55 }, uDay, uRaw, uFit };
    const m = (this.mesh = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: FIRE_VERT,
        fragmentShader: FIRE_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      })
    ));
    m.frustumCulled = false;
    m.renderOrder = 5;
    this.stage.group.add(m);
  }
}
