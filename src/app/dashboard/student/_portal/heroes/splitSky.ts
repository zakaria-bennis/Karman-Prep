// The Library's hero: one country cut in two on a slight slant, an even half each (its land is valleyLand.ts).
//   Reading and Writing: a flower meadow as the sun goes down between the peaks, and the open book (book.ts).
//   Math: the same country at night, under the northern lights: an observatory on a rock in the lake
//   (observatory.ts), and the constellations that form over it
//   (constellations.ts). How many of them are joined up follows how many skills are Gold.
// The seam glows. Hovering a half leans it a little; dragging moves it. Opening a subject's skills slides it all the
// way over, and that half stays as their background (fill); choosing the half itself goes on, and the land opens
// like an iris onto the Library's own page (choose).
import { gsap } from "gsap";
import * as THREE from "three";
import { buildBook } from "./book";
import { buildConstellations } from "./constellations";
import { buildObservatory } from "./observatory";
import { bookPages, type Page } from "./bookPages";
import { seamCut } from "./seamCut";
import type { Press } from "./press";
import type { Hero, Side, Stage } from "./stage";
import { valleyScene } from "./valleyScene";
import { SEAM } from "./splitSkyShaders";

/** The book's pages, before the rest is built on them. */
export const takePages = (press: Press, stage: Stage) =>
  bookPages(press, stage.renderer, stage.still);

