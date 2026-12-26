// The shared three.js stage for the Library's hero demos: one canvas, one camera, two "stations" where
// the two subjects stand. A wide stage puts them side by side (desktop); a tall one stacks them (phone),
// so each hero is composed for both without being written twice.
import { gsap } from "gsap";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { behind, onZoom, zoomed } from "@/lib/flight/hold";
import { softAsked } from "@/lib/flight/sharpness";
import { imitation } from "@/lib/places/kit";

/** 0 is Reading and Writing, 1 is Math. */
export type Side = 0 | 1;

export interface Layout {
  portrait: boolean;
  /** Half the width and height of what the camera sees at z = 0, in world units. */
  halfW: number;
  halfH: number;
  /** The stage's height in CSS pixels. */
  height: number;
}

export interface Hero {
  hover(side: Side | null): void;
  choose(side: Side, done: () => void): void;
  /** Split sky only: the pointer is dragging at this point, or (null) was let go; `back` lets go
   *  without choosing (a pinch took over), and the seam goes home. */
  drag?(at: { x: number; y: number } | null, back?: boolean): Side | null;
  /** The seam slides all the way over and that half stays, behind its skills; null brings it home. */
  fill(side: Side | null): void;
  dispose(): void;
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
  start(): void;
  /** Held still, a change asks for its picture. */
  redraw(): void;
  dispose(): void;
}

const FOV = 30;

export function createStage(box: HTMLElement, still: boolean): Stage {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  // As behind every other page: with no graphics card the still picture stays (LibraryHero.tsx). Drawn on the main
  // processor, each picture of the book held the whole page for 4 seconds, one after another (2026-12-26).
  if (!softAsked() && imitation(renderer)) {
    renderer.dispose();
    renderer.forceContextLoss();
    throw new Error("no graphics card");
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.localClippingEnabled = true;
  // asking after each shader's errors makes the page wait for the graphics card
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  Object.assign(renderer.domElement.style, {
    position: "relative",
    display: "block",
    width: "100%",
    height: "100%",
  });
  box.appendChild(renderer.domElement);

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

  const layout: Layout = { portrait: false, halfW: 1, halfH: 1, height: 1 };
  const layoutFns: ((layout: Layout) => void)[] = [];
  const frameFns: ((time: number, dt: number) => void)[] = [];
  const draw = () => renderer.render(scene, camera);

  const size = () => {
    const w = box.clientWidth || 1;
    const h = box.clientHeight || 1;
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
    layout.height = h;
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
    /* a quiz fills the screen over it: nobody sees it move */
    if (drawn && !still && behind("cover")) return;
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
  const zoom = new AbortController();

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
      const r = box.getBoundingClientRect();
      return {
        x: (((clientX - r.left) / r.width) * 2 - 1) * layout.halfW,
        y: -(((clientY - r.top) / r.height) * 2 - 1) * layout.halfH,
      };
    },
    start: () => {
      sized.observe(box);
      onZoom(resized, zoom.signal);
      size();
      if (still) tick();
      else gsap.ticker.add(tick);
    },
    redraw: () => tick(),
    dispose: () => {
      gsap.ticker.remove(tick);
      sized.disconnect();
      zoom.abort();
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
      renderer.domElement.remove();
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
