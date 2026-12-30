// The water of the class's sea (ClassSea.tsx): a level that moves like a real body of water, and the life its depth can hold.
// Everything is worked out in fixed steps from a fixed seed, so it is the same sea each time.
import { blade, coral, crab, fish, jelly, ray, star, turtle, whale, type C } from "./life";
import { LIFE, dice, mix, smooth, type Animal } from "./who";
import type { Box, Words } from "./words";

/** When the water starts to move, and when it has arrived. */
export const HOLD = 0.4;
export const ARRIVED = 1.9;
const STEP = 1 / 240;
/** The level's own spring: it starts soft, runs a little past, and settles. */
const A = 1.9,
  W0 = 1.75;
const moved = (t: number) => {
  const x = Math.max(0, t - HOLD);
  return 1 - Math.exp(-A * x) * (Math.cos(W0 * x) + (A / W0) * Math.sin(W0 * x));
};
interface Swimmer {
  a: Animal;
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: number;
  beat: number;
  here: number;
}
interface Bubble {
  x: number;
  y: number;
  r: number;
  age: number;
  wob: number;
}

export class Sea {
  t = 0;
  private hs: Float32Array;
  private vs: Float32Array;
  private n: number;
  private dx: number;
  private swimmers: Swimmer[];
  private bubbles: Bubble[] = [];
  private roll = dice(41);
  private owed = 0;
  /** One size for the art: a big panel, or a phone. */
  private u: number;
  private wide: boolean;
  constructor(
    readonly w: number,
    readonly h: number,
    public from: number | null,
    public now: number,
    private words: Words
  ) {
    this.n = Math.max(40, Math.round(w / 7));
    this.dx = w / (this.n - 1);
    this.hs = new Float32Array(this.n);
    this.vs = new Float32Array(this.n);
    this.wide = w > 560;
    this.u = this.wide ? Math.min(1.08, Math.max(0.8, h / 600)) : 0.6;
    const old = from ?? 0;
    this.swimmers = LIFE.filter(
      (a, i, all) => this.wide || a.kind !== "tang" || all[i - 2]?.kind !== "tang"
    ).map((a) => {
      const here = old >= a.least ? 1 : 0;
      const p = this.aim(a, here, old, 0);
      return {
        a,
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        face: Math.cos(a.phase) > 0 ? 1 : -1,
        beat: a.phase * 5,
        here,
      };
    });
  }
  /** The class's numbers changed a little as its last answers came in: the water eases there. */
  private goal: { from: number; now: number } | null = null;
  shift(from: number | null, now: number) {
    this.goal = { from: from ?? 0, now };
  }
  setWords(w: Words) {
    this.words = w;
  }
  level(t = this.t) {
    const old = this.from ?? 0;
    return Math.max(0, Math.min(99, old + (this.now - old) * moved(t)));
  }
  /** Where the flat surface stands. */
  top(t = this.t) {
    return this.h * (1 - this.level(t) / 100);
  }
  private bed() {
    return this.wide
      ? 70 * this.u
      : Math.min(76, ((this.h * ((this.from ?? this.now) + this.now)) / 2 / 100) * 0.55);
  }

