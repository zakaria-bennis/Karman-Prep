// The Window opening, shared by the three first-screen options (window-open-1, -2, -3).
// Paper with words printed on it and part of them cut out; the live landscape shows through the cut.
// Scroll dives through the zero of 280. Each option only supplies its own layout.
//
// layout({ g, k, pc, W, H, dpr, phone }) draws in device pixels:
//   g  = the cut (what is drawn here becomes a window onto the world)
//   k  = ink printed on the paper
//   pc = an ink "piece" that still fills the cut until it drops away (option 3 only)
// and returns { zero: {x, y, stroke} (device px, from the top), acts: {x, y} (CSS px), trace: fn | null }.
import { THREE, Landscape, makeRenderer, pass, clock, fonts, params, reduced, smooth, mix, clamp01, wrap } from "./kit.js";

export const INK = "#1d1a22";
export const SOFT = "#5b5560";
export const COPY = {
  // all from src/lib/marketing/site-copy.ts and offer.ts (TRACK_RECORD, FREE)
  head1: "Our average student gains",
  claim: "280 points.",
  head2: "Yours doesn't have to be average.",
  stat: "+280",
  statLabel: "points, on average, for our 1:1 students.",
  source: "Karman 1:1 tutoring, median 16 weeks",
  note: "100 practice questions and a full-length practice test. No card. No catch.",
  next: "We're twelve for twelve.",
};

/* where the zero's left stroke is: walk along its middle until the ink starts and stops */
export function findZero(g, text, index, x, base, size) {
  const before = g.measureText(text.slice(0, index)).width, upto = g.measureText(text.slice(0, index + 1)).width;
  const y = Math.round(base - size * 0.36);
  const row = g.getImageData(0, y, g.canvas.width, 1).data;
  let a = -1, b = -1;
  for (let px = Math.round(x + before); px < x + upto; px++) {
    const on = row[px * 4 + 3] > 200;
    if (on && a < 0) a = px;
    if (!on && a >= 0) { b = px; break; }
  }
  return { x: (a + b) / 2, y, stroke: Math.max(2, b - a) };
}

/* the two actions are real HTML, riding on the paper so they zoom with it */
function actions() {
  const paper = document.createElement("div");
  paper.className = "paper";
  paper.innerHTML = `<div class="acts"><a class="start" href="#">Start free</a><a class="gu" href="#">The guarantee &rarr;</a><p class="note">${COPY.note}</p></div>`;
  document.body.appendChild(paper);
  const css = document.createElement("style");
  css.textContent = `.paper{position:fixed;inset:0;z-index:3;pointer-events:none}
.acts{position:absolute;display:flex;flex-wrap:wrap;align-items:center;gap:12px 24px;pointer-events:auto}
.acts a{font:600 16px/1 "Hanken Grotesk",sans-serif;color:${INK}}
.acts .start{background:${INK};color:#f6efe2;border-radius:999px;padding:16px 26px;text-decoration:none;min-height:48px;box-sizing:border-box}
.acts .gu{text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:1px;padding:12px 0}
.acts .note{flex-basis:100%;margin:0;font:500 13px/1.4 "Hanken Grotesk",sans-serif;color:${SOFT}}
@media (max-width:420px){.acts{gap:8px 18px}.acts .start{padding:15px 22px}}`;
  document.head.appendChild(css);
  return { paper, acts: paper.firstChild };
}

