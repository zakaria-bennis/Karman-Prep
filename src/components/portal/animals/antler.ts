// Antlers, for the deer and for the stag: grown, not put together. Each tine is one smooth curve that gets thinner all the way
// up, lit along one side; a side tine comes out of the beam with a soft swelling at its root; and near its end the horn turns
// pale along the same line. They turn with the head like the real thing.
import { clamp, flat, n, tone, type Tones, type V2, type V3 } from "./solid";

/** Out is more x, up is less y. The last number is how thick it is there. */
export type Tine = readonly (readonly [x: number, y: number, z: number, thick: number])[];
/** The first tine is the beam; the others grow out of it. */
export type AntlerLook = {
  tines: readonly Tine[];
  horn: Tones;
  tip: Tones;
  foot: V3;
  ring: number;
  spread: number;
};

const SUB = 5;
/** The curve through a tine's points, its thickness easing from one to the next. */
const grown = (tine: Tine): [number, number, number, number][] => {
  const last = tine.length - 1,
    q = (i: number) => tine[Math.max(0, Math.min(last, i))],
    out: [number, number, number, number][] = [];
  for (let i = 0; i < last; i++)
    for (let s = 0; s < SUB; s++) {
      const f = s / SUB,
        [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)],
        one = (m: 0 | 1 | 2) =>
          0.5 *
          (2 * b[m] +
            (c[m] - a[m]) * f +
            (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * f * f +
            (3 * b[m] - a[m] - 3 * c[m] + d[m]) * f ** 3);
      out.push([one(0), one(1), one(2), b[3] + (c[3] - b[3]) * f]);
    }
  return [...out, [...tine[last]]];
};

export function antler(
  P: (x: number, y: number, z: number) => V3,
  d: number,
  look: AntlerLook,
  wideBy: number,
  id: string
): string {
  const { tines, horn, tip } = look,
    [fx, fy, fz] = look.foot,
    beam: string[] = [],
    behind: string[] = [],
    before: string[] = [];
  tines.forEach((tine, which) => {
    const line = grown(tine),
      N = line.length - 1,
      pts = line.map(([x, y, z]) =>
        P(d * (fx + wideBy + x * (wideBy ? look.spread : 1)), fy + y, fz + z)
      );
    // how far along it each point is, and how thick: a side tine swells where it leaves the beam
    let far = 0;
    const thick = line.map(([, , , r], i) => {
      if (i) far += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      return which ? r * (0.82 + 0.75 * Math.exp(-far / 2.8)) * clamp(0.25 + far / 3.2) : r;
    });
    const across = pts.map((_, i): V2 => {
      const a = pts[Math.max(0, i - 1)],
        b = pts[Math.min(N, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    });
    const at = (i: number, k: number): V2 => [
      pts[i][0] + across[i][0] * thick[i] * k,
      pts[i][1] + across[i][1] * thick[i] * k,
    ];
    // the side that faces the light, over the whole of it
    const light = across.reduce((s, q) => s + q[0] * -0.52 + q[1] * -0.62, 0) / (N + 1) / 0.81;
    const a = N - SUB - 1,
      name = `${id}${d < 0 ? "l" : "r"}${which}`,
      svg = [
        [-1, -0.35],
        [-0.35, 0.35],
        [0.35, 1],
      ]
        .map(([k0, k1], j) => {
          const lit = 0.54 + 0.42 * light * ((k0 + k1) / 2),
            fill = tone(horn, lit),
            up = [],
            down = [];
          for (let i = 0; i <= N; i++) {
            up.push(at(i, k0));
            down.unshift(at(i, k1));
          }
          // it turns pale over its last piece, along its own line
          return (
            `<linearGradient id="${name}${j}" gradientUnits="userSpaceOnUse" x1="${n(pts[a][0])}" y1="${n(pts[a][1])}" x2="${n(pts[N][0])}" y2="${n(pts[N][1])}"><stop stop-color="${fill}"/><stop offset=".8" stop-color="${tone(tip, lit)}"/></linearGradient>` +
            flat(
              [...up, ...down],
              `url(#${name}${j})`,
              `stroke="url(#${name}${j})" stroke-width=".35" stroke-linejoin="round"`
            )
          );
        })
        .join("");
    // only a brow tine stands before the beam; the others come out from behind it
    (which === 0 ? beam : line[N][2] - line[0][2] > 12 ? before : behind).push(svg);
  });
  const foot = P(d * (fx + wideBy), fy - 1, fz + 1),
    k = look.ring,
    ring = (dx: number, dy: number, rx: number, ry: number, fill: string) =>
      `<ellipse cx="${(foot[0] + dx).toFixed(2)}" cy="${(foot[1] + dy).toFixed(2)}" rx="${rx * k}" ry="${ry * k}" fill="${fill}"/>`;
  return `<g>${behind.join("")}${beam.join("")}${before.join("")}${ring(0, 0, 5, 2.6, horn[0])}${ring(-0.8, -0.7, 3.8, 1.7, horn[1])}</g>`;
}
