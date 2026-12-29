/* White water, and the gulls above it. */
import { THREE } from "./kit";
import { PRE } from "./paint";
import { AIR, SEA, clear } from "./ship-sea";
import { STRIKE } from "./ship-voyage";

/* white water: thrown up, torn into drops and mist, falling back. Some of it comes again and again, where the sea breaks on the last rock */
const G = 2.5;
const SPRAY_VERT = /* glsl */ `
attribute vec4 born, speed, more; /* when and where; how fast and how long; how large, how often again, how much of it is mist */
uniform float uTall, uClock, uNow, uDay, uStorm; uniform vec3 uSunIs, uBeamAt, uBeamTo, uBeamIs;
varying vec4 vIs; varying vec3 vLit, vWay;
void main() {
  float t = more.y > 0.0 ? mod(uClock - born.x, more.y) : uNow - born.x, k = t / speed.w, big = 0.0; vec3 p = vec3(9.0);
  if (t >= 0.0 && k < 1.0) {
    float slow = mix(1.0, 0.55, more.z); p = born.yzw + speed.xyz * (more.z > 0.5 ? (1.0 - exp(-t * 2.6)) / 2.6 : t); p.y -= ${(G / 2).toFixed(2)} * t * t * slow;
    big = more.x * (more.z > 0.5 ? 0.45 + 1.1 * sqrt(k) : 1.0 - 0.4 * k);
  }
  vec3 d = p - uBeamAt; float l = length(d.xz), off = 1.0 - dot(d.xz, uBeamTo.xz) / max(l, 1e-3);
  vLit = mix(vec3(0.36, 0.43, 0.52), mix(vec3(0.92, 0.86, 0.76), vec3(0.62, 0.69, 0.74), uStorm), uDay) + uSunIs * 0.12 + uBeamIs * exp(-off * 95.0) / (0.55 + 0.16 * l * l) * 0.30;
  vIs = vec4(smoothstep(0.0, 0.06, k) * (more.z > 0.5 ? pow(1.0 - k, 1.5) * 0.36 : smoothstep(1.0, 0.7, k)), more.z, born.x * 13.7 + born.y * 91.0, k);
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
  vec3 w_ = speed.xyz - vec3(0.0, ${G.toFixed(2)} * t, 0.0); vec4 b_ = projectionMatrix * viewMatrix * modelMatrix * vec4(p + w_ * 0.01, 1.0); vec2 e = (b_.xy / b_.w - gl_Position.xy / gl_Position.w) * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0);
  float long_ = more.z > 0.5 ? 1.0 : clamp(1.0 + length(w_) * 1.5, 1.0, 4.0); vWay = vec3(length(e) > 1e-6 ? normalize(e) : vec2(0.0, 1.0), long_); big *= long_;
  gl_PointSize = big > 0.0 && p.y > ${(SEA - 0.03).toFixed(3)} ? min(uTall * big * projectionMatrix[1][1] / gl_Position.w, 600.0) : 0.0;
}`;
const SPRAY_FRAG = /* glsl */ `${PRE.replace("varying vec3 vAt, vRest, vN, vWorld, vBay;", "const vec3 vAt = vec3(0.0), vRest = vec3(0.0), vN = vec3(0.0), vWorld = vec3(0.0), vBay = vec3(0.0);").replace("varying vec4 vTone;", "varying vec4 vIs; varying vec3 vLit, vWay; const vec4 vTone = vec4(1.0);")}
void main() {
  vec2 q = (gl_PointCoord - 0.5) * vec2(1.0, -1.0); q = vec2(dot(q, vec2(vWay.y, -vWay.x)) * vWay.z, dot(q, vWay.xy)); float d = length(q) * 2.0; if (d > 1.0 || vIs.x < 0.003) discard;
  float n = rough3(vec3(q * (vIs.y > 0.5 ? 5.0 : 2.4) + vIs.z, vIs.z + vIs.w)), m = rough3(vec3(q * 15.0 - vIs.z, vIs.w * 2.0));
  float a = vIs.y > 0.5 ? smoothstep(1.0, 0.15, d + (n - 0.5) * 1.1) * (0.35 + 0.65 * smoothstep(0.38, 0.66, m)) : smoothstep(1.0, 0.45, d + (n - 0.5) * 0.7);
  a *= vIs.x * smoothstep(1.0, 0.85, d); vec3 c = vLit * (0.62 + 0.55 * mix(n, m, 0.5) + 0.35 * q.y);
  gl_FragColor = uRaw > 0.5 ? vec4(c * a, a) : vec4(clamp(film(c), 0.0, 1.0) * a, a);
}`;
export class Spray {
  constructor(stage, sky) {
    this.stage = stage;
    this.sky = sky;
    this.list = [];
    this.k = 0;
  }
  chance() {
    const x = Math.sin(++this.k * 78.233 + 1.7) * 43758.5453;
    return x - Math.floor(x);
  }
  /** `n` pieces from about x, z at `t`, thrown `up` and `out`, leaning by `lean`; `again`: every so many seconds. */
  burst(t, n, x, z, wide, out, up, lean = [0, 0], again = 0) {
    const u = () => this.chance(),
      s = () => u() * 2 - 1;
    for (let i = 0; i < n; i++) {
      const soft = i % 4 === 0 ? 1 : 0,
        a = u() * 6.283,
        v = out * (0.2 + 0.8 * u()),
        h = up * (0.3 + 0.7 * Math.sqrt(u())) * (1 - 0.35 * soft),
        life = (2 * h) / (G * (soft ? 0.55 : 1)) + (soft ? 0.45 : 0.02);
      this.list.push([
        t + 0.16 * u() * u(),
        x + s() * wide,
        SEA + 0.005,
        z + s() * wide,
        Math.cos(a) * v + lean[0],
        h,
        Math.sin(a) * v * 0.6 + lean[1],
        life,
        soft ? 0.06 + 0.1 * u() * Math.min(1, up) : 0.004 + 0.011 * u() ** 3,
        again,
        soft,
        0,
      ]);
    }
  }
  /** one drop that lets go of her side */
  drip(t, q) {
    const h = q.y - SEA;
    if (h > 0.03)
      this.list.push([
        t,
        q.x,
        q.y,
        q.z,
        0.02 * (this.chance() - 0.5),
        0,
        0.02 * (this.chance() - 0.5),
        Math.sqrt((2 * h) / G),
        0.005 + 0.007 * this.chance(),
        0,
        0,
        0,
      ]);
  }
  done() {
    const n = this.list.length,
      g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    ["born", "speed", "more"].forEach((k, j) =>
      g.setAttribute(
        k,
        new THREE.BufferAttribute(
          Float32Array.from({ length: n * 4 }, (_, i) => this.list[i >> 2][j * 4 + (i & 3)]),
          4
        )
      )
    );
    this.u = { ...this.sky, uTall: { value: 900 }, uNow: { value: 0 } };
    const m = new THREE.Points(g, clear(this.u, SPRAY_VERT, SPRAY_FRAG));
    m.frustumCulled = false;
    m.renderOrder = 4;
    this.stage.group.add(m);
    return this;
  }
}

