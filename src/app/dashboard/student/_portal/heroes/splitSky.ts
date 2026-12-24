// The Library's hero: one country cut in two on a slight slant, an even half each (its land is valleyLand.ts).
//   Reading and Writing: a flower meadow as the sun goes down between the peaks, and the open book (book.ts).
//   Math: the same country at night, under the northern lights: a brass orrery over a lake (orrery.ts), and the
//   constellations round it.
// The constellations breathe and flow (founder, 2026-11-15, and 2026-12-23: the stars must "still have that concept
// of constellations"). They are made only of straight vectors from star to star, and they keep changing: each one is drawn, held,
// drawn back, and comes again as another figure (an isosceles triangle, a parallelogram, a sideways M,
// the sum sign). How many of them are joined up follows how many skills are Proficient: the rest wait
// as loose stars.
// The seam glows. Hovering a half leans it a little; dragging moves it. Opening a subject's skills slides it all the
// way over, and that half stays as their background (fill); choosing the half itself goes on, and the land opens
// like an iris onto the Library's own page (choose).
import { gsap } from "gsap";
import * as THREE from "three";
import { buildBook } from "./book";
import { buildOrrery } from "./orrery";
import type { Hero, Side, Stage } from "./stage";
import { valleyScene } from "./valleyScene";
import { SEAM, STAR_FRAG, STAR_VERT, VECTOR_FRAG, VECTOR_VERT } from "./splitSkyShaders";

type P = [number, number];
interface Shape {
  name: string;
  pts: P[];
  segs: P[];
}
/** A figure from its corners, joined in order (and back to the start when `closed`). */
const path = (name: string, pts: P[], closed = false): Shape => ({
  name,
  pts,
  segs: pts
    .map((_, i) => [i, (i + 1) % pts.length] as P)
    .slice(0, closed ? pts.length : pts.length - 1),
});
const ring = (n: number, r = 0.62, turn = 0): P[] =>
  Array.from({ length: n }, (_, i) => {
    const a = turn + (i / n) * Math.PI * 2;
    return [Math.sin(a) * r, Math.cos(a) * r] as P;
  });
