/*
 * Building a living shape in three dimensions the way a sculptor does: rings of skin along a spine, then
 * pushed and pinched by hand. The animals in the state pages' scenes start here (florida/manatee.ts).
 */
import { BufferAttribute, BufferGeometry } from "three";

export type Point = [number, number, number];

/** One ring: where it stands along the body, how high its middle is, half its width, and how far it reaches
 *  above and below its middle. */
export type Ring = [along: number, middle: number, wide: number, up: number, down: number];

/** The ring at `t` (0 to 1) of the way through the list, curved smoothly between the ones that are given. */
function between(rings: readonly Ring[], t: number): Ring {
  const at = Math.min(rings.length - 1.0001, Math.max(0, t * (rings.length - 1)));
  const i = Math.floor(at);
  const f = at - i;
  const ring = (n: number) => rings[Math.min(rings.length - 1, Math.max(0, n))];
  const [a, b, c, d] = [ring(i - 1), ring(i), ring(i + 1), ring(i + 2)];
  return b.map(
    (v, k) =>
      v +
      0.5 *
        f *
        (c[k] -
          a[k] +
          f * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + f * (3 * (v - c[k]) + d[k] - a[k])))
  ) as Ring;
}

/** Skin over the rings. `round` above 2 squares the cross-section off a little; `shape` moves each point. */
export function loft(
  rings: readonly Ring[],
  {
    along,
    around,
    round = 2,
    shape = (p) => p,
  }: { along: number; around: number; round?: number; shape?: (p: Point) => Point }
): BufferGeometry {
  const pos = new Float32Array((along + 1) * (around + 1) * 3);
  let k = 0;
  for (let j = 0; j <= along; j++) {
    const [x, middle, wide, up, down] = between(rings, j / along);
    for (let i = 0; i <= around; i++) {
      const a = ((i % around) / around) * Math.PI * 2;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const e = 2 / round;
      const y = Math.sign(c) * Math.abs(c) ** e;
      const z = Math.sign(s) * Math.abs(s) ** e;
      pos.set(shape([x, middle + y * (y > 0 ? up : down), z * wide]), k);
      k += 3;
    }
  }
  // rings listed from tail to nose would turn the skin inside out
  const flip = rings[0][0] < rings[rings.length - 1][0];
  const index: number[] = [];
  for (let j = 0; j < along; j++)
    for (let i = 0; i < around; i++) {
      const a = j * (around + 1) + i;
      const b = a + around + 1;
      if (flip) index.push(a, a + 1, b, a + 1, b + 1, b);
      else index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  // the last point of a ring is the first again: one normal for both, or a seam shows along the back
  const n = g.getAttribute("normal");
  for (let j = 0; j <= along; j++) {
    const a = j * (around + 1);
    const b = a + around;
    const [x, y, z] = [n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)];
    const l = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / l, y / l, z / l);
    n.setXYZ(b, x / l, y / l, z / l);
  }
  return g;
}

/** A soft push: 1 at the middle, 0 a few `size`s away. */
export const near = (p: Point, at: Point, size: Point) =>
  Math.exp(
    -(((p[0] - at[0]) / size[0]) ** 2) -
      ((p[1] - at[1]) / size[1]) ** 2 -
      ((p[2] - at[2]) / size[2]) ** 2
  );
