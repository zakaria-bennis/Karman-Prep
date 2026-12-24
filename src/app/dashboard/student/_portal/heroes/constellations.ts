// The constellations over the Library's observatory (founder, 2026-11-15, and 2026-12-23: "the constellations and
// whatnot being able to form"). They are made only of straight vectors from star to star, and they keep changing: loose
// stars drift together, a line runs from one to the next until a figure stands there (an isosceles triangle, a
// parallelogram, a sideways M, the sum sign), it is held, and its stars drift apart into the sky again.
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
/* Where the constellations sit: in the open sky round the observatory, never behind it, as fractions of the stage from
   its centre on a desktop (wide) and on a phone (tall). They are joined up in this order as more skills become
   Proficient. Those on the far side of the seam wait there until Math fills the stage. */
const SLOTS: { wide: P; tall: P; small?: number }[] = [
  // (on a phone the first has only the gap between the seam and the mountain)
  { wide: [0.82, 0.68], tall: [0.6, -0.005], small: 0.36 },
  { wide: [0.13, 0.76], tall: [-0.12, 0.62] },
  { wide: [0.5, 0.8], tall: [0.6, 0.42] },
  { wide: [-0.2, 0.62], tall: [-0.55, 0.36] },
  { wide: [-0.52, 0.8], tall: [0.62, 0.8] },
  { wide: [-0.84, 0.6], tall: [-0.62, 0.85] },
  { wide: [-0.52, 0.36], tall: [0.1, 0.24] },
  { wide: [-0.12, 0.24], tall: [-0.7, 0.1] },
];
/** Half a ribbon's width: room for a vector and the faint light round it. */
const WIDTH = 0.07;

/** A sky's own hand: no star stands exactly on the ruler's line. */
const loosened = (shape: Shape, seed: number): Shape => {
  const nudge = (i: number) => Math.sin(i * 91.7 + seed * 37.3) * 0.034;
  return { ...shape, pts: shape.pts.map(([x, y], i) => [x + nudge(i), y + nudge(i + 50)]) };
};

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
  const list = (name: string, size: number, of: (i: number) => number[]) =>
    geo.setAttribute(
      name,
      new THREE.Float32BufferAttribute(
        shape.pts.flatMap((_, i) => of(i)),
        size
      )
    );
  const chance = (i: number, k: number) => {
    const v = Math.sin((i + 1) * 12.9898 + (seed + k) * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  // the corners of the figure are its bright stars
  const corners = BASE.find((b) => b.name === shape.name)!.pts.length;
  list("aMag", 1, (i) => [i < corners ? 0.62 + 0.38 * chance(i, 1) : 0.2 + 0.3 * chance(i, 1)]);
  list("aPhase", 1, (i) => [chance(i, 2)]);
  // where in the sky it was before it came to take its place
  list("aFrom", 2, (i) => {
    const turn = chance(i, 3) * Math.PI * 2;
    const far = 0.45 + chance(i, 4) * 0.75;
    return [Math.cos(turn) * far, Math.sin(turn) * far];
  });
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

/** The constellations. `share` is how much of Math is Proficient: a few are always joined up, and more of them with
 *  every skill; the rest wait as loose stars. */
export function buildConstellations(stage: Stage, shared: SkyUniforms, share: number) {
  const joined = Math.round(3 + share * (SLOTS.length - 3));
  const glow = {
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  };
  const at = stage.still ? 1 : 0;
  const slots = SLOTS.map((slot, i) => {
    const group = new THREE.Group();
    const own = {
      uShow: { value: at },
      uGather: { value: i < joined ? at : 0 },
      uDraw: { value: i < joined ? at : 0 },
      uHeld: { value: 1 },
      uCount: { value: 1 },
      uSeed: { value: i * 0.37 },
    };
    const px = { value: 30 };
    const layer = (vertexShader: string, fragmentShader: string) =>
      new THREE.ShaderMaterial({
        uniforms: { ...shared, ...own, uPx: px },
        vertexShader,
        fragmentShader,
        ...glow,
      });
    const vectors = new THREE.Mesh(new THREE.BufferGeometry(), layer(VECTOR_VERT, VECTOR_FRAG));
    const stars = new THREE.Points(new THREE.BufferGeometry(), layer(STAR_VERT, STAR_FRAG));
    vectors.frustumCulled = stars.frustumCulled = false;
    vectors.renderOrder = -5;
    stars.renderOrder = -4;
    group.add(vectors, stars);
    stage.scene.add(group);
    let turn = (i * 5 + 2) % SHAPES.length;
    const take = (n: number) => {
      const shape = loosened(SHAPES[n % SHAPES.length], i + n);
      vectors.geometry.dispose();
      stars.geometry.dispose();
      vectors.geometry = vectorsOf(shape);
      stars.geometry = starsOf(shape, i + n);
      own.uCount.value = shape.segs.length;
    };
    take(turn);
    if (!stage.still) {
      if (i >= joined) gsap.to(own.uShow, { value: 1, duration: 1.2, delay: 0.5 });
      else {
        // it forms: its stars come out where they are, drift to their places, and a line runs from one to the next;
        // it is held; then the line goes, they drift apart into the sky, and others come
        const form = () => {
          own.uDraw.value = 0;
          own.uHeld.value = 1;
          const line = Math.min(2.8, Math.max(1.4, own.uCount.value * 0.17));
          gsap
            .timeline({ onComplete: form })
            .to(own.uShow, { value: 1, duration: 0.9, ease: "sine.out" }, 0)
            .to(own.uGather, { value: 1, duration: 2.1, ease: "power1.inOut" }, 0.35)
            .to(own.uDraw, { value: 1, duration: line, ease: "sine.inOut" }, 1.9)
            .to(own.uHeld, { value: 0, duration: 1.1, ease: "sine.inOut" }, `+=${5.5 + i * 1.7}`)
            .to(own.uGather, { value: 0, duration: 2, ease: "power1.in" }, "-=0.5")
            .to(own.uShow, { value: 0, duration: 1.1, ease: "sine.in" }, "-=1.1")
            .call(() => take((turn += 3 + (i % 4))));
        };
        gsap.delayedCall(0.5 + i * 0.9, form);
      }
    }
    return { group, slot, px, seed: i * 1.7 };
  });

  stage.onLayout((l) => {
    const dots = stage.renderer.domElement.height / l.height;
    slots.forEach((s) => {
      const place = l.portrait ? s.slot.tall : s.slot.wide;
      s.group.userData.home = [place[0] * l.halfW, place[1] * l.halfH];
      s.group.scale.setScalar(l.portrait ? (s.slot.small ?? 0.58) : 0.92);
      s.px.value = dots * 34;
    });
  });
  // each drifts a little about its place, as the sky turns
  stage.onFrame((t) =>
    slots.forEach((s) => {
      const home = s.group.userData.home as P | undefined;
      if (!home) return;
      s.group.position.set(
        home[0] + Math.sin(t * 0.07 + s.seed) * 0.06,
        home[1] + Math.cos(t * 0.06 + s.seed * 2) * 0.05,
        0.1
      );
      s.group.rotation.z = Math.sin(t * 0.05 + s.seed) * 0.1;
    })
  );
}
