// Shared by the three offline-game sketches: the dusk sky, soft lights, the frame loop.
import * as THREE from "/node_modules/three/build/three.module.js";
export { THREE };

// colors are written as they should look on screen
THREE.ColorManagement.enabled = false;

// The two skies, in the portal's own colors: its indigo night (the default) and its day.
const PALETTES = {
  dark: { top: [0.024, 0.035, 0.11], mid: [0.07, 0.075, 0.26], low: [0.27, 0.19, 0.45], glow: [0.56, 0.34, 0.6], far: [0.1, 0.1, 0.27], near: [0.04, 0.05, 0.15], deep: [0.016, 0.024, 0.08], stars: 1 },
  light: { top: [0.33, 0.57, 0.85], mid: [0.6, 0.78, 0.94], low: [0.98, 0.93, 0.85], glow: [1.0, 0.88, 0.7], far: [0.52, 0.68, 0.8], near: [0.42, 0.6, 0.7], deep: [0.14, 0.34, 0.5], stars: 0 },
};
export const MODE = new URLSearchParams(location.search).get("mode") === "light" ? "light" : "dark";
document.documentElement.dataset.mode = MODE;
export const PAL = PALETTES[MODE];
const v3 = (a) => `vec3(${a.map((n) => n.toFixed(3)).join(", ")})`;

export const GLSL = /* glsl */ `
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a*noise(p); p = p*2.03 + 17.0; a *= 0.5; } return s; }
const vec3 GLOW = ${v3(PAL.glow)}; const vec3 FAR_RIDGE = ${v3(PAL.far)}; const vec3 NEAR_RIDGE = ${v3(PAL.near)}; const vec3 DEEP = ${v3(PAL.deep)};
// the sky by how high you look
vec3 dusk(float h){
  vec3 c = mix(${v3(PAL.low)}, ${v3(PAL.mid)}, smoothstep(0.0, 0.24, h));
  return mix(c, ${v3(PAL.top)}, smoothstep(0.16, 0.74, h));
}`;

export function stage(canvas, fov = 56) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 900);
  const fit = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    dispatchEvent(new Event("stage:fit"));
  };
  addEventListener("resize", fit);
  fit();
  return { renderer, scene, camera };
}

export function makeSky(scene, { stars = PAL.stars, ridge = 0, moon = null } = {}) {
  const uniforms = {
    uTime: { value: 0 },
    uStars: { value: stars },
    uRidge: { value: ridge },
    uMoon: { value: moon ? moon.clone().normalize() : new THREE.Vector3() },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(400, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec3 vDir; uniform float uTime, uStars, uRidge; uniform vec3 uMoon;
        ${GLSL}
        void main(){
          vec3 d = normalize(vDir);
          float up = max(d.y, 0.0);
          float az = atan(d.x, -d.z);
          vec3 col = dusk(up);
          col += GLOW * 0.22 * exp(-abs(az)*1.3) * exp(-up*9.0);
          float band = fbm(vec2(az*2.2 + uTime*0.004, d.y*15.0));
          col += GLOW * 0.14 * smoothstep(0.52, 0.8, band) * smoothstep(0.02, 0.1, d.y) * smoothstep(0.5, 0.16, d.y);
          if (uStars > 0.5) {
            vec2 uv = vec2(az, asin(clamp(d.y, -1.0, 1.0))) * 38.0;
            vec2 id = floor(uv), f = fract(uv) - 0.5;
            float r = hash(id);
            vec2 off = (vec2(hash(id + 1.7), hash(id + 9.2)) - 0.5) * 0.6;
            float s = step(0.9, r) * smoothstep(0.11 * (0.5 + r), 0.0, length(f + off));
            s *= 0.65 + 0.35 * sin(uTime * (0.8 + r*2.5) + r*40.0);
            col += vec3(1.0, 0.93, 0.78) * s * smoothstep(0.08, 0.45, d.y);
          }
          if (dot(uMoon, uMoon) > 0.5) {
            float m = dot(d, uMoon);
            col += vec3(1.0, 0.93, 0.80) * 0.16 * pow(max(m, 0.0), 80.0);
            col = mix(col, vec3(1.0, 0.96, 0.87), smoothstep(0.9990, 0.9993, m));
          }
          if (uRidge > 0.01) {
            float r1 = (0.04 + 0.085 * fbm(vec2(az*2.6 + 3.0, 0.5))) * uRidge;
            float r2 = (0.012 + 0.06 * fbm(vec2(az*4.3 + 11.0, 2.5))) * uRidge;
            col = mix(col, mix(dusk(0.0), FAR_RIDGE, 0.78), smoothstep(0.003, -0.003, d.y - r1));
            col = mix(col, mix(dusk(0.0), NEAR_RIDGE, 0.92), smoothstep(0.003, -0.003, d.y - r2));
          }
          col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.016;
          gl_FragColor = vec4(col, 1.0);
        }`,
    })
  );
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  scene.add(sky);
  return sky;
}

const GLOW_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** A soft round light: a bright core and a halo. */
export function glow(color = 0xffe9b0) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(color) }, uA: { value: 1 } },
    vertexShader: GLOW_V,
    fragmentShader: `varying vec2 vUv; uniform vec3 uColor; uniform float uA;
      void main(){ float d = length(vUv - 0.5) * 2.0; float core = smoothstep(0.2, 0.0, d);
        float halo = pow(max(1.0 - d, 0.0), 2.6) * 0.5; gl_FragColor = vec4(uColor * (core + halo) * uA, 1.0); }`,
  });
}

/** A soft line of light, drawn from its start to uGrow of its length. */
export function beamMaterial(color = 0xffe9b0) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(color) }, uA: { value: 1 }, uGrow: { value: 1 } },
    vertexShader: GLOW_V,
    fragmentShader: `varying vec2 vUv; uniform vec3 uColor; uniform float uA, uGrow;
      void main(){ float a = pow(1.0 - abs(vUv.y - 0.5) * 2.0, 3.0) * step(vUv.x, uGrow);
        gl_FragColor = vec4(uColor * a * uA, 1.0); }`,
  });
}

export function loop(fn) {
  let last = performance.now();
  let t = 0;
  const frame = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;
    fn(dt, t);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** One input for every device: a finger, a mouse button or the space bar. */
export function press(target, down, up = () => {}) {
  target.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    down(e);
  });
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);
  addEventListener("keydown", (e) => {
    if (e.code === "Space" && !e.repeat) down(e);
  });
  addEventListener("keyup", (e) => {
    if (e.code === "Space") up(e);
  });
}
