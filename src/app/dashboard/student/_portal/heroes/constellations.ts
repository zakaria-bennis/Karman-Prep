// The constellations over the Library's observatory: mathematical signs written in stars (constellationFigures.ts). They
// keep changing, and the same stars make them all (founder, 2026-12-23: "I do like when stars move and the lines between
// them slowly stretch, but then vanish as the star moves to make a different constellation"). One by one the stars of a
// figure set off for their places in the next; the lines that held them stretch after them, thin out and are gone; and as
// two that belong together arrive, a new line runs from one to the other.
import * as THREE from "three";
import { FIGURES, type P } from "./constellationFigures";
import type { Stage } from "./stage";
import { STAR_FRAG, STAR_VERT, VECTOR_FRAG, VECTOR_VERT } from "./splitSkyShaders";

/* Where they stand: in the open sky round the observatory, never behind it, as fractions of the stage from its centre
   on a desktop (wide) and on a phone (tall). They are joined up in this order as more skills become Proficient. Those on
   the far side of the seam wait there until Math fills the stage. On a phone the first has only the gap between the seam
   and the mountain. */
const SLOTS: { wide: P; tall: P; small?: number }[] = [
  { wide: [0.14, 0.72], tall: [0.6, -0.005], small: 0.36 },
  { wide: [0.82, 0.66], tall: [-0.12, 0.62] },
  { wide: [0.56, 0.74], tall: [0.6, 0.42] },
  { wide: [-0.2, 0.62], tall: [-0.55, 0.36] },
  { wide: [-0.52, 0.8], tall: [0.62, 0.8] },
  { wide: [-0.84, 0.6], tall: [-0.62, 0.85] },
  { wide: [-0.52, 0.36], tall: [0.1, 0.24] },
  { wide: [-0.12, 0.24], tall: [-0.7, 0.1] },
];

/** Every constellation is the same number of stars; those a figure has no place for wait loose around it. */
export const STARS = Math.max(...FIGURES.map((f) => f.stars.length)) + 3;
const LINES = Math.max(...FIGURES.map((f) => f.lines.length));
/** Half a line's ribbon: room for it and the faint light round it. */
const WIDTH = 0.075;
/** Seconds: the longest a star waits before it sets off, and its journey. */
const WAIT = 2.2;
const GO = 3.8;

