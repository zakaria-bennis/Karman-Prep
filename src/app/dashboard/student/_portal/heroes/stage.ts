// The shared three.js stage for the Library's hero demos: one canvas, one camera, two "stations" where
// the two subjects stand. A wide stage puts them side by side (desktop); a tall one stacks them (phone),
// so each hero is composed for both without being written twice.
import { gsap } from "gsap";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { onZoom, zoomed } from "@/lib/flight/hold";

/** 0 is Reading and Writing, 1 is Math. */
export type Side = 0 | 1;

export interface Layout {
  portrait: boolean;
  /** Half the width and height of what the camera sees at z = 0, in world units. */
  halfW: number;
  halfH: number;
}

export interface Hero {
  hover(side: Side | null): void;
  choose(side: Side, done: () => void): void;
  /** Split sky only: the pointer is dragging at this point, or (null) was let go; `back` lets go
   *  without choosing (a pinch took over), and the seam goes home. */
  drag?(at: { x: number; y: number } | null, back?: boolean): Side | null;
}

export interface Stage {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  stations: [THREE.Group, THREE.Group];
  layout: Layout;
  still: boolean;
  onLayout(fn: (layout: Layout) => void): void;
  onFrame(fn: (time: number, dt: number) => void): void;
  toWorld(clientX: number, clientY: number): { x: number; y: number };
  /** Draws one frame while the canvas is still off the page, so what a first frame costs (shaders,
   *  textures, the reflections) is paid before the sky is shown (ready.ts); then keeps a tiny buffer. */
  warm(): void;
  /** Puts the canvas in the box and draws from now on; stop() takes it out again. */
  start(box: HTMLElement): void;
  stop(): void;
  dispose(): void;
}

const FOV = 30;

export function createStage(still: boolean): Stage {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.localClippingEnabled = true;
  Object.assign(renderer.domElement.style, { display: "block", width: "100%", height: "100%" });
  /* the box the canvas is in; until start() it is off the page and drawn at the window's size */
  let box: HTMLElement | null = null;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);
  // a warm key from the upper left, a cool rim from behind, and little fill: faces must differ to read
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.0);
  sun.position.set(-4, 5, 5);
  const rim = new THREE.DirectionalLight(0xbcd4ff, 1.3);
  rim.position.set(5, 2, -4);
  scene.add(sun, rim, new THREE.HemisphereLight(0xfff4e6, 0x6b4a3a, 0.3));

  const stations: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  scene.add(...stations);

  const layout: Layout = { portrait: false, halfW: 1, halfH: 1 };
  const layoutFns: ((layout: Layout) => void)[] = [];
  const frameFns: ((time: number, dt: number) => void)[] = [];
  const draw = () => renderer.render(scene, camera);

  const size = () => {
    const w = (box ? box.clientWidth : window.innerWidth) || 1;
    const h = (box ? box.clientHeight : window.innerHeight) || 1;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    const portrait = aspect < 0.95;
    // the camera backs off until both stations fit, whatever the shape of the stage
    const needW = portrait ? 5 : 10.4;
    const needH = portrait ? 10.6 : 5.9;
    const t = Math.tan((FOV * Math.PI) / 360);
    const z = Math.max(needW / (2 * t * aspect), needH / (2 * t));
    camera.aspect = aspect;
    camera.position.set(0, 0, z);
    camera.updateProjectionMatrix();
    layout.portrait = portrait;
    layout.halfH = t * z;
    layout.halfW = layout.halfH * aspect;
    // each subject stands in the middle of its own half (founder, 2026-11-15); the signs are small
    // enough to sit in a corner beside it
    if (portrait) {
      // on a phone the upper sign sits at the foot of its half, so the book stands in the room above it
      stations[0].position.set(0, layout.halfH * 0.55, 0);
      stations[1].position.set(0, -layout.halfH * 0.5, 0);
      stations.forEach((s) => s.scale.setScalar(0.6));
    } else {
      stations[0].position.set(-layout.halfW * 0.5, layout.halfH * 0.04, 0);
      stations[1].position.set(layout.halfW * 0.5, layout.halfH * 0.04, 0);
      stations.forEach((s) => s.scale.setScalar(1));
    }
    layoutFns.forEach((fn) => fn(layout));
  };

  let time = 0;
  let last = 0;
  let drawn = false;
  const tick = () => {
    /* pinched bigger: hold the last frame and the canvas's size until the page is back (hold.ts) */
    if (drawn && zoomed()) return;
    drawn = true;
    const now = performance.now();
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    time += dt;
    frameFns.forEach((fn) => fn(time, dt));
    draw();
  };
  const resized = () => {
    if (drawn && zoomed()) return;
    size();
    if (still) tick();
  };
  const sized = new ResizeObserver(resized);
  let zoom = new AbortController();
  const stop = () => {
    gsap.ticker.remove(tick);
    sized.disconnect();
    zoom.abort();
    renderer.domElement.remove();
    box = null;
  };

  return {
    scene,
    camera,
    renderer,
    stations,
    layout,
    still,
    onLayout: (fn) => {
      layoutFns.push(fn);
    },
    onFrame: (fn) => {
      frameFns.push(fn);
    },
    toWorld: (clientX, clientY) => {
      const r = renderer.domElement.getBoundingClientRect();
      return {
        x: (((clientX - r.left) / r.width) * 2 - 1) * layout.halfW,
        y: -(((clientY - r.top) / r.height) * 2 - 1) * layout.halfH,
      };
    },
    warm: () => {
      size();
      draw();
      // then hold a 1 by 1 drawing buffer until start(): a full-screen one with antialiasing is tens
      // of megabytes on a phone, and the shaders and textures, the slow part, stay ready
      renderer.setSize(1, 1, false);
    },
    start: (into) => {
      box = into;
      into.appendChild(renderer.domElement);
      sized.observe(into);
      zoom = new AbortController();
      onZoom(resized, zoom.signal);
      size();
      if (still) tick();
      else gsap.ticker.add(tick);
    },
    stop,
    dispose: () => {
      stop();
      pmrem.dispose();
      scene.traverse((o) => {
        const m = o as {
          geometry?: { dispose(): void };
          material?: { dispose(): void } | { dispose(): void }[];
        };
        m.geometry?.dispose();
        (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) =>
          x.dispose()
        );
      });
      renderer.dispose();
      /* give the graphics memory back now: the canvas is never used again, and on a phone the browser
         may not collect the old context before the next screen makes its own */
      renderer.forceContextLoss();
    },
  };
}

/** The usual way a chosen subject takes the stage: the other one shrinks away, this one comes forward. */
export function comeForward(stage: Stage, side: Side, then: gsap.core.Timeline) {
  const win = stage.stations[side];
  const lose = stage.stations[side === 0 ? 1 : 0];
  return gsap
    .timeline()
    .to(lose.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.45, ease: "back.in(1.8)" }, 0)
    .to(win.position, { x: 0, y: 0, z: 1.2, duration: 0.8, ease: "power3.inOut" }, 0)
    .to(win.scale, { x: 1.35, y: 1.35, z: 1.35, duration: 0.8, ease: "power3.inOut" }, 0)
    .add(then, 0.45);
}