export async function run(layout, { recStart = 2.0 } = {}) {
  await fonts();
  const r = makeRenderer(document.getElementById("c"));
  const L = new Landscape(r);
  const cut = document.createElement("canvas"), ink = document.createElement("canvas"), piece = document.createElement("canvas");
  const trace = document.createElement("canvas"), after = document.createElement("canvas");
  const mk = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };
  const tCut = mk(cut), tInk = mk(ink), tPiece = mk(piece), tTrace = mk(trace), tAfter = mk(after);
  const comp = pass(`
uniform sampler2D tL, tCut, tInk, tPiece, tTrace, tAfter; uniform vec2 uC, uPC;
uniform float uZ, uAfter, uRes, uPiece, uPieceS, uFade, uShift;
varying vec2 vUv;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec3 inkC = vec3(.114, .102, .133);
  /* the paper and everything printed on it scale about one point inside the zero's stroke */
  vec2 p = uC + (vUv - uC) / uZ;
  float win = texture2D(tCut, p).a;
  float tooth = n(vUv * uRes * .35) * .5 + n(vUv * uRes * .09) * .5;
  vec3 paper = vec3(.953, .925, .875) * (.975 + .04 * tooth);
  /* a thin shade inside the cut edge, as if the paper had thickness */
  float lip = texture2D(tCut, p + vec2(.0025, -.004) / uZ).a;
  /* before the dive the view is slid so mountains and water, not pale sky, sit behind the cut */
  vec3 world = texture2D(tL, vUv - vec2(0., uShift)).rgb;
  /* the cut-out piece, still in place until it drops away (it shrinks toward its centre and fades) */
  float pc = texture2D(tPiece, uPC + (p - uPC) / uPieceS).a * uPiece;
  vec3 c = mix(paper, world * mix(.72, 1., lip), win);
  c = mix(c, inkC, pc);
  c = mix(c, inkC, texture2D(tInk, p).a * (1. - win));
  /* the blade's line: pale, as a fresh cut catches the light */
  c = mix(c, vec3(.99, .97, .92), texture2D(tTrace, p).a);
  /* reduced motion: no dive; the world simply fades in */
  c = mix(c, world, uFade);
  c = mix(c, inkC, texture2D(tAfter, vUv).a * uAfter);
  gl_FragColor = vec4(c, 1.);
}`, {
    tL: { value: L.texture }, tCut: { value: tCut }, tInk: { value: tInk }, tPiece: { value: tPiece }, tTrace: { value: tTrace }, tAfter: { value: tAfter },
    uC: { value: new THREE.Vector2(0.5, 0.5) }, uPC: { value: new THREE.Vector2(0.5, 0.5) },
    uZ: { value: 1 }, uAfter: { value: 0 }, uRes: { value: 1000 }, uPiece: { value: 0 }, uPieceS: { value: 1 }, uFade: { value: 0 }, uShift: { value: 0 },
  });
  const { paper, acts } = actions();
  const still = reduced();
  let W, H, dpr, phone, info, zMax = 90, shift0 = 0;

  function doLayout() {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); phone = W < 760;
    r.setSize(W, H, false); L.resize(W, H);
    comp.mat.uniforms.uRes.value = Math.max(W, H);
    for (const c of [cut, ink, piece, trace, after]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.getContext("2d").clearRect(0, 0, c.width, c.height); }
    const g = cut.getContext("2d"), k = ink.getContext("2d"), pc = piece.getContext("2d");
    for (const c of [g, k, pc]) { c.fillStyle = "#000"; c.textBaseline = "alphabetic"; }
    info = layout({ g, k, pc, W, H, dpr, phone, acts });
    const { zero } = info;
    comp.mat.uniforms.uC.value.set(zero.x / cut.width, 1 - zero.y / cut.height);
    shift0 = 1 - zero.y / cut.height - 0.4;
    if (info.pieceCentre) comp.mat.uniforms.uPC.value.set(info.pieceCentre.x / cut.width, 1 - info.pieceCentre.y / cut.height);
    comp.mat.uniforms.uPiece.value = info.trace ? 1 : 0;
    /* zoom far enough that the stroke covers the whole screen */
    zMax = Math.max(30, (Math.max(W, H) * dpr * 1.7) / zero.stroke);
    acts.style.left = info.acts.x + "px"; acts.style.top = info.acts.y + "px";
    acts.style.maxWidth = (info.acts.w || W - info.acts.x - 16) + "px";
    paper.style.transformOrigin = `${zero.x / dpr}px ${zero.y / dpr}px`;
    tCut.needsUpdate = tInk.needsUpdate = tPiece.needsUpdate = true;
  }
  doLayout();
  addEventListener("resize", doLayout);

  let s = 0, sv = 0;
  if (!params.has("rec")) {
    if (!still) {
      const lenis = new Lenis({ lerp: 0.08 });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
    }
    ScrollTrigger.create({ trigger: ".track", start: "top top", end: "bottom bottom", onUpdate: (st) => (s = st.progress) });
  }
  const out = gsap.parseEase("expo.out");
  const rec = params.has("rec");
  const recS = (t) => gsap.parseEase("sine.inOut")(clamp01((t - recStart) / 9.5));
  let traced = -1;

  clock((t) => {
    if (rec) s = recS(t);
    sv += (s - sv) * (rec || still ? 1 : 0.16);
    const q = sv;
    /* option 3: the cut is the first motion. A blade traces the numerals, then the piece drops away. */
    if (info.trace) {
      const T = still ? 9 : t;
      const prog = clamp01((T - 0.7) / 1.4);
      const fade = 1 - smooth(2.1, 2.7, T); // the line goes as the piece drops
      const key = prog * 2 + fade;
      if (key !== traced) {
        traced = key;
        const tc = trace.getContext("2d");
        tc.clearRect(0, 0, trace.width, trace.height);
        if (prog > 0 && fade > 0) { tc.globalAlpha = fade; info.trace(tc, prog); tc.globalAlpha = 1; }
        tTrace.needsUpdate = true;
      }
      const drop = gsap.parseEase("power2.in")(clamp01((T - 2.1) / 0.7));
      comp.mat.uniforms.uPieceS.value = mix(1, 0.82, drop);
      comp.mat.uniforms.uPiece.value = 1 - drop;
    }
    /* the dive: the zoom multiplies, so every bit of scroll feels the same speed */
    const z = clamp01((q - 0.08) / 0.52);
    const Z = still ? 1 : Math.exp(Math.pow(z, 1.5) * Math.log(zMax));
    comp.mat.uniforms.uZ.value = Z;
    comp.mat.uniforms.uShift.value = shift0 * (1 - smooth(0, 0.75, z));
    comp.mat.uniforms.uFade.value = still ? smooth(0.15, 0.45, q) : 0;
    paper.style.transform = `scale(${Z})`;
    const gone = still ? smooth(0.15, 0.4, q) : smooth(1.6, 3.5, Z);
    paper.style.opacity = String(1 - gone);
    paper.style.visibility = gone > 0.99 ? "hidden" : "visible";
    L.u.uP.value = mix(0.44, 0.62, gsap.parseEase("power2.inOut")(smooth(0.42, 1, q)));
    L.u.uTime.value = still ? 40 : t;
    L.render();
    /* once through, the next words */
    const show = smooth(0.62, 0.88, q);
    comp.mat.uniforms.uAfter.value = show > 0 ? 1 : 0;
    if (show > 0) {
      const f = after.getContext("2d");
      f.clearRect(0, 0, after.width, after.height);
      const size = (phone ? Math.min(44, W * 0.11) : Math.min(88, W * 0.06)) * dpr;
      f.font = `400 ${size}px "Young Serif"`; f.fillStyle = "#000";
      const lines = wrap(f, COPY.next, after.width * (phone ? 0.86 : 0.75), f.font);
      lines.forEach((ln, i) => {
        const a = still ? 1 : out(clamp01(show * 1.3 - i * 0.15));
        f.save(); f.beginPath(); f.rect(0, H * 0.2 * dpr + i * size * 1.08 - size, after.width, size * 1.25); f.clip();
        f.globalAlpha = a; f.fillText(ln, (phone ? 20 : W * 0.07) * dpr, H * 0.2 * dpr + i * size * 1.08 + (1 - a) * size * 0.9);
        f.restore();
      });
      tAfter.needsUpdate = true;
    }
    r.render(comp.scene, comp.cam);
  });
}

/* stacks lines top to bottom and centres the whole block in the space under the bar */
export function stack(items, { H, top, bottom }) {
  const total = items.reduce((a, it) => a + it.h, 0);
  let y = top + Math.max(0, (H - top - bottom - total) / 2);
  return items.map((it) => { const y0 = y; y += it.h; return y0; });
}