  /** The water an animal keeps to: clear of the words. */
  private aim(who: Animal, here: number, level: number, t: number, at?: number) {
    const a = level > 82 && who.aside ? { ...who, ...who.aside } : who;
    const { num, say } = this.words,
      y = this.h * (1 - level / 100),
      size = a.size * this.u;
    const under = num.y + num.h > y + 20;
    const x0 = 0,
      x1 = this.w;
    let top = y + Math.min(26 * this.u, Math.max(3, (this.h - this.bed() - y) * 0.25)),
      bot = this.h - this.bed();
    if (!this.wide) {
      bot = Math.min(bot, say.y - 6);
      if (bot < y + 12) bot = this.h - this.bed();
    }
    const tall =
      size *
        (
          { whale: 0.18, ray: 0.3, jelly: 0.62, turtle: 0.34, butterfly: 0.42 } as Record<
            string,
            number
          >
        )[a.kind] || size * 0.3;
    top += tall;
    bot -= a.kind === "jelly" ? size * 0.8 : tall;
    if (bot < top) bot = top = (bot + top) / 2;
    const pad = Math.min((x1 - x0) / 2, size * 0.5),
      s = t * a.pace + a.phase;
    let x = mix(
      x0 + pad,
      x1 - pad,
      Math.min(1, Math.max(0, a.at + a.roam * Math.sin(s) * (this.wide ? 1 : 1.2)))
    );
    // over the lower line, and under the old level's own words
    const low =
      say.y - 14 - tall < top
        ? bot
        : Math.min(
            bot,
            mix(
              bot,
              say.y - 14 - tall,
              1 - smooth(say.x + say.w, say.x + say.w + 150, x - size / 2)
            )
          );
    const { was } = this.words;
    // no room under the old level's words: it keeps to their left, and comes in from there
    const tight = !!was && was.y > this.h * 0.7 && y > this.h * 0.45;
    if (tight) x = Math.min(x, was!.x - size * 0.6 - 10);
    // off to the side until there is water enough; its height goes by where it is, not where it is bound
    x += (1 - here) * (tight ? -x - size : this.w - x + size);
    const px = at ?? x;
    let lid =
      was && was.y > y && was.y < (y + this.h) / 2
        ? mix(
            top,
            Math.max(top, was.y + was.h + 10 + tall),
            smooth(was.x - 170, was.x - 20, px + size / 2)
          )
        : top;
    if (under)
      lid = mix(
        Math.max(lid, num.y + num.h + 6 + tall),
        lid,
        smooth(num.x + num.w + 10, num.x + num.w + 190, px - size / 2)
      );
    lid = Math.min(low, lid);
    let mid = mix(low, lid, a.lane);
    // a small one never swims along the old level's line
    const y0 = this.h * (1 - (this.from ?? 0) / 100),
      clear = 22 * this.u + size * 0.22;
    if (this.from !== null && size < 60 && Math.abs(mid - y0) < clear && y0 - clear > y)
      mid = y0 - clear;
    const yy = Math.min(
      low,
      Math.max(lid, mid + (a.off ?? 0) * this.u + Math.sin(s * 2.3 + a.phase) * 7 * this.u)
    );
    return { x, y: yy };
  }

