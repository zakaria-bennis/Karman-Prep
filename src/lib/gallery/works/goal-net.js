/* The goals: enamel posts, and a net of cord that gives where a ball runs into it and swings back. */
import { THREE, V } from "./kit";
import { PRE } from "./paint";

/** A round bar from one place to another, closed at both ends. */
export function bar(from, to, r, sides = 14) {
  const d = to.clone().sub(from),
    g = new THREE.CapsuleGeometry(r, d.length(), 4, sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
  g.translate(...from.clone().add(to).multiplyScalar(0.5).toArray());
  g.setAttribute(
    "tone",
    new THREE.BufferAttribute(
      new Uint8Array(g.attributes.position.count * 4).map((_, i) => (i % 4 < 2 ? 235 : 0)),
      4
    )
  );
  return g;
}

const VERT = /* glsl */ `
attribute vec2 cord; /* where it is on the net, in cords */
uniform vec4 uBall, uPush; /* the ball that is in it: where, and how far it has pushed; and the swing after */
uniform vec4 uFit;
varying vec3 vAt, vRest, vN, vWorld, vBay;
varying vec4 vTone;
varying vec2 vCord;
void main() {
  vec3 p = position;
  float d = length((p.xy - uBall.xy) * vec2(1.0, 0.9)), free_ = tone4.x;
  float near_ = exp(-d * d / 0.0095) + 0.42 * exp(-d * d / 0.055);
  p.z -= free_ * (uBall.w * near_ / 1.42 + uPush.x * sin(d * 13.0 - uPush.y) * exp(-d * 2.6));
  p.y -= free_ * 0.25 * uBall.w * exp(-d * d / 0.09) * sign(p.y - uBall.y) * min(1.0, abs(p.y - uBall.y) * 14.0);
  p.z += free_ * 0.0022 * sin(p.x * 11.0 + uPush.z) * sin(p.y * 9.0 + uPush.z * 0.7);
  vCord = cord; vAt = p; vRest = p; vN = normal; vTone = tone4;
  vBay = p * uFit.w + uFit.xyz;
  vec4 world = modelMatrix * vec4(vBay, 1.0);
  vWorld = world.xyz / world.w;
  gl_Position = projectionMatrix * viewMatrix * world;
}`.replace("attribute vec2 cord;", "attribute vec2 cord;\nattribute vec4 tone4;");
const CORD = /* glsl */ `
/* how much of this dot is cord: honest at any distance */
float cords() {
  vec2 w = max(fwidth(vCord), vec2(1e-4)), o = abs(fract(vCord - 0.5) - 0.5), thick = vec2(0.052);
  vec2 on_ = clamp((thick - o) / w + 0.5, 0.0, 1.0) * min(vec2(1.0), thick * 2.0 / w + 0.25);
  float knot = smoothstep(0.13, 0.08, length(o)) * step(max(w.x, w.y), 0.2);
  return max(max(on_.x, on_.y), knot);
}`;
const FRAG_ = /* glsl */ `${PRE}
varying vec2 vCord;
${CORD}
void main() {
  float a = cords();
  if (a < 0.02) discard;
  vec3 l = uLamp - vBay, v = normalize(uEyeAt - vAt), n = normalize(vec3(0.0, 0.35, 1.0));
  float d2 = dot(l, l);
  vec3 c = vec3(0.80, 0.78, 0.72) * (mix(vec3(46.0, 34.0, 21.0), vec3(38.0, 34.0, 28.0), uDay) / d2 / 3.1416 * max(0.2, dot(n, normalize(l))) * unshaded(vBay, n) * 0.8 + see(n, 0.95) * 0.75 + uPaneSky * 0.10 + uGlowIs * 0.02);
  gl_FragColor = vec4((uRaw > 0.5 ? c : film(c)) * a * 0.92, a * 0.92);
}`;
const CAST_ = /* glsl */ `
precision highp float;
uniform vec3 uLamp;
varying vec3 vBay;
varying vec2 vCord;
void main() { vec2 o = abs(fract(vCord - 0.5) - 0.5); if (min(o.x, o.y) > 0.085) discard; gl_FragColor = vec4(length(uLamp - vBay), 0.0, 0.0, 1.0); }`;

/** One goal's net, in the hall's meters. `x`: its middle; the rest as goal.py has it. */
export function net(stage, { x, line, wide, high, low, top, floor, cell }) {
  const p = [],
    cord = [],
    tone = [],
    idx = [];
  const sheet = (at, nu, nv, lu, lv, free) => {
    const from = p.length / 3,
      cu = Math.round(lu / cell),
      cv = Math.round(lv / cell);
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j <= nv; j++) {
        const u = i / nu,
          v = j / nv;
        p.push(...at(u, v));
        cord.push(u * cu, v * cv);
        tone.push(free(u, v) * 255, 255, 0, 0);
        if (i < nu && j < nv) {
          const a = from + i * (nv + 1) + j,
            b = a + nv + 1;
          idx.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
  };
  const bell = (u) => Math.min(1, 5 * u, 5 * (1 - u));
  /* it hangs in from its frame a little, as cord does */
  const sag = (u, v) => 0.012 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
  const back = (v) => line - (low + (top - low) * v);
  sheet(
    (u, v) => [x + wide * (2 * u - 1), floor + high * v, back(v) + sag(u, v)],
    44,
    32,
    2 * wide,
    high,
    (u, v) => bell(u) * Math.min(1, 6 * (1 - v), 0.25 + 5 * v)
  );
  sheet(
    (u, v) => [x + wide * (2 * u - 1), floor + high - 1.2 * sag(u, v), line - top * v],
    24,
    6,
    2 * wide,
    top,
    (u, v) => 0.3 * bell(u) * v
  );
  for (const s of [-1, 1])
    sheet(
      (u, v) => [x + s * wide, floor + high * v, line + (back(v) - line) * u],
      8,
      20,
      low,
      high,
      (u, v) => 0.4 * u * Math.min(1, 4 * (1 - v))
    );
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3));
  g.setAttribute("cord", new THREE.BufferAttribute(new Float32Array(cord), 2));
  g.setAttribute("tone4", new THREE.BufferAttribute(new Uint8Array(tone), 4, true));
  g.setIndex(idx);
  g.computeVertexNormals();
  const uniforms = {
    ...stage.shared,
    uBall: { value: new THREE.Vector4(0, 0, 0, 0) },
    uPush: { value: new THREE.Vector4(0, 0, 0, 0) },
    uSkin: { value: null },
  };
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG_,
      uniforms,
      side: THREE.DoubleSide,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    })
  );
  const c = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: CAST_, uniforms, side: THREE.DoubleSide }));
  m.frustumCulled = c.frustumCulled = false;
  m.renderOrder = 1;
  stage.group.add(m);
  stage.casters.add(c);
  return uniforms;
}
