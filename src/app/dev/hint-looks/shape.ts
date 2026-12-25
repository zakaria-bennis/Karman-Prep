// The outline round a few words, however many lines they run over, and a pen's own line round them.
import type { Box } from "@/components/learn/quiz-shell/explain/lit-places";

type Pt = [number, number];

/** Lines that stand over one another, as one shape; a line that starts elsewhere is a shape of its own. */
export function shapesOf(boxes: Box[], x = 3.5, y = 3): Pt[][] {
  const lines = [...boxes]
    .sort((a, b) => a.top - b.top || a.left - b.left)
    .map((b) => ({
      l: b.left - x,
      r: b.left + b.width + x,
      t: b.top - y,
      b: b.top + b.height + y,
    }));
  const groups: (typeof lines)[] = [];
  for (const line of lines) {
    const above = groups.at(-1)?.at(-1);
    if (above && line.l < above.r - 24 && line.r > above.l + 24) {
      above.b = line.t = (above.b + line.t) / 2;
      groups.at(-1)!.push(line);
    } else groups.push([line]);
  }
  return groups.map((g) => [
    ...g.flatMap((n): Pt[] => [
      [n.r, n.t],
      [n.r, n.b],
    ]),
    ...[...g].reverse().flatMap((n): Pt[] => [
      [n.l, n.b],
      [n.l, n.t],
    ]),
  ]);
}

const far = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const toward = (a: Pt, b: Pt, d: number): Pt => {
  const all = far(a, b) || 1;
  return [a[0] + ((b[0] - a[0]) * d) / all, a[1] + ((b[1] - a[1]) * d) / all];
};

/** The shape with round corners, as an SVG path. */
export function roundPath(shape: Pt[], radius = 9): string {
  const pts = shape.filter((p, i) => far(p, shape[(i + 1) % shape.length]) > 0.5);
  return (
    pts
      .map((p, i) => {
        const before = pts.at(i - 1)!;
        const after = pts[(i + 1) % pts.length];
        const r = Math.min(radius, far(p, before) / 2, far(p, after) / 2);
        const [a, b] = [toward(p, before, r), toward(p, after, r)];
        return `${i ? "L" : "M"}${a.join(" ")}Q${p.join(" ")} ${b.join(" ")}`;
      })
      .join("") + "Z"
  );
}

/**
 * A pen's line round one line of words: it starts at the upper left, runs a little long and crosses its own
 * start, and is thick where the hand slows. `ink` is the ribbon to fill, `along` its middle, to draw it by.
 */
export function penLoop(shape: Pt[], seed: number): { ink: string; along: string } {
  const xs = shape.map((p) => p[0]);
  const ys = shape.map((p) => p[1]);
  const [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const [w, h] = [(r - l) / 2 + 3, (b - t) / 2 + 2.5];
  const [cx, cy] = [(l + r) / 2, (t + b) / 2];
  const middle: Pt[] = [];
  const N = 150;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const a = -2.5 + u * (Math.PI * 2 + 0.62);
    // flat along the words and round at the ends, as a hand circles a phrase
    const pow = (v: number, k: number) => Math.sign(v) * Math.abs(v) ** k;
    const drift = (u - 0.5) * 5;
    const wave = Math.sin(a * 2 + seed) * 1.1 + Math.sin(a * 5 + seed * 2) * 0.45;
    middle.push([
      cx + pow(Math.cos(a), 0.42) * (w + drift * 0.5),
      cy + pow(Math.sin(a), 0.75) * (h + drift * 0.45) + wave,
    ]);
  }
  const left: Pt[] = [];
  const right: Pt[] = [];
  middle.forEach((p, i) => {
    const q = middle[Math.min(N, i + 1)];
    const o = middle[Math.max(0, i - 1)];
    const len = far(o, q) || 1;
    const speed = Math.min(1, len / (w * 0.12));
    const ends = Math.min(1, i / 7, (N - i) / 16);
    const half = (0.75 + (1 - speed) * 0.75) * (0.35 + 0.65 * ends);
    const [nx, ny] = [(-(q[1] - o[1]) / len) * half, ((q[0] - o[0]) / len) * half];
    left.push([p[0] + nx, p[1] + ny]);
    right.push([p[0] - nx, p[1] - ny]);
  });
  const line = (pts: Pt[]) => pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L");
  return { ink: `M${line(left)}L${line(right.reverse())}Z`, along: `M${line(middle)}` };
}
