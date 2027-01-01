// The application becomes a letter: a sheet of paper over the lake, folded twice and closed with its point, which then
// drifts down and lies on the water where the swan will take it. From the moment the bill comes down to it, the letter is
// drawn in the swan's own picture and this one is gone.
import { view, type Way } from "./lake/engine";
import { W } from "./words";
import s from "./letter.module.css";

const EASE = "cubic-bezier(0.45, 0, 0.2, 1)";
const div = (name: string, ...inside: (Node | string)[]) => {
  const d = document.createElement("div");
  d.className = name;
  d.append(...inside);
  return d;
};

/** The transform that lays a w by h box onto four points: left top, right top, right bottom, left bottom. */
export function onto(w: number, h: number, q: number[][]) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const [dx1, dx2, dx3] = [x1 - x2, x3 - x2, x0 - x1 + x2 - x3];
  const [dy1, dy2, dy3] = [y1 - y2, y3 - y2, y0 - y1 + y2 - y3];
  const all = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / all;
  const k = (dx1 * dy3 - dx3 * dy1) / all;
  const m = [x1 - x0 + g * x1, y1 - y0 + g * y1, g, x3 - x0 + k * x3, y3 - y0 + k * y3, k];
  return `matrix3d(${m[0] / w},${m[1] / w},0,${m[2] / w},${m[3] / h},${m[4] / h},0,${m[5] / h},0,0,1,0,${x0},${y0},0,1)`;
}

export class Letter {
  readonly host = div(s.host);
  private env = div(s.env);
  private w = Math.min(276, innerWidth * 0.68);
  private h = (this.w * 2) / 3;
  private home: number[][];
  constructor(name: string) {
    this.host.setAttribute("aria-hidden", "true");
    this.host.style.setProperty("--w", `${this.w}px`);
    this.host.style.setProperty("--h", `${this.h}px`);
    const text = () => div(s.text, div("", W.letter.to), div("", W.letter.body), div(s.sign, name));
    const panel = (which: "head" | "body" | "foot") => {
      const inner = text();
      inner.dataset.of = which;
      return div(`${s.panel} ${s[which]}`, div(s.front, inner), div(s.back));
    };
    this.env.append(panel("body"), panel("foot"), panel("head"));
    this.host.append(this.env);
    const x = (innerWidth - this.w) / 2;
    const y = innerHeight * 0.44 - this.h / 2;
    this.home = [
      [x, y],
      [x + this.w, y],
      [x + this.w, y + this.h],
      [x, y + this.h],
    ];
    this.env.style.transform = `translate(${x}px, ${y}px)`;
  }
  private part(name: string) {
    return this.host.querySelector<HTMLElement>(`.${s[name]}`)!;
  }
  /** About two seconds: the foot comes up, the head comes down to a point. */
  async fold() {
    this.host.animate(
      [
        { opacity: 0, translate: "0 14px" },
        { opacity: 1, translate: "0 0" },
      ],
      {
        duration: 520,
        easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
        fill: "both",
      }
    );
    const turn = (name: "foot" | "head", deg: number, delay: number) => {
      const el = this.part(name);
      const t = { delay, duration: 760, easing: EASE, fill: "both" as const };
      const swap = (a: number, b: number) => [
        { opacity: a },
        { opacity: a, offset: 0.5 },
        { opacity: b, offset: 0.5 },
        { opacity: b },
      ];
      el.querySelector(`.${s.front}`)!.animate(swap(1, 0), t);
      el.querySelector(`.${s.back}`)!.animate(swap(0, 1), t);
      return el.animate(
        [
          { transform: "perspective(1100px) rotateX(0deg)" },
          { transform: `perspective(1100px) rotateX(${deg}deg)` },
        ],
        t
      ).finished;
    };
    void turn("foot", 180, 980);
    this.part("head").animate(
      [
        { clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%)" },
        { clipPath: "polygon(50% 24%, 50% 24%, 100% 100%, 0 100%)" },
      ],
      { delay: 1420, duration: 520, easing: EASE, fill: "both" }
    );
    await turn("head", -180, 1620);
  }
  /** Down to the water in one slow slide, then it lies there and moves with it until the swan has it. */
  drift(way: Way, seconds: () => number, touched: () => void) {
    const start = performance.now();
    const ms = 1900;
    const { seen } = view(innerWidth, innerHeight);
    let raf = 0;
    let down = false;
    const [cx, cy, cz] = way.letter;
    const [w, h] = way.size;
    const r = [0.995, 0.0995];
    const step = () => {
      const now = performance.now();
      const t = seconds();
      if (t >= way.drawn) return this.end();
      raf = requestAnimationFrame(step);
      const bob = 0.004 * Math.sin(Math.max(0, t) * 2.1);
      const flat = [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ].map(([a, b]) =>
        seen([
          cx + (r[0] * a * w) / 2 - (r[1] * b * h) / 2,
          cy + (r[1] * a * w) / 2 + (r[0] * b * h) / 2,
          cz + bob,
        ])
      );
      const k = Math.min(1, (now - start) / ms);
      const e = k * k * (3 - 2 * k);
      const sway = Math.sin(k * Math.PI * 2) * (1 - k) * 16;
      // it tips over as it goes, first slowly and then all at once, like a leaf
      const tip = Math.pow(e, 1.6);
      const mid = (q: number[][], i: 0 | 1) => (q[0][i] + q[1][i] + q[2][i] + q[3][i]) / 4;
      const c = [0, 1].map(
        (i) => mid(this.home, i as 0) * (1 - e) + mid(flat, i as 0) * e + (i ? 0 : sway)
      );
      const q = this.home.map((p, n) =>
        [0, 1].map(
          (i) =>
            c[i] +
            (p[i] - mid(this.home, i as 0)) * (1 - (i ? tip : e)) +
            (flat[n][i] - mid(flat, i as 0)) * (i ? tip : e)
        )
      );
      this.env.style.transform = onto(this.w, this.h, q);
      this.env.style.filter = `brightness(${1 - 0.07 * e})`;
      if (k === 1 && !down) {
        down = true;
        touched();
      }
    };
    step();
    this.end = () => {
      cancelAnimationFrame(raf);
      this.host.remove();
    };
  }
  end: () => void = () => this.host.remove();
}