/* the sheet that stands up on both sides of the bow in the instant of the blow: whole at first, then torn */
const CROWN_VERT = /* glsl */ `
attribute vec3 round_; uniform float uNow; uniform vec3 uFrom;
varying vec3 vAt, vRest, vN, vWorld, vBay; varying vec4 vTone;
void main() {
  float u = round_.x, v = round_.y, s = round_.z, t = max(0.0, uNow - v * 0.34), arch = sin(3.1416 * clamp(u * 0.92 + 0.06, 0.0, 1.0));
  vec3 o = uFrom + vec3(-0.30 * u, 0.0, 0.03 + s * (0.03 + 0.13 * u)), w = vec3(0.16 - 0.62 * u, (0.55 + 1.75 * pow(arch, 0.8)) * (1.0 - 0.10 * sin(u * 31.0)), s * (0.16 + 0.34 * u) + 0.10);
  vec3 p = o + w * t; p.y -= ${(G / 2).toFixed(2)} * t * t; p.x += 0.02 * sin(u * 23.0 + t * 6.0);
  vAt = vRest = vBay = p; vN = normalize(vec3(-0.2, 0.3, s)); vTone = vec4(u, v, t, step(v * 0.34, uNow));
  vec4 a = modelMatrix * vec4(p, 1.0); vWorld = a.xyz / a.w; gl_Position = projectionMatrix * viewMatrix * a;
}`;
const CROWN_FRAG = /* glsl */ `${PRE}
${AIR}
uniform float uNow;
void main() {
  if (vTone.w < 0.99 || vAt.y < ${(SEA - 0.005).toFixed(3)}) discard;
  float u = vTone.x, v = vTone.y, t = vTone.z, a = rough3(vec3(u * 9.0, v * 5.0, 1.0)), b = rough3(vec3(u * 34.0, v * 7.0 - uNow * 0.6, 4.0)), c = rough3(vec3(u * 90.0, v * 26.0, 7.0)), n = a * 0.42 + b * 0.36 + c * 0.22;
  float torn = mix(0.20, 0.78, smoothstep(0.05, 0.95, t)) + 0.16 * smoothstep(0.25, 0.0, min(u, 1.0 - u)), hold = smoothstep(torn - 0.03, torn + 0.09, n) * smoothstep(1.5, 0.9, uNow);
  vec3 l = mix(vec3(0.36, 0.43, 0.52), mix(vec3(0.92, 0.86, 0.76), vec3(0.62, 0.69, 0.74), uStorm), uDay) + uSunIs * 0.10;
  vec3 e = l * (0.38 + 0.95 * smoothstep(0.30, 0.72, b * 0.6 + c * 0.4)); float k = hold * mix(0.55, 0.96, smoothstep(0.35, 0.65, b));
  gl_FragColor = uRaw > 0.5 ? vec4(e * k, k) : vec4(clamp(film(e), 0.0, 1.0) * k, k);
}`;
export class Crown {
  constructor(stage, sky, from) {
    const g = new THREE.BufferGeometry(),
      r = [],
      idx = [],
      U = 60,
      V = 26;
    for (const s of [-1, 1]) {
      const o = r.length / 3;
      for (let j = 0; j <= V; j++)
        for (let i = 0; i <= U; i++) {
          r.push(i / U, j / V, s);
          if (i < U && j < V) {
            const a = o + j * (U + 1) + i;
            idx.push(a, a + 1, a + U + 1, a + 1, a + U + 2, a + U + 1);
          }
        }
    }
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(r.length), 3));
    g.setAttribute("round_", new THREE.BufferAttribute(new Float32Array(r), 3));
    g.setIndex(idx);
    this.u = { ...sky, uNow: { value: 0 }, uFrom: { value: new THREE.Vector3(...from) } };
    const m = (this.mesh = new THREE.Mesh(g, clear(this.u, CROWN_VERT, CROWN_FRAG)));
    m.frustumCulled = false;
    m.renderOrder = 3.5;
    stage.group.add(m);
  }
}

