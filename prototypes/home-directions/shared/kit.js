// Shared by the five motion sketches. Karman's own live landscape (src/lib/flight/shader.ts, bundled
// unchanged into landscape-shader.js) drawn inside three.js, so every sketch shows its motion on the real
// world instead of stand-in art. One small patch: uSunP lets a sketch move the sun without moving the
// camera (the "One day" direction). Nothing here ships; it is for choosing a direction.
import * as THREE from "three";
import { FRAG } from "./landscape-shader.js";
export { THREE };

const swap = (s, a, b) => {
  if (!s.includes(a)) throw new Error("landscape patch failed: " + a.slice(0, 40));
  return s.replace(a, b);
};
let F = FRAG;
F = swap(F, "uniform float uTime, uP, uNight, uIntro;", "uniform float uTime, uP, uNight, uIntro, uSunP, uElev, uAz;");
F = swap(F, "float elev = mix(eL, eD, uNight);", "float elev = uElev > -90. ? uElev : mix(eL, eD, uNight);");
F = swap(F, "float eL = mix(mix(8., 44., smoothstep(0., .45, P))", "float PS = uSunP < 0. ? P : uSunP;\n  float eL = mix(mix(8., 44., smoothstep(0., .45, PS))");
F = swap(F, "-8., smoothstep(.5, .96, P));", "-8., smoothstep(.5, .96, PS));");
F = swap(F, "float eD = mix(mix(-4.5, -30., smoothstep(0., .22, P)), 1.4, smoothstep(.76, 1., P));", "float eD = mix(mix(-4.5, -30., smoothstep(0., .22, PS)), 1.4, smoothstep(.76, 1., PS));");
F = swap(F, "float az = mix(-26., 8., P);", "float az = mix(-26., 8., PS);");
F = swap(F, "float az = mix(-26., 8., PS);", "float az = uElev > -90. ? uAz : mix(-26., 8., PS);");

export const isPhone = () => matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 700;
export const reduced = () => params.has("still") || matchMedia("(prefers-reduced-motion: reduce)").matches; // ?still forces calm mode for checking
export const params = new URLSearchParams(location.search);

/** The landscape, rendered into a texture at a pixel budget (like the site's engine), for the sketch to use. */
export class Landscape {
  constructor(renderer, { budget } = {}) {
    this.renderer = renderer;
    this.budget = budget ?? (isPhone() ? 300_000 : 620_000);
    const data = new Uint8Array(256 * 256);
    let seed = 20261111;
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = seed >>> 24;
    }
    const noise = new THREE.DataTexture(data, 256, 256, THREE.RedFormat, THREE.UnsignedByteType);
    noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
    noise.magFilter = noise.minFilter = THREE.LinearFilter;
    noise.needsUpdate = true;
    this.u = {
      uRes: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uP: { value: 0 },
      uNight: { value: 0 },
      uIntro: { value: 1 },
      uSunP: { value: -1 },
      uElev: { value: -99 },
      uAz: { value: 0 },
      uNoise: { value: noise },
      uWx: { value: new THREE.Vector4(0, 0, 0, 0) } /* cloud, rain, mist, snow: a plain Vector4 starts with w = 1, which is full snow */,
      uWorld: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: F,
      uniforms: this.u,
      depthTest: false,
      depthWrite: false,
    });
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    this.cam = new THREE.Camera();
    this.rt = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false });
    this.rt.texture.colorSpace = THREE.NoColorSpace;
    this.texture = this.rt.texture;
  }
  resize(w, h) {
    const s = Math.min(Math.sqrt(this.budget / (w * h)), Math.min(devicePixelRatio || 1, 2));
    const cw = Math.max(2, Math.round(w * s)), ch = Math.max(2, Math.round(h * s));
    this.rt.setSize(cw, ch);
    this.u.uRes.value.set(cw, ch);
  }
  render() {
    const r = this.renderer;
    r.setRenderTarget(this.rt);
    r.render(this.scene, this.cam);
    r.setRenderTarget(null);
  }
}

/** A renderer that passes colours through untouched (the landscape already writes display colours). */
export function makeRenderer(canvas, { maxDpr = 2 } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: params.has("rec") });
  r.outputColorSpace = THREE.LinearSRGBColorSpace;
  r.setPixelRatio(Math.min(devicePixelRatio || 1, isPhone() ? 1.5 : maxDpr));
  return r;
}

/** A full-screen pass with its own fragment shader. */
export function pass(fragmentShader, uniforms) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    transparent: true,
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  return { scene, cam: new THREE.Camera(), mat };
}

/** Waits for the two site faces. */
export async function fonts() {
  const faces = [
    new FontFace("Young Serif", "url(../shared/fonts/young-serif-latin-400-normal.woff2)"),
    new FontFace("Hanken Grotesk", "url(../shared/fonts/hanken-grotesk-latin-wght-normal.woff2)", { weight: "100 900" }),
  ];
  await Promise.all(faces.map((f) => f.load().then((x) => document.fonts.add(x)).catch(() => {})));
}

/**
 * Recording: with ?rec, the sketch runs on a clock the recorder sets (window.__frame(t)), so a clip is
 * exactly what the sketch draws, with no stutter from the capture itself. Live, it runs on real time.
 */
export function clock(step) {
  if (params.has("rec")) {
    window.__frame = (t) => step(t, 1 / 30);
    window.__ready = true;
    return;
  }
  let last = performance.now(), t0 = last;
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step((now - t0) / 1000, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;

/**
 * Draws lines of type into a 2D canvas, each line rising out of its own mask (the split-lines reveal most
 * award sites use: lines in overflow-hidden boxes, translated up). `show` is 0 to 1 per line; past 1 the
 * line leaves upward.
 */
export function drawLines(g, lines, { x, y, size, lh = 1.08, color, font = "Young Serif", weight = "400", show = [], align = "left" }) {
  g.save();
  g.font = `${weight} ${size}px "${font}"`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = "alphabetic";
  lines.forEach((l, i) => {
    const v = show[i] ?? 1;
    if (v <= 0 || v >= 2) return;
    const top = y + i * size * lh;
    g.save();
    g.beginPath();
    g.rect(0, top - size * 0.05, g.canvas.width, size * lh + size * 0.12);
    g.clip();
    const off = v < 1 ? (1 - v) * size * lh * 1.05 : -(v - 1) * size * lh * 1.05;
    g.fillText(l, x, top + size * 0.9 + off);
    g.restore();
  });
  g.restore();
}

/** Wraps words to a width, for a given font. */
export function wrap(g, text, width, font) {
  g.font = font;
  const out = [];
  let line = "";
  for (const w of text.split(" ")) {
    const t = line ? line + " " + w : w;
    if (g.measureText(t).width > width && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
