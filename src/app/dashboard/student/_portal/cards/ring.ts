// The cards of one domain standing in a ring, and one of them seen close: how they move, and how a finger, a mouse
// and the keys turn them. The engine (engine.ts) draws; SkillCards.tsx puts the words round them.
import { behind } from "@/lib/flight/hold";
import { createCards, type CardEngine } from "./engine";

export type RingCard = { id: string; level: number };

export interface Ring {
  /** Shows these cards with the one at `at` in front. `enter` swings them in. */
  show(cards: RingCard[], at: number, enter: boolean): void;
  /** Turns one card to the left (-1) or the right (1). */
  step(way: number): void;
  /** Brings one card close, to be turned by hand; null puts it back. */
  close(card: RingCard | null): void;
  dispose(): void;
}

const TAU = Math.PI * 2;
const mod = (a: number, n: number) => ((a % n) + n) % n;
const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const ease = (x: number) => 1 - (1 - clamp(x)) ** 4;

/** How far away the ring is seen from, in card heights. */
const FAR = 4.2;

export async function startRing({
  host,
  stage,
  near,
  still,
  onFront,
  onPick,
  onLost,
}: {
  /** The canvas fills this. */
  host: HTMLElement;
  /** Where the ring stands, and where a card seen close does. */
  stage: () => HTMLElement | null;
  near: () => HTMLElement | null;
  still: boolean;
  /** The card now in front. */
  onFront: (index: number) => void;
  /** The front card was pressed. */
  onPick: (index: number) => void;
  /** The device took the drawing away, as a phone does to a page left behind: nothing here can draw again. */
  onLost: () => void;
}): Promise<Ring> {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y";
  let awake = 0;
  const wake = () => {
    awake = performance.now();
  };
  const cardsEngine: CardEngine = await createCards(canvas, {
    keep: window.innerWidth < 820 ? 20 : 34,
    onReady: wake,
  });
  host.append(canvas);

  let cards: RingCard[] = [];
  let pos = 0;
  let speed = 0;
  let target = 0;
  let enter = 1;
  let drag: {
    x: number;
    y: number;
    pos: number;
    yaw: number;
    pitch: number;
    moved: boolean;
  } | null = null;
  let trail: [number, number][] = [];
  let close: RingCard | null = null;
  let closeAt = 0;
  const spin = { yaw: 0, pitch: 0, speed: 0 };
  const tilt = [0, 0];
  const tiltTo = [0, 0];
  let sharp = Math.min(window.devicePixelRatio || 1, 2);
  let slow = 0;
  let pace = 12;
  let seen: { index: number; x: number; y: number; w: number; h: number }[] = [];
  let told = -1;

  /** An element's middle and size, from the canvas's own corner. */
  const place = (el: HTMLElement | null) => {
    const all = host.getBoundingClientRect();
    const r = el?.getBoundingClientRect() ?? all;
    return {
      x: r.left - all.left + r.width / 2,
      y: r.top - all.top + r.height / 2,
      w: r.width,
      h: r.height,
    };
  };
  const narrow = () => host.clientWidth < 820;
  const size = () => {
    const at = place(stage());
    return {
      ...at,
      s: narrow() ? Math.min(at.h * 0.96, at.w * 0.96) : Math.min(at.h * 0.96, at.w / 2.2),
    };
  };
  const front = () => mod(Math.round(target), Math.max(1, cards.length));
  const tell = () => {
    if (!cards.length || front() === told) return;
    told = front();
    onFront(told);
  };
  const go = (to: number) => {
    target = to;
    if (still) pos = to;
    tell();
    wake();
  };

  function drawRing(time: number) {
    const n = cards.length;
    if (!n) return;
    const at = size();
    const R = Math.max(1.34, 0.52 / Math.sin(Math.PI / n));
    const e = ease(enter);
    const spread = narrow() ? 0.63 : 0.92;
    const list = cards
      .map((card, index) => {
        const a = mod(((index - pos) / n) * TAU + Math.PI, TAU) - Math.PI + (1 - e) * 1.1;
        const z = R * (1 - Math.cos(a));
        const q = FAR / (FAR + z);
        return {
          card,
          index,
          a,
          z,
          q,
          x: at.x + R * Math.sin(a) * q * at.s * spread,
          y: at.y - z * 0.115 * at.s * q + (1 - e) * 60,
        };
      })
      .sort((p, q) => q.z - p.z);
    for (const c of list) {
      const lean = Math.max(0, 1 - (Math.abs(c.a) * n) / TAU);
      const back = c.z / (2 * R);
      const wide = at.s * c.q * 0.714 * Math.abs(Math.cos(c.a));
      // on a computer the domains' names stand at the left: a card going under them fades out first
      const clear = narrow() ? 1 : clamp((c.x - wide / 2 - at.x + at.w / 2 + at.s * 0.12) / 24);
      if (!clear) continue;
      cardsEngine.card(
        c.card.id,
        c.card.level,
        {
          x: c.x * sharp,
          y: c.y * sharp,
          h: at.s * sharp * c.q,
          yaw: c.a + lean * tilt[0] * 0.5,
          pitch: -0.05 - lean * tilt[1] * 0.35,
          dim: (1 - 0.72 * back ** 0.7) * e,
        },
        time
      );
    }
    seen = list.map((c) => ({
      index: c.index,
      x: c.x,
      y: c.y,
      w: at.s * c.q * 0.714 * Math.max(0.2, Math.abs(Math.cos(c.a))),
      h: at.s * c.q,
    }));
  }

  function drawClose(card: RingCard, now: number, time: number) {
    const at = place(near());
    const s = Math.min(at.h * 0.96, (at.w * 0.94) / 0.714);
    const come = ease((now - closeAt) / 420);
    cardsEngine.card(
      card.id,
      card.level,
      {
        x: at.x * sharp,
        y: at.y * sharp,
        h: s * sharp * (0.9 + 0.1 * come),
        yaw: spin.yaw + tilt[0] * 0.55 + 0.1,
        pitch: spin.pitch - tilt[1] * 0.3 - 0.04,
        dim: ease((now - closeAt) / 260),
      },
      time
    );
  }

  /** Moves everything on by `dt` seconds. */
  function move(dt: number) {
    if (enter < 1) {
      enter = still ? 1 : Math.min(1, enter + dt / 0.7);
      wake();
    }
    if (!drag && !close) {
      const d = target - pos;
      if (Math.abs(d) > 1e-4 || Math.abs(speed) > 1e-3) {
        speed += (d * 150 - speed * 21) * dt;
        pos += speed * dt;
        wake();
      }
    }
    for (const i of [0, 1]) {
      const d = tiltTo[i] - tilt[i];
      tilt[i] += d * Math.min(1, dt * 9);
      if (Math.abs(d) > 0.002) wake();
    }
    if (close && !drag) {
      // let go, it turns on by itself and comes to rest on its nearer side
      spin.yaw += spin.speed * dt;
      spin.speed *= Math.exp(-dt * 2.6);
      const rest = Math.round(spin.yaw / Math.PI) * Math.PI;
      if (Math.abs(spin.speed) < 2.2) spin.yaw += (rest - spin.yaw) * Math.min(1, dt * 5);
      spin.pitch *= Math.exp(-dt * 5);
      if (Math.abs(spin.yaw - rest) > 0.002) wake();
    }
  }

  let last = 0;
  let drawn = 0;
  let turn = 0;
  function frame(now: number) {
    turn = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    // a quiz started from here lies over it
    if (document.hidden || behind("cover")) return;
    move(dt);
    // at rest it only shimmers, at half the pace; held still, it is not drawn again
    if (now - awake > 1200 && (still || now - drawn < 40)) return;
    drawn = now;
    const r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    cardsEngine.begin(Math.round(r.width * sharp), Math.round(r.height * sharp));
    const time = still ? 3 : now / 1000;
    if (close) drawClose(close, now, time);
    else drawRing(time);
    // a computer that cannot keep up gets fewer pixels, never a stutter
    pace = pace * 0.92 + dt * 1000 * 0.08;
    if (now - awake < 900 && pace > 24 && sharp > 1 && ++slow > 24) {
      sharp = Math.max(1, sharp * 0.82);
      slow = 0;
    }
  }

  const off = new AbortController();
  const on = <K extends keyof HTMLElementEventMap>(
    type: K,
    fn: (e: HTMLElementEventMap[K]) => void,
    passive = true
  ) => canvas.addEventListener(type, fn, { signal: off.signal, passive });

  canvas.addEventListener("webglcontextlost", onLost, { signal: off.signal });
  on("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    trail = [[e.timeStamp, e.clientX]];
    drag = { x: e.clientX, y: e.clientY, pos, yaw: spin.yaw, pitch: spin.pitch, moved: false };
    speed = 0;
  });
  on("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    const mouse = e.pointerType === "mouse" && !still;
    tiltTo[0] = mouse ? (e.clientX - r.left) / r.width - 0.5 : 0;
    tiltTo[1] = mouse ? (e.clientY - r.top) / r.height - 0.5 : 0;
    wake();
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (Math.abs(dx) > 5) drag.moved = true;
    trail.push([e.timeStamp, e.clientX]);
    if (trail.length > 6) trail.shift();
    if (close) {
      spin.yaw = drag.yaw + dx * 0.011;
      spin.pitch = clamp(drag.pitch - dy * 0.005, -0.5, 0.5);
    } else pos = drag.pos - dx / (size().s * 0.78);
  });
  on("pointerup", (e) => {
    if (!drag) return;
    const { moved } = drag;
    const [t0, x0] = trail[0];
    const v = ((e.clientX - x0) / Math.max(16, e.timeStamp - t0)) * 1000;
    drag = null;
    if (close) {
      spin.speed = still ? 0 : clamp(v * 0.011, -14, 14);
      return;
    }
    if (moved) {
      speed = -v / (size().s * 0.78);
      go(Math.round(pos + speed * 0.19));
      return;
    }
    const r = canvas.getBoundingClientRect();
    const hit = [...seen]
      .reverse()
      .find(
        (c) =>
          Math.abs(e.clientX - r.left - c.x) < c.w / 2 &&
          Math.abs(e.clientY - r.top - c.y) < c.h / 2
      );
    if (!hit) return;
    const n = cards.length;
    const away = mod(hit.index - Math.round(target) + n / 2, n) - n / 2;
    if (Math.abs(away) < 0.5) onPick(hit.index);
    else go(Math.round(target) + Math.round(away));
  });
  // the page took the finger to scroll
  on("pointercancel", () => {
    drag = null;
    go(Math.round(pos));
  });
  on("pointerleave", () => {
    tiltTo[0] = tiltTo[1] = 0;
  });
  let wheel = 0;
  on(
    "wheel",
    (e) => {
      if (close || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      pos += e.deltaX / 420;
      speed = 0;
      target = pos;
      window.clearTimeout(wheel);
      wheel = window.setTimeout(() => go(Math.round(pos)), 90);
      wake();
    },
    false
  );
  const sized = new ResizeObserver(wake);
  sized.observe(host);
  turn = requestAnimationFrame(frame);

  return {
    show(next, at, swing) {
      cards = next;
      if (swing) {
        pos = target = at;
        speed = 0;
        enter = still ? 1 : 0;
        cardsEngine.forget();
        // the nearest first
        const n = next.length;
        [...next.keys()]
          .sort(
            (a, b) =>
              Math.min(mod(a - at, n), mod(at - a, n)) - Math.min(mod(b - at, n), mod(at - b, n))
          )
          .forEach((i) => void cardsEngine.want(next[i].id, next[i].level));
      }
      told = front();
      wake();
    },
    step: (way) => go(Math.round(target) + way),
    close(card) {
      close = card;
      closeAt = performance.now();
      Object.assign(spin, { yaw: 0, pitch: 0, speed: 0 });
      if (card) void cardsEngine.want(card.id, card.level, true, true);
      wake();
    },
    dispose() {
      cancelAnimationFrame(turn);
      window.clearTimeout(wheel);
      off.abort();
      sized.disconnect();
      cardsEngine.dispose();
      canvas.remove();
    },
  };
}