const BASE: Shape[] = [
  path(
    "isosceles triangle",
    [
      [-0.5, -0.45],
      [0.5, -0.45],
      [0, 0.65],
    ],
    true
  ),
  path(
    "parallelogram",
    [
      [-0.7, -0.36],
      [0.3, -0.36],
      [0.7, 0.36],
      [-0.3, 0.36],
    ],
    true
  ),
  path("sideways M", [
    [-0.4, 0.62],
    [0.42, 0.62],
    [-0.34, 0],
    [0.42, -0.62],
    [-0.4, -0.62],
  ]),
  path("sum sign", [
    [0.46, 0.42],
    [0.46, 0.62],
    [-0.46, 0.62],
    [0.08, 0],
    [-0.46, -0.62],
    [0.46, -0.62],
    [0.46, -0.42],
  ]),
  path("square root", [
    [-0.75, 0.05],
    [-0.5, 0.05],
    [-0.28, -0.6],
    [0.02, 0.6],
    [0.78, 0.6],
  ]),
  path("hexagon", ring(6), true),
  path("pentagon", ring(5), true),
  {
    name: "five-pointed star",
    pts: ring(5, 0.68),
    segs: [
      [0, 2],
      [2, 4],
      [4, 1],
      [1, 3],
      [3, 0],
    ],
  },
  {
    name: "pi",
    pts: [
      [-0.6, 0.5],
      [0.6, 0.5],
      [-0.25, 0.5],
      [-0.3, -0.6],
      [0.25, 0.5],
      [0.32, -0.6],
    ],
    segs: [
      [0, 1],
      [2, 3],
      [4, 5],
    ],
  },
  {
    name: "cube",
    pts: [
      [-0.5, -0.5],
      [0.3, -0.5],
      [0.3, 0.3],
      [-0.5, 0.3],
      [-0.15, -0.2],
      [0.65, -0.2],
      [0.65, 0.6],
      [-0.15, 0.6],
    ],
    segs: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [0, 4],
      [4, 5],
      [5, 1],
      [5, 6],
      [6, 2],
      [6, 7],
      [7, 3],
      [7, 4],
    ],
  },
  {
    name: "pyramid",
    pts: [
      [0, 0.7],
      [-0.6, -0.4],
      [0.2, -0.6],
      [0.65, -0.25],
    ],
    segs: [
      [0, 1],
      [0, 2],
      [0, 3],
      [1, 2],
      [2, 3],
    ],
  },
  {
    name: "axes and a line",
    pts: [
      [-0.6, 0.6],
      [-0.6, -0.55],
      [0.7, -0.55],
      [-0.45, -0.4],
      [0.6, 0.5],
    ],
    segs: [
      [0, 1],
      [1, 2],
      [3, 4],
    ],
  },
  {
    name: "right angle",
    pts: [
      [-0.6, -0.5],
      [0.6, -0.5],
      [-0.6, 0.6],
      [-0.6, -0.28],
      [-0.38, -0.28],
      [-0.38, -0.5],
    ],
    segs: [
      [0, 1],
      [1, 2],
      [2, 0],
      [3, 4],
      [4, 5],
    ],
  },
  path("less than", [
    [0.5, 0.55],
    [-0.5, 0],
    [0.5, -0.55],
  ]),
  {
    name: "plus and minus",
    pts: [
      [-0.5, 0.25],
      [0.5, 0.25],
      [0, 0.65],
      [0, -0.15],
      [-0.5, -0.55],
      [0.5, -0.55],
    ],
    segs: [
      [0, 1],
      [2, 3],
      [4, 5],
    ],
  },
  path(
    "rhombus",
    [
      [0, 0.7],
      [0.45, 0],
      [0, -0.7],
      [-0.45, 0],
    ],
    true
  ),
];
/** More stars: every long vector is broken into shorter ones, each joint a star of its own. */
const SHAPES: Shape[] = BASE.map((shape) => {
  const pts = [...shape.pts];
  const segs: P[] = [];
  shape.segs.forEach(([a, b]) => {
    const [ax, ay] = shape.pts[a];
    const [bx, by] = shape.pts[b];
    const parts = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.42));
    let from = a;
    for (let k = 1; k < parts; k++) {
      pts.push([ax + ((bx - ax) * k) / parts, ay + ((by - ay) * k) / parts]);
      segs.push([from, pts.length - 1]);
      from = pts.length - 1;
    }
    segs.push([from, b]);
  });
  return { name: shape.name, pts, segs };
});
/* Where the constellations sit: all over the night, high and low, as fractions of the stage from its
   centre on a desktop (wide) and on a phone (tall). They are joined up in this order as more skills
   become Proficient. */
/* each figure's place, in halves of the stage: in the sky, round the orrery and never behind it. Those on the far
   side of the seam wait there until Math fills the stage. */
const SLOTS: { wide: P; tall: P }[] = [
  { wide: [0.86, 0.7], tall: [0.76, 0.0] },
  { wide: [0.16, 0.72], tall: [-0.36, -0.13] },
  { wide: [0.52, 0.86], tall: [0.4, -0.02] },
  { wide: [-0.08, 0.36], tall: [-0.6, 0.84] },
  { wide: [0.14, 0.3], tall: [0.6, 0.62] },
  { wide: [-0.24, 0.62], tall: [-0.3, 0.36] },
  { wide: [-0.62, 0.8], tall: [0.1, 0.9] },
  { wide: [-0.56, 0.36], tall: [-0.75, 0.56] },
];
const WIDTH = 0.11;