  /** How much higher than flat the water stands under a box, the swell left out. */
  lift(b: Box) {
    let s = 0,
      k = 0;
    for (let x = b.x; x <= b.x + b.w; x += 14) {
      s = Math.max(s, this.hs[Math.min(this.n - 1, Math.round(x / this.dx))]);
      k++;
    }
    return k ? s : 0;
  }
  /** On to time t. */
  to(t: number) {
    while (this.t + STEP / 2 < t) this.step();
  }
  private step() {
    if (this.goal) {
      const near = STEP * 1.5;
      if (this.from !== null) this.from += (this.goal.from - this.from) * near;
      this.now += (this.goal.now - this.now) * near;
    }
    const dt = STEP,
      { n, hs, vs } = this;
    this.t += dt;
    const lv = this.level(),
      was = this.level(this.t - dt),
      rise = (((lv - was) / 100) * this.h) / dt; // px a second, up
    // gravity waves: they run faster in deep water, bounce off both sides and die down
    const depth = Math.max(30, (this.h * lv) / 100),
      c = Math.min(440, Math.sqrt(780 * depth)),
      k = (c / this.dx) ** 2;
    let mean = 0;
    for (let i = 0; i < n; i++) {
      const l = hs[Math.max(0, i - 1)],
        r = hs[Math.min(n - 1, i + 1)],
        x = i / (n - 1);
      // it comes in on the left as a swell, and is drawn out there too
      const push = rise * (3.4 * Math.exp(-(((x - 0.1) / 0.13) ** 2)) - 0.78);
      vs[i] += ((l + r - 2 * hs[i]) * k + push * 0.95 - vs[i] * 1.15 - hs[i] * 1.2) * dt;
    }
    for (let i = 0; i < n; i++) {
      hs[i] += vs[i] * dt;
      mean += hs[i];
    }
    mean /= n;
    for (let i = 0; i < n; i++) hs[i] -= mean;
    for (const s of this.swimmers) {
      const wants = lv >= s.a.least - 0.5 ? 1 : 0,
        rate = wants ? 1.5 : 1.25;
      s.here += (wants - s.here) * Math.min(1, rate * dt);
      const p = this.aim(s.a, smooth(0, 1, s.here), lv, this.t, s.x),
        ox = s.x,
        oy = s.y;
      const near = Math.min(1, dt * 5);
      s.x += (p.x - s.x) * near;
      s.y += (p.y - s.y) * near;
      s.vx += ((s.x - ox) / dt - s.vx) * Math.min(1, dt * 6);
      s.vy += ((s.y - oy) / dt - s.vy) * Math.min(1, dt * 5);
      if (Math.abs(s.vx) > 2.5) s.face += (Math.sign(s.vx) - s.face) * Math.min(1, dt * 5);
      s.beat += dt * s.a.beat * (0.55 + Math.min(1.1, Math.abs(s.vx) / 90));
    }
    // air is stirred in while the level moves; after that one bubble now and then
    this.owed += dt * (Math.min(34, Math.abs(rise) * 0.24) + 0.7);
    while (this.owed > 1) {
      this.owed--;
      const r = this.roll,
        busy = Math.abs(rise) > 12;
      const y = this.h - (lv / 100) * this.h;
      this.bubbles.push({
        x: busy ? this.w * r() ** 1.5 : this.w * mix(this.wide ? 0.55 : 0.4, 0.96, r()),
        y: busy ? mix(y + 20, Math.min(this.h, y + 190), r()) : this.h - this.bed() * 0.8,
        r: (1.6 + r() * r() * 5.5) * Math.max(0.75, this.u),
        age: 0,
        wob: r() * 6,
      });
    }
    for (const b of this.bubbles) {
      b.age += dt;
      b.y -= dt * (26 + b.r * 9) * Math.min(1, b.age * 3);
    }
    this.bubbles = this.bubbles.filter((b) => b.y - b.r > this.at(b.x) + 3);
  }

  /** The surface at x: the level, the waves on it, and the small swell that is always there. */
  private at(x: number, back = 0) {
    const f = Math.min(this.n - 1.001, Math.max(0, x / this.dx)),
      i = Math.floor(f),
      t = this.t,
      u = Math.max(0.7, this.u);
    const slosh = mix(this.hs[i], this.hs[Math.min(this.n - 1, i + 1)], f - i);
    if (back)
      return (
        this.top() -
        slosh * 0.55 -
        6 * u +
        u * (3.2 * Math.sin(x * 0.0105 - t * 0.9 + 2) + 1.7 * Math.sin(x * 0.024 + t * 1.1))
      );
    return (
      this.top() -
      slosh +
      u *
        (2.8 * Math.sin(x * 0.0125 + t * 1.05) +
          1.4 * Math.sin(x * 0.029 - t * 1.45 + 1) +
          0.6 * Math.sin(x * 0.063 + t * 2.1))
    );
  }
  private surface(c: C, back = 0) {
    c.moveTo(0, this.at(0, back));
    for (let x = 6; x <= this.w + 6; x += 6) c.lineTo(x, this.at(x, back));
  }