const ease = (k: number) => {
  const v = Math.max(0, Math.min(1, k));
  return v * v * v * (v * (v * 6 - 15) + 10);
};
const between = (a: number, b: number, v: number) => {
  const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** The same number every time, 0 to 1. */
const chance = (a: number, b: number) => {
  const v = Math.sin((a + 1) * 12.9898 + (b + 1) * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** Which star takes which place in the next figure: each place gets the nearest star still free, so few cross. */
export function places(from: readonly P[], next: readonly P[]): number[] {
  const far: [number, number, number][] = [];
  next.forEach(([x, y], n) =>
    from.forEach(([a, b], s) => far.push([Math.hypot(a - x, b - y), n, s]))
  );
  far.sort((a, b) => a[0] - b[0]);
  const star = Array<number>(next.length).fill(-1);
  const taken = new Set<number>();
  for (const [, n, s] of far) {
    if (star[n] >= 0 || taken.has(s)) continue;
    star[n] = s;
    taken.add(s);
  }
  return star;
}

export interface SkyUniforms {
  uTime: { value: number };
  uS: { value: number };
  uN: { value: THREE.Vector2 };
  uSurge: { value: number };
  uFade: { value: number };
}
interface Line {
  a: number;
  b: number;
  /** Its length at rest. */
  rest: number;
}

/** One constellation: its stars, the lines that hold them, and the ones it is letting go of. */
function constellation(stage: Stage, shared: SkyUniforms, seed: number, joined: boolean) {
  const glow = {
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  };
  const px = { value: 30 };
  const uniforms = { ...shared, uPx: px, uSeed: { value: seed } };
  const live = (geo: THREE.BufferGeometry, name: string, count: number, size: number) => {
    const a = new THREE.BufferAttribute(new Float32Array(count * size), size);
    a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, a);
    return a;
  };
  const dots = new THREE.BufferGeometry();
  const dotAt = live(dots, "position", STARS, 3);
  const dotStar = live(dots, "aStar", STARS, 2);
  const ribbons = new THREE.BufferGeometry();
  const most = LINES * 2;
  const lineAt = live(ribbons, "position", most * 4, 3);
  const lineIs = live(ribbons, "aLine", most * 4, 3);
  const lineShow = live(ribbons, "aShow", most * 4, 2);
  ribbons.setIndex(
    Array.from({ length: most }, (_, k) => [0, 1, 2, 2, 1, 3].map((c) => k * 4 + c)).flat()
  );
  const layer = (vertexShader: string, fragmentShader: string) =>
    new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...glow });
  const lines = new THREE.Mesh(ribbons, layer(VECTOR_VERT, VECTOR_FRAG));
  const stars = new THREE.Points(dots, layer(STAR_VERT, STAR_FRAG));
  lines.frustumCulled = stars.frustumCulled = false;
  lines.renderOrder = -5;
  stars.renderOrder = -4;
  const group = new THREE.Group();
  group.add(lines, stars);

  /** A place in the open sky about the figure. */
  const loose = (s: number, turn: number): P => {
    const a = chance(s, seed + turn * 7) * Math.PI * 2;
    const r = 0.75 + chance(s, seed + turn * 7 + 3) * 0.65;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  let turn = 0;
  let figure = seed % FIGURES.length;
  const now: P[] = Array.from({ length: STARS }, (_, s) => loose(s, 0));
  let from: P[] = now.map((p) => [...p]);
  let to: P[] = now.map((p) => [...p]);
  /** How bright each star was and will be, and when it sets off. */
  const dim = (s: number) => 0.16 + 0.2 * chance(s, seed + 40);
  let was = now.map((_, s) => dim(s));
  let will = [...was];
  let sets = now.map(() => 0);
  let held: Line[] = [];
  let letting: Line[] = [];
  let clock = 0;
  /** A small figure on a phone keeps its lines as wide as a large one's. */
  let broad = 1;
  let hold = 0;

  /** Sets every star off toward the next figure. */
  const next = () => {
    const f = FIGURES[figure % FIGURES.length];
    from = now.map((p) => [...p]);
    was = [...will];
    const star = places(from, f.stars);
    to = from.map((_, s) => loose(s, turn));
    will = from.map((_, s) => dim(s));
    star.forEach((s, n) => {
      // no star stands exactly on the ruler's line
      const [x, y] = f.stars[n];
      to[s] = [x + (chance(n, turn) - 0.5) * 0.035, y + (chance(n, turn + 9) - 0.5) * 0.035];
      const ends = f.lines.filter(([a, b]) => a === n || b === n).length;
      will[s] = (ends === 2 ? 0.5 : 0.85) + 0.15 * chance(n, seed + 5);
    });
    sets = from.map((_, s) => chance(s, turn + seed) * WAIT);
    letting = held;
    held = f.lines.map(([a, b]) => ({
      a: star[a],
      b: star[b],
      rest: Math.hypot(f.stars[a][0] - f.stars[b][0], f.stars[a][1] - f.stars[b][1]),
    }));
    // the first figure forms sooner, so there is something to see at once
    clock = turn === 0 ? WAIT : 0;
    hold = 6.5 + chance(turn, seed) * 4;
    turn += 1;
    figure += 5;
  };

  /** One ribbon, from one star toward another as far as it is drawn. */
  const put = (k: number, line: Line, drawn: number, left: number) => {
    const [ax, ay] = now[line.a];
    const [bx, by] = now[line.b];
    const long = Math.hypot(bx - ax, by - ay) || 1e-4;
    const dx = (bx - ax) / long;
    const dy = (by - ay) / long;
    // a line that is stretched is drawn out thinner
    const wide = WIDTH * broad * Math.min(1, 0.55 + (0.45 * line.rest) / long);
    for (let c = 0; c < 4; c++) {
      const end = c > 1 ? long * drawn : 0;
      const side = c % 2 ? -1 : 1;
      const v = k * 4 + c;
      lineAt.setXYZ(v, ax + dx * end - dy * side * wide, ay + dy * end + dx * side * wide, 0);
      lineIs.setXYZ(v, end, side, long * drawn);
      lineShow.setXY(v, drawn > 0 ? left : 0, drawn < 1 ? 1 : 0);
    }
  };

  const draw = (dt: number) => {
    clock += dt;
    const arrived = (s: number) => (clock - sets[s]) / GO;
    for (let s = 0; s < STARS; s++) {
      const k = ease(arrived(s));
      const [ax, ay] = from[s];
      const [bx, by] = to[s];
      // none goes in a straight line
      const bow = (chance(s, turn) - 0.5) * 0.7 * k * (1 - k);
      now[s] = [ax + (bx - ax) * k - (by - ay) * bow, ay + (by - ay) * k + (bx - ax) * bow];
      dotAt.setXYZ(s, now[s][0], now[s][1], 0);
      dotStar.setXY(s, was[s] + (will[s] - was[s]) * k, chance(s, seed + 20));
    }
    let k = 0;
    // the old lines stretch after their stars, and are gone by the time they are three times as long
    for (const line of letting) {
      const [ax, ay] = now[line.a];
      const [bx, by] = now[line.b];
      const long = Math.hypot(bx - ax, by - ay);
      const pull = long / Math.max(0.12, line.rest);
      const late = Math.max(arrived(line.a), arrived(line.b));
      put(k++, line, 1, between(3.4, 1.3, pull) * between(0.85, 0.5, late));
    }
    // a new one runs across once both its stars are nearly there, each a little after the one before
    held.forEach((line, i) => {
      const both = Math.max(sets[line.a], sets[line.b]) + GO * 0.86;
      const begins = Math.max(both, GO * 0.9 + i * 0.13);
      put(k++, line, between(0, 0.55, clock - begins), 1);
    });
    for (; k < most; k++) for (let c = 0; c < 4; c++) lineShow.setXY(k * 4 + c, 0, 0);
    [dotAt, dotStar, lineAt, lineIs, lineShow].forEach((a) => (a.needsUpdate = true));
    if (joined && clock > WAIT + GO + LINES * 0.13 + hold) next();
  };
  if (joined) {
    next();
    if (stage.still) clock = 60;
  }
  draw(0);
  // a figure that stands still is not worked out again every frame
  const still = () => clock > WAIT + GO + LINES * 0.13 + 0.8;
  return {
    group,
    /** `size` is the figure's own, `dots` the screen's points to a CSS pixel. */
    fit(size: number, dots: number) {
      group.scale.setScalar(size);
      broad = Math.min(2.1, 0.96 / size);
      px.value = dots * (size < 0.5 ? 22 : 36);
      draw(0);
    },
    step(dt: number) {
      if (stage.still || !joined) return;
      if (!still()) return draw(dt);
      clock += dt;
      if (clock > WAIT + GO + LINES * 0.13 + hold) {
        next();
        draw(0);
      }
    },
  };
}

/** `share` is how much of Math is Proficient: three figures are always there, and more of them with every skill; the
 *  rest wait as loose stars. */
export function buildConstellations(stage: Stage, shared: SkyUniforms, share: number) {
  const joined = Math.round(3 + share * (SLOTS.length - 3));
  const all = SLOTS.map((slot, i) => {
    const made = constellation(stage, shared, i, i < joined);
    stage.scene.add(made.group);
    return { ...made, slot, home: [0, 0] as P, seed: i * 1.7 };
  });
  stage.onLayout((l) => {
    const dots = stage.renderer.domElement.height / l.height;
    all.forEach((c) => {
      const at = l.portrait ? c.slot.tall : c.slot.wide;
      c.home = [at[0] * l.halfW, at[1] * l.halfH];
      c.fit(l.portrait ? (c.slot.small ?? 0.6) : 0.96, dots);
    });
  });
  // each drifts a little about its place, as the sky turns
  stage.onFrame((t, dt) =>
    all.forEach((c) => {
      c.step(dt);
      c.group.position.set(
        c.home[0] + Math.sin(t * 0.07 + c.seed) * 0.06,
        c.home[1] + Math.cos(t * 0.06 + c.seed * 2) * 0.05,
        0.1
      );
      c.group.rotation.z = Math.sin(t * 0.05 + c.seed) * 0.06;
    })
  );
}