/* gulls: they sit on the rock until the ship strikes it, then they are in the air. They come down the wind with the second ship */
const SEATS = [
  [0.0, 0.262, 0.0],
  [0.075, 0.118, 0.045],
  [0.265, 0.152, -0.48],
  [0.33, 0.15, -0.43],
  [-0.075, 0.105, 0.03],
];
export class Gulls {
  constructor(make, g, rock) {
    this.rock = rock;
    this.list = SEATS.map(() => make(g, { uTint: { value: new THREE.Vector3(0.36, 0.39, 0.42) } }, { WINGS: "", DRY: "" }));
    this.a = new THREE.Vector3();
    this.b = new THREE.Vector3();
    this.x = new THREE.Vector3();
    this.y = new THREE.Vector3();
    this.z = new THREE.Vector3();
  }
  /** a wide ring of their own, that moves over to the second ship as she comes in */
  ring(i, t, over, out) {
    const w = 0.62 + 0.09 * ((i * 0.61) % 1),
      a = t * w + i * 1.37,
      r = 0.4 + 0.16 * ((i * 0.37) % 1);
    return out.set(
      0.18 - 0.36 * over + r * 1.25 * Math.cos(a),
      SEA + 0.66 + 0.1 * i + 0.1 * Math.sin(t * 0.7 + i * 2) + 0.05 * over,
      0.52 + r * 0.78 * Math.sin(a)
    );
  }
  play(t, all) {
    this.list.forEach((m, i) => {
      const seat = [this.rock[0] + SEATS[i][0], SEA + SEATS[i][1], this.rock[1] + SEATS[i][2]],
        up = Math.min(1, Math.max(0, (t - STRIKE + 0.06 - 0.07 * i) / 2.4)),
        u = up * up * (3 - 2 * up),
        over = Math.min(1, Math.max(0, (all - 25) / 5)),
        at = (s, o) => {
          this.ring(i, s, over, o);
        };
      at(all, this.a);
      at(all + 0.05, this.b);
      this.z.subVectors(this.b, this.a).normalize();
      const p = this.a.set(
        seat[0] + (this.a.x - seat[0]) * u,
        seat[1] + (this.a.y - seat[1]) * Math.sin((u * Math.PI) / 2),
        seat[2] + (this.a.z - seat[2]) * u
      );
      if (up < 1) {
        this.b.set(-0.5 + 0.35 * i, 0.55 * Math.sin(up * Math.PI), -0.3 + 0.2 * i).normalize();
        this.z.lerp(this.b, 1 - u).normalize();
        if (up <= 0) this.z.set(-0.75, 0, 0.6 - 0.4 * i).normalize();
      }
      const bank = up <= 0 ? 0 : 0.42 * u;
      this.x.set(this.z.z, 0, -this.z.x).normalize();
      this.y.crossVectors(this.z, this.x).addScaledVector(this.x, bank).normalize();
      this.x.crossVectors(this.y, this.z);
      const S = 0.135;
      m.userData.u.uMove.value
        .makeBasis(this.x, this.y, this.z)
        .setPosition(p.x, p.y + (up <= 0 ? 0.006 : 0), p.z)
        .scale(this.b.set(S, S, S));
      const beat = up <= 0 ? 0 : Math.max(1 - u, 0.5 + 0.5 * Math.sin(all * 0.8 + i * 1.9)),
        f = all * (up < 1 ? 17 : 13) + i;
      m.userData.u.uFlap.value.set(
        up <= 0 ? 0.1 : 0.1 + 0.62 * Math.sin(f) * beat,
        up <= 0 ? 0 : -0.16 + 0.42 * Math.sin(f - 1.1) * beat,
        up <= 0 ? 1 : Math.max(0, 1 - up * 9)
      );
    });
  }
}