export function build(
  stage: Stage,
  options: { mathShare: number; box: HTMLElement; press: Press; pages: Page[] }
): Hero {
  const { scene } = stage;
  const land = valleyScene(options.box);
  // the stage's own lights are turned down: the book brings its own warm key
  scene.traverse((o) => {
    const light = o as THREE.DirectionalLight;
    if (light.isDirectionalLight || (o as THREE.HemisphereLight).isHemisphereLight)
      light.intensity *= 0.4;
  });

  const normal = new THREE.Vector2(1, 0);
  const state = { s: 0, range: 1 };
  const reading = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
  const night = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
  // The seam's two cuts are set first in every picture, before the book and the observatory copy them for their own
  // shaders (set last, those copies ran one picture behind the seam's light while it moved). Each is the seam as the
  // camera sees it, at any depth (seamCut.ts).
  const cutTo = (plane: THREE.Plane, side: 1 | -1) => {
    const cut = seamCut([normal.x, normal.y], state.s, stage.camera.position.z, side);
    plane.normal.set(...cut.normal);
    plane.constant = cut.constant;
  };
  stage.onFrame(() => {
    cutTo(reading, -1);
    cutTo(night, 1);
  });

  const shared = {
    uTime: { value: 0 },
    uS: { value: 0 },
    uN: { value: normal },
    uSurge: { value: 0 },
    uFade: { value: stage.still ? 1 : 0 },
  };
  const uniforms = {
    ...shared,
    uOpen: { value: 0 },
    uHalf: { value: new THREE.Vector2(1, 1) },
    uFocus: { value: new THREE.Vector2() },
    uShoot: { value: new THREE.Vector4(0, 0, 0, 0) },
    uLine: { value: stage.still ? 1 : 0 },
    uReveal: { value: stage.still ? 1 : 0 },
  };
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms,
      // not "transparent": three.js would then draw it after the book and paint over it
      blending: THREE.NoBlending,
      depthWrite: false,
      depthTest: false,
      vertexShader: `uniform vec2 uHalf; varying vec2 vP;
        void main() { vP = position.xy * uHalf; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0.0, 1.0); }`,
      fragmentShader: SEAM,
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  // ---- the Reading and Writing half ----
  // the seam is drawn first, then the two skies open out from it, then the stars come up
  if (!stage.still)
    gsap
      .timeline()
      .to(uniforms.uLine, { value: 1, duration: 0.22, ease: "power2.out" })
      .to(uniforms.uReveal, { value: 1, duration: 0.6, ease: "power3.out" }, 0.12)
      .to(shared.uFade, { value: 1, duration: 0.45, ease: "power1.out" }, 0.35);
  const book = buildBook(stage, reading, options.pages, options.press);
  stage.stations[0].add(book.root);
  const observatory = buildObservatory(stage, night);
  stage.stations[1].add(observatory.root);

  // ---- the Math half: constellations ----
  buildConstellations(stage, shared, Math.max(0, Math.min(1, options.mathShare)));

  const shoot = () => {
    const { halfW, halfH } = stage.layout;
    const v = uniforms.uShoot.value;
    // it starts at the far edge of the night and crosses it
    const base = stage.layout.portrait
      ? [halfW, -halfH * (0.1 + Math.random() * 0.45)]
      : [halfW, halfH * (0.2 + Math.random() * 0.7)];
    v.set(base[0], base[1], 0, 1);
    gsap.fromTo(
      v,
      { z: 0 },
      { z: 1, duration: 1.3, ease: "power1.inOut", onComplete: () => void (v.w = 0) }
    );
  };
  if (!stage.still) {
    const again = () => {
      shoot();
      gsap.delayedCall(7 + Math.random() * 8, again);
    };
    gsap.delayedCall(4, again);
  }

  stage.onLayout((l) => {
    // wide: the seam stands nearly upright with a slight lean; tall: it runs nearly level with a slight
    // slope and Reading and Writing on top. Either way it passes through the centre: an even half each.
    if (l.portrait) normal.set(0.26, -0.966);
    else normal.set(0.987, 0.159);
    // on a phone the book is as large as its half; its sign's glass lies over the foot of it
    book.root.scale.setScalar(l.portrait ? 1.3 : 1);
    observatory.root.scale.setScalar(l.portrait ? 1.46 : 1);
    state.range = Math.abs(normal.x) * l.halfW + Math.abs(normal.y) * l.halfH;
    uniforms.uHalf.value.set(l.halfW, l.halfH);
  });

  /* where each half's own view is centred: the middle of its half, then, as it fills the stage, the place that
     leaves the lists room (heights of half the stage) */
  const views = () => {
    const { portrait, halfW, halfH } = stage.layout;
    const wide = halfW / halfH;
    const over = Math.min(1, Math.abs(state.s) / state.range);
    const part = over * over * (3 - 2 * over);
    const to = (home: number, full: number, here: boolean) =>
      here ? home + (full - home) * part : home;
    const rw = state.s > 0;
    const at: [number, number, number, number] = portrait
      ? [0, to(0.42, 0.1, rw), 0, to(-0.2, -0.52, !rw)]
      : [to(-wide / 2, 0, rw), 0.06, to(wide / 2 - 0.06, wide * 0.77, !rw), 0.02];
    return { at, lens: (portrait ? [0.7, 0.86] : [1.35, 1.6]) as [number, number], part };
  };
  let count = 0;
  let last = Number.NaN;
  let leaving = false;

  stage.onFrame((t) => {
    const { halfH, portrait, halfW } = stage.layout;
    const moving = state.s !== last || uniforms.uReveal.value < 1 || uniforms.uOpen.value > 0;
    last = state.s;
    // the land and the sky behind it take turns, unless the seam is moving and both must keep up with it
    const all = moving || stage.still;
    const turn = count++ % 2 === 0;
    const { at, lens } = views();
    const view = {
      seam: [normal.x, normal.y] as [number, number],
      slid: state.s / halfH,
      at,
      lens,
      lively: shared.uSurge.value,
      reveal: uniforms.uReveal.value,
      open: uniforms.uOpen.value,
      focus: [uniforms.uFocus.value.x / halfH, uniforms.uFocus.value.y / halfH] as [number, number],
      half: halfH,
    };
    const now = stage.still ? 4 : t;
    if (all || turn) land.land(now, view);
    if (all || !turn) land.sky(now, view);
    // inside a subject its marvel stands aside for the lists
    const part = leaving ? 0 : views().part;
    const aside = state.s > 0 ? part : 0;
    const station = stage.stations[0];
    if (!leaving) {
      station.position.x = portrait ? 0 : -halfW * 0.5 + halfW * 1.18 * aside;
      station.position.y = portrait ? halfH * (0.56 - 1.12 * aside) : halfH * (0.1 - 0.1 * aside);
      const mine = state.s < 0 ? part : 0;
      const other = stage.stations[1];
      // on a phone a little to the right, so the telescope stands clear of the seam
      other.position.x = halfW * (portrait ? 0.1 : 0.53 + 0.28 * mine);
      if (!portrait) observatory.root.scale.setScalar(1 - 0.34 * mine);
      other.position.y = halfH * (portrait ? -0.322 - 0.22 * mine : 0.095 - 0.05 * mine);
    }
    shared.uTime.value = t;
    shared.uS.value = state.s;
  });

  let dragging = false;
  let filled = false;
  const lean = (side: Side | null) =>
    gsap.to(state, {
      s: side === null ? 0 : (side === 0 ? 0.05 : -0.05) * state.range,
      duration: 1.1,
      ease: "elastic.out(1, 0.7)",
      overwrite: true,
    });

  return {
    fill(side) {
      filled = side !== null;
      gsap.to(state, {
        s: side === null ? 0 : (side === 0 ? 1 : -1) * state.range,
        duration: stage.still ? 0 : 0.85,
        ease: "power3.inOut",
        overwrite: true,
        // held still, nothing else asks for the new picture
        onComplete: () => void (stage.still && stage.redraw()),
      });
    },
    dispose: () => land.dispose(),
    hover(side) {
      book.lively(side === 0);
      observatory.lively(side === 1);
      gsap.to(shared.uSurge, {
        value: side === 1 ? 1 : 0,
        duration: 0.8,
        ease: "power2.out",
        overwrite: true,
      });
      if (side === 1 && !stage.still) shoot();
      if (!dragging && !filled) lean(side);
    },
    drag(at, back) {
      if (filled) return null;
      if (at) {
        dragging = true;
        gsap.killTweensOf(state);
        state.s = Math.max(-state.range, Math.min(state.range, normal.x * at.x + normal.y * at.y));
        return null;
      }
      dragging = false;
      const frac = state.s / state.range;
      if (!back && frac > 0.42) return 0;
      if (!back && frac < -0.42) return 1;
      lean(null);
      return null;
    },
    choose(side, done) {
      leaving = true;
      const tl = gsap.timeline({ onComplete: done }).to(
        state,
        {
          s: (side === 0 ? 1 : -1) * state.range * 1.25,
          duration: 0.65,
          ease: "power3.inOut",
          overwrite: true,
        },
        0
      );
      if (side === 0) {
        // the book closes in the middle and takes you in; the sky opens from where it went
        const leave = book.leave(stage.stations[0]);
        uniforms.uFocus.value.copy(leave.focus);
        tl.add(leave.tl, 0).to(
          uniforms.uOpen,
          { value: 1, duration: 0.45, ease: "power2.out" },
          leave.tl.labels.open
        );
        return;
      }
      // in at the open dome, and the night opens from there
      const leave = observatory.leave(stage.stations[1]);
      uniforms.uFocus.value.copy(leave.focus);
      tl.add(leave.tl, 0)
        .to(uniforms.uOpen, { value: 1, duration: 0.45, ease: "power2.out" }, leave.tl.labels.open)
        .to(shared.uSurge, { value: 2.2, duration: 0.5 }, 0)
        .to(shared.uFade, { value: 0, duration: 0.45, ease: "power2.in" }, 0.75);
    },
  };
}
