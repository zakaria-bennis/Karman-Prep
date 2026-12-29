"use client";
// The singularity's stage (introSingularity.ts): everything it draws that is not the quiz itself, with its shaders
// built. Made ready while the student is on the last question (readyStage), because making it takes a phone up to
// half a second, and the page stood still for all of it as the last button was pressed. Pressed before it is ready,
// or never made ready, it is made then.
import { FRAG, glassOf, stageOn, VERT, type Stage } from "./introKit";
import { prefersStill } from "@/lib/painting/motion";

const PLANE_VERT = `
varying vec2 vP;
void main() {
  vP = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
/** Light as it is, its alpha its brightness, so the canvas stays clear where it is dark. */
const GLOW = `
vec4 glow(vec3 light) {
  light = min(light, vec3(1.0));
  return vec4(light, max(light.r, max(light.g, light.b)));
}`;
// the singularity's black heart
const SHADOW_FRAG = `
uniform float uR;
varying vec2 vP;
void main() {
  float shadow = 1.0 - smoothstep(uR * 0.9, uR, length(vP));
  gl_FragColor = vec4(0.0, 0.0, 0.03, shadow);
}`;
// a thin white-blue ring at its edge, and a cold halo round it
const HOLE_FRAG = `
${GLOW}
uniform float uR;
uniform float uGlow;
varying vec2 vP;
void main() {
  float r = length(vP);
  float w = uR * 0.14 + 0.8;
  vec3 light = vec3(0.86, 0.94, 1.0) * exp(-pow((r - uR * 1.04) / w, 2.0)) * (0.7 + uGlow);
  light += vec3(0.5, 0.72, 1.0) * exp(-max(0.0, r - uR) / (uR * 1.4 + 1.0)) * 0.55 * uGlow;
  light *= 1.0 - smoothstep(uR * 5.0, uR * 6.0, r);
  gl_FragColor = glow(light);
}`;
// a ring of light: closing in on the point as it implodes, racing out when it explodes. Three rings,
// red, green and blue a little apart, like light split by glass.
const RING_FRAG = `
${GLOW}
uniform float uRad;
uniform float uWidth;
uniform float uAlpha;
varying vec2 vP;
void main() {
  float r = length(vP);
  float w = uWidth;
  float cr = exp(-pow((r - uRad * 1.03) / w, 2.0));
  float cg = exp(-pow((r - uRad) / w, 2.0));
  float cb = exp(-pow((r - uRad * 0.97) / w, 2.0));
  vec3 c = vec3(cr, cg * 0.95, cb) * 0.9 + vec3(1.0, 0.92, 0.8) * exp(-pow((r - uRad) / (w * 0.35), 2.0)) * 0.8;
  gl_FragColor = glow(c * uAlpha);
}`;
// the streaks of the jump: each a thin quad, bright at its head and fading to nothing at its tail
const STREAK_VERT = `
attribute vec3 color;
varying vec3 vC;
void main() {
  vC = color;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const STREAK_FRAG = `
${GLOW}
varying vec3 vC;
void main() {
  gl_FragColor = glow(vC);
}`;

/** Everything drawn but the pieces of the quiz, on the stage. */
function build(stage: Stage) {
  const { THREE, scene, W, H } = stage;
  const phone = W < 600;
  // small: a bright point with a black heart, not a disk across the screen
  const RH = Math.max(9, Math.min(16, Math.min(W, H) * 0.018));
  const far = Math.hypot(W, H) / 2;
  const glow = {
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneFactor,
  } as const;
  const layer = (
    frag: string,
    uniforms: Record<string, { value: number }>,
    blend: object,
    order: number,
    size: number
  ) => {
    const geo = new THREE.PlaneGeometry(size, size);
    const mat = new THREE.ShaderMaterial({
      vertexShader: PLANE_VERT,
      fragmentShader: frag,
      uniforms,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      ...blend,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = order;
    scene.add(mesh);
    return { geo, mat };
  };

  // 1 the streaks of the jump, under everything
  const S = phone ? 260 : 520;
  const streakPos = new Float32Array(S * 4 * 3);
  const streakCol = new Float32Array(S * 4 * 3);
  const index: number[] = [];
  for (let i = 0; i < S; i++) {
    const v = i * 4;
    index.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  const streakGeo = new THREE.BufferGeometry();
  streakGeo.setAttribute("position", new THREE.BufferAttribute(streakPos, 3));
  streakGeo.setAttribute("color", new THREE.BufferAttribute(streakCol, 3));
  streakGeo.setIndex(index);
  const streakMat = new THREE.ShaderMaterial({
    vertexShader: STREAK_VERT,
    fragmentShader: STREAK_FRAG,
    // the quads wind either way round; draw both faces
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    ...glow,
  });
  const streakMesh = new THREE.Mesh(streakGeo, streakMat);
  streakMesh.renderOrder = 0;
  streakMesh.frustumCulled = false;
  scene.add(streakMesh);
  // 3 the singularity: its black heart over the pieces, so they vanish into it, and its ring
  const holeU = { uR: { value: 0.0001 }, uGlow: { value: 0 } };
  const shadow = layer(SHADOW_FRAG, holeU, { blending: THREE.NormalBlending }, 2, 260);
  const ring = layer(HOLE_FRAG, holeU, glow, 3, 260);

  // 4 the point, the ring that closes and bursts, the sparks
  const points = (n: number) => {
    const geo = new THREE.BufferGeometry();
    const arrays = {
      position: new Float32Array(n * 3),
      color: new Float32Array(n * 3),
      alpha: new Float32Array(n),
      size: new Float32Array(n),
    };
    geo.setAttribute("position", new THREE.BufferAttribute(arrays.position, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(arrays.color, 3));
    geo.setAttribute("alpha", new THREE.BufferAttribute(arrays.alpha, 1));
    geo.setAttribute("size", new THREE.BufferAttribute(arrays.size, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const obj = new THREE.Points(geo, mat);
    return { geo, mat, obj, ...arrays };
  };
  const point = points(1);
  point.obj.renderOrder = 4;
  point.color.set([0.92, 0.97, 1]);
  scene.add(point.obj);
  const shockU = { uRad: { value: 0 }, uWidth: { value: 20 }, uAlpha: { value: 0 } };
  const shock = layer(RING_FRAG, shockU, glow, 5, far * 2.6);
  const M = phone ? 1100 : 2000;
  const sparkPts = points(M);
  sparkPts.obj.renderOrder = 6;
  scene.add(sparkPts.obj);
  return {
    sizes: { phone, RH, far, S, M },
    streaks: { geo: streakGeo, mat: streakMat, position: streakPos, color: streakCol },
    hole: holeU,
    point,
    shock: shockU,
    sparks: sparkPts,
    layers: [shadow, ring, shock],
  };
}

export type Made = ReturnType<typeof build> & {
  stage: Stage;
  /** Keeps the shaders of the glass built until the quiz's own pieces are there. */
  spare: { dispose(): void }[];
};

/** Asked for by the ending: no more waiting for a quiet moment. */
let hurry = false;
const quiet = () =>
  hurry
    ? Promise.resolve()
    : new Promise<void>((go) => {
        if (window.requestIdleCallback) window.requestIdleCallback(() => go(), { timeout: 1500 });
        else window.setTimeout(go, 120);
      });

/** Makes the stage a step at a time. Null where WebGL is not to be had, or nobody is waiting any more. */
async function make(wanted: () => boolean): Promise<Made | null> {
  await quiet();
  await import("three");
  await quiet();
  if (!wanted()) return null;
  // the way to the graphics chip is opened first, a step of its own: in a page that has drawn nothing in 3D yet it
  // takes as long as the rest of the stage. The renderer is given this same one.
  const canvas = document.createElement("canvas");
  if (!canvas.getContext("webgl2")) return null;
  await quiet();
  if (!wanted()) return null;
  const stage = await stageOn(canvas);
  if (!stage) return null;
  await quiet();
  const { THREE, renderer, scene, camera } = stage;
  const parts = build(stage);
  // a piece of glass too small to see, so that its shaders are built with the others
  const speck = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  speck.colorSpace = THREE.SRGBColorSpace;
  speck.needsUpdate = true;
  const { glass, shine } = glassOf(THREE, speck);
  const plane = new THREE.PlaneGeometry(0.001, 0.001);
  const tiny = [glass, shine].map((m) => new THREE.Mesh(plane, m));
  scene.add(...tiny);
  const made = { ...parts, stage, spare: [speck, glass, shine, plane] };
  try {
    // built beside the page, where the browser can
    await renderer.compileAsync(scene, camera);
    await quiet();
    renderer.render(scene, camera);
    scene.remove(...tiny);
  } catch (e) {
    dropStage(made);
    throw e;
  }
  return made;
}

type Ready = { made: Promise<Made | null>; size: string; wanted: boolean };
let ready: Ready | null = null;
/** One is on the screen now: no other is made beside it. */
let playing = false;
const sizeNow = () => `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}`;

/** The end is near: makes the stage ready, once. Returns what lets it go if the end never comes. */
export function readyStage(): () => void {
  if (!ready && !playing && !prefersStill()) {
    hurry = false;
    const mine: Ready = { made: Promise.resolve(null), size: sizeNow(), wanted: true };
    mine.made = make(() => mine.wanted).catch(() => null);
    ready = mine;
  }
  const mine = ready;
  return () => {
    if (mine && ready === mine) letGo();
  };
}

function letGo() {
  const old = ready;
  ready = null;
  if (!old) return;
  old.wanted = false;
  void old.made.then((made) => made && dropStage(made));
}

/** The stage, for the transition to play on: the one made ready, or a new one where there is none, the screen has
 *  been turned since, or the phone has taken it away. */
export async function takeStage(): Promise<Made | null> {
  hurry = playing = true;
  const mine = ready;
  if (mine && mine.size !== sizeNow()) letGo();
  else if (mine) {
    ready = null;
    const made = await mine.made;
    if (made && !made.stage.renderer.getContext().isContextLost()) return made;
    if (made) dropStage(made);
    playing = true;
  }
  const made = await make(() => true);
  playing = !!made;
  return made;
}

/** Lets go of all of it. */
export function dropStage({ stage, streaks, point, sparks, layers, spare }: Made) {
  [streaks, point, sparks, ...layers].forEach((l) => {
    l.geo.dispose();
    l.mat.dispose();
  });
  spare.forEach((s) => s.dispose());
  stage.renderer.dispose();
  playing = false;
  stage.canvas.remove();
}
