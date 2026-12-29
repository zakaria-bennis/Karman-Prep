// The constellations over the Library's observatory, as the live site has them: quiet on purpose (founder, 2026-11-15:
// "very subtle and low-key, but also breathing and flowing ... just slightly more prominent than the background stars").
// They are small, made only of straight vectors from star to star, and they keep changing: each one is drawn, held, drawn
// back, and comes again as another figure (an isosceles triangle, a parallelogram, a sideways M, the sum sign). Larger
// mathematical signs were tried in their place and turned down (founder, 2026-12-23). The hexagon, the graph and the plus
// (which, tilted, is an x of two straight lines) are out at his word the same day.
import { gsap } from "gsap";
import * as THREE from "three";
import type { Stage } from "./stage";
import { STAR_FRAG, STAR_VERT, VECTOR_FRAG, VECTOR_VERT } from "./splitSkyShaders";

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
/* Where they sit: in the open sky round the observatory, as fractions of the stage from its centre on a desktop (wide)
   and on a phone (tall). They are joined up in this order as more skills become Gold; those on the far side of the
   seam wait there until Math fills the stage. */
const SLOTS: { wide: P; tall: P }[] = [
  { wide: [0.22, 0.7], tall: [0.6, -0.01] },
  { wide: [0.84, 0.72], tall: [-0.12, 0.62] },
  { wide: [0.56, 0.82], tall: [0.6, 0.42] },
  { wide: [0.92, 0.48], tall: [-0.55, 0.36] },
  { wide: [0.34, 0.92], tall: [0.62, 0.8] },
  { wide: [0.7, 0.56], tall: [-0.62, 0.85] },
  { wide: [-0.2, 0.62], tall: [0.1, 0.24] },
  { wide: [-0.52, 0.8], tall: [-0.7, 0.1] },
  { wide: [-0.84, 0.6], tall: [0.3, 0.94] },
  { wide: [-0.52, 0.36], tall: [-0.3, 0.2] },
  { wide: [-0.12, 0.3], tall: [0.76, 0.2] },
  { wide: [-0.34, 0.92], tall: [-0.8, 0.6] },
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

export interface SkyUniforms {
  uTime: { value: number };
  uS: { value: number };
  uN: { value: THREE.Vector2 };
  uSurge: { value: number };
  uFade: { value: number };
}

/** `share` is how much of Math is Gold. */
export function buildConstellations(stage: Stage, shared: SkyUniforms, share: number) {
  // the more skills are Gold, the more of them are joined up; the rest wait as loose stars
  const joined = Math.max(1, Math.round(Math.max(0, Math.min(1, share)) * SLOTS.length));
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
    stage.scene.add(group);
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
    // they stand drawn from the first picture, as on the still the scene takes over from
    if (stage.still || i < joined) own.uDraw.value = 1;
    if (!stage.still && i < joined) {
      // held, drawn back, and begun again star by star as the next figure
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

  stage.onLayout((l) => {
    const px = (stage.renderer.domElement.height / (2 * l.halfH)) * (l.portrait ? 0.26 : 0.34);
    slots.forEach((s) => {
      const at = l.portrait ? s.slot.tall : s.slot.wide;
      s.group.userData.home = [at[0] * l.halfW, at[1] * l.halfH];
      s.group.scale.setScalar(l.portrait ? 0.3 : 0.4);
      s.px.value = px;
    });
  });
  // each drifts a little about its place and turns very slowly
  stage.onFrame((t) =>
    slots.forEach((s) => {
      const home = s.group.userData.home as P | undefined;
      if (!home) return;
      s.group.position.set(
        home[0] + Math.sin(t * 0.11 + s.seed) * 0.12,
        home[1] + Math.cos(t * 0.09 + s.seed * 2) * 0.08,
        0.1
      );
      s.group.rotation.z = Math.sin(t * 0.07 + s.seed) * 0.14;
    })
  );
}
