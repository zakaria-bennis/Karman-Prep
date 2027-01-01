// The application becomes a letter: a sheet of paper over the lake, folded twice and closed with its point, which is then
// thrown up into the air, where it tips, hangs and flutters. How it flies is worked out by scripts/dev/tutor-lake/flight.py (its weight,
// its spin, the air on its faces). Just before the tern has it, the letter is in the tern's own picture and this one is gone.
import { gaze, view, type Way } from "./lake/engine";
import { TEACH as W } from "@/lib/marketing/teach-copy";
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
  /** From the first fold until it is thrown, in milliseconds. */
  readonly ready = 2780;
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
    this.env.append(panel("body"), panel("foot"), panel("head"), div(s.face, div(s.stamp)));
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
  /** A short dip, as a hand gives before it throws, and then up. */
  toss(way: Way, seconds: () => number) {
    let raf = 0;
    const from = way.letter[0].map(view(innerWidth, innerHeight).seen);
    const face = this.part("face");
    const step = () => {
      const t = seconds();
      if (t >= way.drawn) return this.end();
      raf = requestAnimationFrame(step);
      const at = Math.max(0, t * way.fps - way.first);
      const i = Math.min(way.letter.length - 2, Math.floor(at));
      const k = Math.min(1, at - i);
      const q = way.letter[i].map((p, n) =>
        p.map((v, c) => v * (1 - k) + way.letter[i + 1][n][c] * k)
      );
      // what is left between where the page held it and where it is thrown from goes in the first moments
      const u = Math.min(1, Math.max(0, (t - way.tossed) / 0.34));
      const held = (1 - u) * (1 - u) * (1 - u);
      const d = Math.min(1, Math.max(0, 1 - (way.tossed - t) / 0.3));
      const dip = t < way.tossed ? d * d * (3 - 2 * d) : 1;
      const { seen } = view(innerWidth, innerHeight, gaze(way, t, innerWidth, innerHeight));
      const on = q.map((p, n) => {
        const [x, y] = seen(p);
        return [
          x + (this.home[n][0] - from[n][0]) * held + (n % 3 ? -1 : 1) * 5 * dip * held,
          y + (this.home[n][1] - from[n][1]) * held + (n < 2 ? 26 : 15) * dip * held,
        ];
      });
      const area =
        (on[1][0] - on[0][0]) * (on[3][1] - on[0][1]) -
        (on[1][1] - on[0][1]) * (on[3][0] - on[0][0]);
      if (Math.abs(area) > 4) this.env.style.transform = onto(this.w, this.h, on);
      // turned over, its other side is seen; and each side is as light as the sky it faces
      const away = area < 0;
      face.style.visibility = away ? "visible" : "hidden";
      const edge = (a: number, b: number) => q[a].map((v, c) => v - q[b][c]);
      const [r, up] = [edge(1, 0), edge(0, 3)];
      const n = [
        r[1] * up[2] - r[2] * up[1],
        r[2] * up[0] - r[0] * up[2],
        r[0] * up[1] - r[1] * up[0],
      ];
      const long = Math.hypot(...n) * (away ? -1 : 1);
      this.env.style.filter = `brightness(${(1 - (1 - held) * (0.03 - 0.06 * (n[2] / long))).toFixed(3)})`;
    };
    step();
    this.end = () => {
      cancelAnimationFrame(raf);
      this.host.remove();
    };
  }
  end: () => void = () => this.host.remove();
}