function vectorsOf(shape: Shape): THREE.BufferGeometry {
  // each vector is a thin ribbon: four corners, wide enough to hold its halo
  const pos: number[] = [];
  const along: number[] = [];
  const across: number[] = [];
  const order: number[] = [];
  const len: number[] = [];
  const index: number[] = [];
  shape.segs.forEach(([i, j], k) => {
    const a = new THREE.Vector2(...shape.pts[i]);
    const b = new THREE.Vector2(...shape.pts[j]);
    const dir = b.clone().sub(a);
    const length = dir.length();
    dir.normalize();
    const n = new THREE.Vector2(-dir.y, dir.x).multiplyScalar(WIDTH);
    const corners: [THREE.Vector2, number, number][] = [
      [a, 0, 1],
      [a, 0, -1],
      [b, 1, 1],
      [b, 1, -1],
    ];
    corners.forEach(([p, al, ac]) => {
      const at = p.clone().addScaledVector(n, ac);
      pos.push(at.x, at.y, 0);
      along.push(al);
      across.push(ac);
      order.push(k);
      len.push(length);
    });
    index.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 2, k * 4 + 1, k * 4 + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("aAlong", new THREE.Float32BufferAttribute(along, 1));
  geo.setAttribute("aAcross", new THREE.Float32BufferAttribute(across, 1));
  geo.setAttribute("aOrder", new THREE.Float32BufferAttribute(order, 1));
  geo.setAttribute("aLen", new THREE.Float32BufferAttribute(len, 1));
  geo.setIndex(index);
  return geo;
}

function starsOf(shape: Shape, seed: number): THREE.BufferGeometry {
  // a star lights when the first vector to touch it gets there
  const lit = shape.pts.map((_, i) => {
    let at = Infinity;
    shape.segs.forEach(([a, b], k) => {
      if (a === i) at = Math.min(at, k);
      if (b === i) at = Math.min(at, k + 1);
    });
    return at;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      shape.pts.flatMap(([x, y]) => [x, y, 0]),
      3
    )
  );
  geo.setAttribute(
    "aMag",
    new THREE.Float32BufferAttribute(
      shape.pts.map((_, i) => ((i * 7 + seed * 3) % 5) / 5),
      1
    )
  );
  geo.setAttribute(
    "aPhase",
    new THREE.Float32BufferAttribute(
      shape.pts.map((_, i) => (i * 0.37 + seed * 0.21) % 1),
      1
    )
  );
  geo.setAttribute("aLit", new THREE.Float32BufferAttribute(lit, 1));
  return geo;
}

export function build(stage: Stage, options: { mathShare: number; box: HTMLElement }): Hero {
  const { scene, renderer } = stage;
  const land = valleyScene(options.box);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // the stage's own lights are turned down: the book brings its own warm key
  scene.traverse((o) => {
    const light = o as THREE.DirectionalLight;
    if (light.isDirectionalLight || (o as THREE.HemisphereLight).isHemisphereLight)
      light.intensity *= 0.4;
  });

  const normal = new THREE.Vector2(1, 0);
  const state = { s: 0, range: 1 };
  const reading = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);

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
  const book = buildBook(stage, reading);
  stage.stations[0].add(book.root);
  const night = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
  const orrery = buildOrrery(stage, night);
  stage.stations[1].add(orrery.root);

  // ---- the Math half: constellations ----
  // a few are always joined up, and more of them as more skills become Proficient; the rest wait as loose stars
  const share = Math.max(0, Math.min(1, options.mathShare));
  const joined = Math.round(3 + share * (SLOTS.length - 3));
  const glow = {
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  };
  const slots = SLOTS.map((slot, i) => {
    const group = new THREE.Group();
    const own = {
      uDraw: { value: 0 },
      uCount: { value: 1 },
      uSeed: { value: i * 0.37 },
      uJoined: { value: i < joined ? 1 : 0 },
    };
    const px = { value: 30 };
    const vectors = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.ShaderMaterial({
        uniforms: { ...shared, ...own },
        vertexShader: VECTOR_VERT,
        fragmentShader: VECTOR_FRAG,
        ...glow,
      })
    );
    const stars = new THREE.Points(
      new THREE.BufferGeometry(),
      new THREE.ShaderMaterial({
        uniforms: { ...shared, ...own, uPx: px },
        vertexShader: STAR_VERT,
        fragmentShader: STAR_FRAG,
        ...glow,
      })
    );
    vectors.frustumCulled = stars.frustumCulled = false;
    vectors.renderOrder = -5;
    stars.renderOrder = -4;
    vectors.visible = i < joined;
    group.add(vectors, stars);
    scene.add(group);
    let at = (i * 5 + 2) % SHAPES.length;
    const take = (n: number) => {
      const shape = SHAPES[n % SHAPES.length];
      vectors.geometry.dispose();
      stars.geometry.dispose();
      vectors.geometry = vectorsOf(shape);
      stars.geometry = starsOf(shape, i);
      own.uCount.value = shape.segs.length;
    };
    take(at);
    if (stage.still) own.uDraw.value = 1;
    else if (i < joined) {
      // drawn star by star, held, drawn back, and begun again as the next figure
      const cycle = () => {
        const count = own.uCount.value;
        gsap
          .timeline({ onComplete: cycle })
          .to(own.uDraw, { value: 1, duration: 0.7 * count, ease: "sine.inOut" })
          .to(
            own.uDraw,
            { value: 0, duration: 0.5 * count, ease: "sine.inOut" },
            `+=${6 + i * 1.3}`
          )
          .call(() => take((at += 3 + (i % 4))))
          .to({}, { duration: 0.6 });
      };
      gsap.delayedCall(0.6 + i * 0.7, cycle);
    }
    return { group, slot, px, seed: i * 1.7 };
  });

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
    orrery.root.scale.setScalar(l.portrait ? 1.42 : 1);
    state.range = Math.abs(normal.x) * l.halfW + Math.abs(normal.y) * l.halfH;
    uniforms.uHalf.value.set(l.halfW, l.halfH);
    const px = (renderer.domElement.height / (2 * l.halfH)) * (l.portrait ? 0.26 : 0.34);
    slots.forEach((s) => {
      const at = l.portrait ? s.slot.tall : s.slot.wide;
      s.group.userData.home = [at[0] * l.halfW, at[1] * l.halfH];
      s.group.scale.setScalar(l.portrait ? 0.4 : 0.5);
      s.px.value = px;
    });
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
    // the land needs half as many pictures as the book does, unless the seam is moving
    const { halfH, portrait, halfW } = stage.layout;
    const moving = state.s !== last || uniforms.uReveal.value < 1 || uniforms.uOpen.value > 0;
    last = state.s;
    if (moving || stage.still || count++ % 2 === 0) {
      const { at, lens } = views();
      land.draw(stage.still ? 4 : t, {
        seam: [normal.x, normal.y],
        slid: state.s / halfH,
        at,
        lens,
        lively: shared.uSurge.value,
        reveal: uniforms.uReveal.value,
        open: uniforms.uOpen.value,
        focus: [uniforms.uFocus.value.x / halfH, uniforms.uFocus.value.y / halfH],
        lamp: [stage.stations[1].position.x / halfH, stage.stations[1].position.y / halfH],
      });
    }
    // inside a subject its marvel stands aside for the lists
    const part = leaving ? 0 : views().part;
    const aside = state.s > 0 ? part : 0;
    const station = stage.stations[0];
    if (!leaving) {
      station.position.x = portrait ? 0 : -halfW * 0.5 + halfW * 1.18 * aside;
      station.position.y = portrait ? halfH * (0.56 - 1.12 * aside) : halfH * (0.1 - 0.1 * aside);
      const mine = state.s < 0 ? part : 0;
      const other = stage.stations[1];
      other.position.x = portrait ? 0 : halfW * (0.53 + 0.28 * mine);
      if (!portrait) orrery.root.scale.setScalar(1 - 0.34 * mine);
      other.position.y = halfH * (portrait ? -0.29 - 0.25 * mine : 0.14 - 0.1 * mine);
    }
    shared.uTime.value = t;
    shared.uS.value = state.s;
    reading.normal.set(-normal.x, -normal.y, 0);
    reading.constant = state.s;
    night.normal.set(normal.x, normal.y, 0);
    night.constant = -state.s;
    // each constellation drifts a little about its place and turns very slowly
    slots.forEach((s) => {
      const home = s.group.userData.home as [number, number] | undefined;
      if (!home) return;
      s.group.position.set(
        home[0] + Math.sin(t * 0.11 + s.seed) * 0.12,
        home[1] + Math.cos(t * 0.09 + s.seed * 2) * 0.08,
        0.1
      );
      s.group.rotation.z = Math.sin(t * 0.07 + s.seed) * 0.14;
    });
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
      orrery.lively(side === 1);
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
      // in between the orrery's rings to its sun, and the night opens from there
      const leave = orrery.leave(stage.stations[1]);
      uniforms.uFocus.value.copy(leave.focus);
      tl.add(leave.tl, 0)
        .to(uniforms.uOpen, { value: 1, duration: 0.45, ease: "power2.out" }, leave.tl.labels.open)
        .to(shared.uSurge, { value: 2.2, duration: 0.5 }, 0)
        .to(shared.uFade, { value: 0, duration: 0.45, ease: "power2.in" }, 0.75);
    },
  };
}