  draw(c: C) {
    const { w, h, t, u } = this,
      top = this.top(),
      old = this.from ?? 0,
      y0 = h * (1 - old / 100),
      down = this.from !== null && this.now < old,
      lv = this.level();
    c.clearRect(0, 0, w, h);
    const tint = this.from === null ? 0 : smooth(HOLD, HOLD + 0.5, t) * (1 - smooth(2.7, 4.6, t));
    // what the class lost: the wet band the water has just left, drying
    if (down && tint > 0.002) {
      c.beginPath();
      this.surface(c);
      c.lineTo(w, y0);
      c.lineTo(0, y0);
      c.closePath();
      const g = c.createLinearGradient(0, y0, 0, Math.max(y0 + 1, top));
      g.addColorStop(0, `rgb(232 104 88 / ${0.34 * tint})`);
      g.addColorStop(1, `rgb(232 104 88 / ${0.62 * tint})`);
      c.fillStyle = g;
      c.fill();
    }
    c.beginPath();
    this.surface(c, 1);
    c.lineTo(w + 6, h);
    c.lineTo(0, h);
    c.closePath();
    c.fillStyle = "rgb(140 208 232 / 0.36)";
    c.fill();
    c.save();
    c.beginPath();
    this.surface(c);
    c.lineTo(w + 6, h);
    c.lineTo(0, h);
    c.closePath();
    c.clip();
    // deeper water is darker at the bottom, by its own depth
    const deep = Math.min(1, lv / 90),
      g = c.createLinearGradient(0, top - 10, 0, h);
    g.addColorStop(0, "#4aa3c4");
    g.addColorStop(Math.min(0.5, 0.16 / Math.max(0.2, deep)), "#2f82ad");
    g.addColorStop(0.62, "#205f91");
    g.addColorStop(1, deep > 0.5 ? "#143a6c" : "#1b4d80");
    c.fillStyle = g;
    c.fillRect(0, top - 60, w, h);
    this.light(c, top);
    if (!down && tint > 0.002) {
      const b = c.createLinearGradient(0, top, 0, y0 + 26);
      b.addColorStop(0, `rgb(74 214 150 / ${0.74 * tint})`);
      b.addColorStop(0.8, `rgb(52 178 132 / ${0.62 * tint})`);
      b.addColorStop(1, "rgb(52 178 132 / 0)");
      c.fillStyle = b;
      c.fillRect(0, top - 60, w, Math.max(0, y0 + 26 - top + 60));
    }
    for (const s of this.swimmers) if (s.a.far) this.animal(c, s);
    this.garden(c, lv);
    for (const s of this.swimmers) if (!s.a.far) this.animal(c, s);
    for (const b of this.bubbles) {
      const x = b.x + Math.sin(b.age * 3 + b.wob) * 3;
      c.globalAlpha = Math.min(1, b.age * 4) * 0.8;
      c.strokeStyle = "rgb(226 247 255 / 0.75)";
      c.lineWidth = 1.2;
      c.fillStyle = "rgb(214 242 255 / 0.18)";
      c.beginPath();
      c.arc(x, b.y, b.r, 0, 7);
      c.fill();
      c.stroke();
      c.fillStyle = "rgb(255 255 255 / 0.8)";
      c.beginPath();
      c.arc(x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.22, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    this.quiet(c);
    // the light the surface holds just under itself
    c.beginPath();
    this.surface(c);
    c.lineWidth = 26 * u;
    c.strokeStyle = "rgb(190 240 252 / 0.13)";
    c.stroke();
    c.restore();
    c.beginPath();
    this.surface(c);
    c.lineWidth = 3;
    c.lineJoin = "round";
    c.strokeStyle = "rgb(236 252 255 / 0.92)";
    c.stroke();
    this.foam(c);
    if (this.from !== null) this.line(c, y0, smooth(HOLD + 0.1, HOLD + 0.7, t));
  }
  /** Shafts of light, slow, from above. */
  private light(c: C, top: number) {
    const { w, h, t } = this;
    c.save();
    c.globalCompositeOperation = "screen";
    for (let i = 0; i < 6; i++) {
      const x = w * (0.1 + i * 0.17) + Math.sin(t * 0.16 + i * 1.7) * 26,
        w0 = (30 + 18 * Math.sin(i * 2.1)) * this.u * 1.3,
        len = Math.min(h - top, (0.55 + 0.35 * Math.sin(i * 1.3 + 1) ** 2) * (h - top) + 60),
        a = 0.034 * (0.6 + 0.4 * Math.sin(t * 0.34 + i * 2));
      for (let j = 0; j < 5; j++) {
        const wide = w0 * (0.35 + j * 0.28);
        const g = c.createLinearGradient(0, top, 0, top + len);
        g.addColorStop(0, `rgb(178 232 248 / ${a})`);
        g.addColorStop(1, "rgb(178 232 248 / 0)");
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(x - wide * 0.4, top - 20);
        c.lineTo(x + wide * 0.6, top - 20);
        c.lineTo(x + wide * 1.5 - len * 0.22, top + len);
        c.lineTo(x - wide * 1.2 - len * 0.22, top + len);
        c.fill();
      }
    }
    c.restore();
  }
  private floor(x: number) {
    const b = this.bed();
    return this.h - b * (0.76 + 0.14 * Math.sin(x * 0.006 + 1.2) + 0.08 * Math.sin(x * 0.017));
  }
  /** The bed: sand, grass, coral, a star and a crab. */
  private garden(c: C, lv: number) {
    const { w, h, t, u, wide } = this,
      x0 = wide ? w * 0.5 : w * 0.46,
      sp = w - x0,
      room = (h * lv) / 100 - this.bed() * 0.6,
      up = (v: number) => Math.min(v * u, Math.max(8, room * 0.66));
    const sway = (x: number) =>
      Math.sin(t * 0.8 + x * 0.012) * 0.7 +
      (this.hs[Math.min(this.n - 1, Math.round(x / this.dx))] || 0) * 0.05;
    const plant = (x: number, d: (f: number) => void) => {
      c.save();
      c.translate(x, this.floor(x) + 6);
      d(sway(x));
      c.restore();
    };
    for (const [f, hh, col] of [
      [0.05, 104, "#1f6e74"],
      [0.09, 138, "#237a78"],
      [0.13, 92, "#1c6670"],
      [0.68, 118, "#1f6e74"],
      [0.72, 150, "#25807a"],
      [0.76, 100, "#1c6670"],
      [0.955, 128, "#237a78"],
      [0.985, 160, "#1f6e74"],
    ] as const)
      plant(x0 + sp * f, (s) => {
        const q = up(hh);
        blade(c, q, 6 * u, s * q * 0.12 + q * 0.05, col);
      });
    plant(x0 + sp * (wide ? 0.57 : 0.72), (s) => coral(c, up(104), "#b8587c", s));
    plant(x0 + sp * 0.36, (s) => coral(c, up(74), "#c97a55", s));
    const g = c.createLinearGradient(0, h - this.bed(), 0, h);
    g.addColorStop(0, "#4f7396");
    g.addColorStop(0.35, "#34567f");
    g.addColorStop(1, "#1d3560");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w + 12; x += 12) c.lineTo(x, this.floor(x));
    c.lineTo(w, h);
    c.fill();
    // light moving on the sand
    c.save();
    c.clip();
    c.strokeStyle = "rgb(190 232 246 / 0.17)";
    c.lineWidth = 2;
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      for (let x = 0; x <= w; x += 10) {
        const y =
          this.floor(x) +
          9 +
          j * 13 +
          4 * Math.sin(x * 0.03 + t * 0.7 + j * 2) +
          3 * Math.sin(x * 0.053 - t * 0.5);
        if (x) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
    }
    c.restore();
    const put = (x: number, dy: number, s: number, d: () => void) => {
      c.save();
      c.translate(x, this.floor(x) + dy * u);
      c.scale(s * u, s * u);
      d();
      c.restore();
    };
    put(x0 + sp * 0.24, wide ? 20 : 4, 0.72, () => star(c));
    // on a phone the words lie on the sand: in the shallowest water the crab makes room
    if (!wide && this.bed() < 60) c.globalAlpha = 1 - this.words.said * 0.8;
    const walk = Math.sin(t * 0.32 + 0.5);
    put(x0 + sp * (0.52 + 0.06 * walk), wide ? 5 : -8, 0.72, () =>
      crab(c, walk * 34, 0.55 + 0.45 * Math.sin(t * 1.7))
    );
    c.globalAlpha = 1;
  }
  private animal(c: C, s: Swimmer) {
    if (s.here < 0.004) return;
    const k = (s.a.size * this.u) / 100,
      name = s.a.kind;
    c.save();
    c.translate(s.x, s.y);
    if (name === "jelly") {
      c.rotate(Math.max(-0.4, Math.min(0.4, s.vx * 0.004)));
      c.scale(k, k);
      jelly(c, s.beat);
    } else {
      // it turns by narrowing, as a body does that swings round
      const f = Math.sign(s.face || 1) * Math.max(0.16, Math.abs(s.face)),
        tilt = Math.max(-0.45, Math.min(0.45, Math.atan2(s.vy, Math.max(24, Math.abs(s.vx)))));
      c.scale(f * k, k);
      c.rotate(tilt * 0.8);
      if (s.a.far) c.globalAlpha = name === "whale" ? 0.62 : 0.34;
      if (name === "turtle") turtle(c, s.beat);
      else if (name === "ray") ray(c, s.beat);
      else if (name === "whale") whale(c, s.beat);
      else fish(c, name, s.beat);
    }
    c.restore();
  }
  /** Darker, quieter water behind the words. */
  private quiet(c: C) {
    for (const [b, much] of [
      [this.words.num, 0.7],
      [this.words.say, this.words.said * 0.8],
      [this.words.was, 0.8 * smooth(HOLD + 0.1, HOLD + 0.7, this.t)],
    ] as const) {
      if (!b || much < 0.02) continue;
      c.globalAlpha = much;
      const x = b.x + b.w / 2,
        y = b.y + b.h / 2;
      c.save();
      c.translate(x, y);
      c.scale(b.w * 0.74, b.h * 1.05);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, "rgb(12 40 78 / 0.46)");
      g.addColorStop(0.6, "rgb(12 40 78 / 0.26)");
      g.addColorStop(1, "rgb(12 40 78 / 0)");
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    c.globalAlpha = 1;
  }
  /** White water where the surface is steep. */
  private foam(c: C) {
    c.strokeStyle = "#fff";
    c.lineCap = "round";
    for (let x = 6; x < this.w; x += 8) {
      const a = this.at(x),
        b = this.at(x + 8),
        steep = smooth(0.1, 0.34, Math.abs(b - a) / 8);
      if (steep < 0.02) continue;
      c.globalAlpha = steep * 0.85;
      c.lineWidth = 3 + steep * 4;
      c.beginPath();
      c.moveTo(x, a + 1);
      c.lineTo(x + 8, b + 1);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  /** The old level, side to side; it opens round the number and its words, and closes on the other side. */
  private line(c: C, y: number, show: number) {
    if (show <= 0) return;
    const { num, say, said } = this.words;
    const gaps = [
      { b: num, much: 1 },
      { b: say, much: smooth(0, 0.3, said) },
    ].map(({ b, much }) => {
      const over = Math.min(y - (b.y - 8), b.y + b.h + 8 - y),
        open = smooth(-6, 16, over) * much,
        mid = b.x + b.w / 2;
      return { open, a: mid - (b.w / 2 + 12) * open, z: mid + (b.w / 2 + 22) * open };
    });
    c.strokeStyle = `rgb(255 255 255 / ${0.88 * show})`;
    c.lineWidth = 3;
    c.lineCap = "round";
    const on = 11,
      gap = 10;
    for (let x = 5; x < this.w - 3; x += on + gap) {
      const e = Math.min(this.w - 4, x + on);
      if (gaps.some((g) => g.open > 0 && e > g.a && x < g.z)) continue;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(e, y);
      c.stroke();
    }
  }
}
