"use client";

// The right side of the first page: a student's work on the quiz's own board (its glass, its inks, its pen's width), with
// one honest mistake in it. Touch the wrong line and the lost sign is put right, and every line below follows, one after
// the other, until the answer stands. Touch a right line and it gets a tick. Left alone, it plays once by itself. Under
// reduced motion the corrected work simply stands there.
import { useCallback, useEffect, useRef, useState } from "react";
import { useStill } from "@/lib/painting/useStill";
import { BOX, INK, LEAD, type Stroke } from "./board-ink";
import { W } from "./words";
import s from "./open.module.css";

const WRONG = 1;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const soft = (v: number) => v * v * (3 - 2 * v);

/** When each thing happens, in seconds. The student writes, the tutor's ring goes round the slip, and it waits. */
const BEGIN = 0.5;
const WROTE = 2.6;
const RINGED = BEGIN + WROTE + 0.35;
const ALONE = RINGED + 5;
/** After the touch: the sign, then line by line what follows from it. [rubbed out, written] */
const SIGN = [0.28, 0.1];
const BELOW: Record<number, readonly [number, number]> = { 2: [1.15, 1.55], 3: [2.35, 2.75] };
const RUB = 0.34;
const DONE = 3.95;

/** The ring lies under the writing. It fades toward the glass in solid ink: see-through strokes would bead at each joint. */
const LAID = [...INK].sort((a, b) => Number(b.when === "ring") - Number(a.when === "ring"));
const faded = (left: number) =>
  `rgb(${[255, 157, 140].map((v, i) => [22, 28, 58][i] + (v - [22, 28, 58][i]) * left).join(" ")})`;

const length = (k: Stroke) => k.ink.length / 3;
/** The student's strokes with their moments: one after the other, each as long as it took, and a breath between lines. */
const FIRST = (() => {
  const mine = INK.filter((k) => k.when === "always" || k.when === "was");
  const all = mine.reduce((n, k, i) => n + length(k) + (k.row !== mine[i - 1]?.row ? 16 : 5), 0);
  let at = 0;
  return new Map(
    mine.map((k, i) => {
      at += k.row !== mine[i - 1]?.row ? 16 : 5;
      const from = BEGIN + (at / all) * WROTE;
      at += length(k);
      return [k, [from, (length(k) / all) * WROTE] as const];
    })
  );
})();

export default function Board({ onRight }: { onRight: () => void }) {
  const calm = useStill();
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [right, setRight] = useState(false);
  const [said, setSaid] = useState("");
  /** Moments on the board's own clock: when it was put right, when each line was ticked, when the ring was pointed to. */
  const when = useRef({
    fixed: Infinity,
    ticks: [Infinity, Infinity, Infinity, Infinity],
    look: -9,
  });
  const clock = useRef(0);
  const wake = useRef(() => {});

  const fix = useCallback(() => {
    const w = when.current;
    if (w.fixed < Infinity) return;
    // touched before the student had finished: the rest is there at once
    clock.current = Math.max(clock.current, RINGED);
    w.fixed = clock.current;
    w.ticks[3] = clock.current + DONE - 0.4;
    setRight(true);
    wake.current();
  }, []);

  const touch = (row: number) => {
    const w = when.current;
    const fixed = w.fixed < Infinity;
    if (row === WRONG && !fixed) {
      setSaid(W.board.fixed);
      return fix();
    }
    if (row > WRONG && !fixed) {
      // it follows from the slip above it, and the ring says so
      w.look = clock.current;
      setSaid(W.board.above);
    } else {
      if (w.ticks[row] === Infinity) w.ticks[row] = clock.current;
      setSaid(`${W.board.lines[row][fixed ? 1 : 0]}. ${W.board.good}`);
      onRight();
    }
    wake.current();
  };

  useEffect(() => {
    const el = canvas.current!;
    const c = el.getContext("2d");
    if (!c) return;
    const color = getComputedStyle(holder.current!);
    const inks = {
      student: color.getPropertyValue("--ink"),
      tutor: color.getPropertyValue("--ink-tutor"),
      tick: color.getPropertyValue("--ink-tick"),
    };
    let [raf, was, scale, left, top, dpr] = [0, 0, 1, 0, 0, 1];
    if (calm) {
      clock.current = 1e4;
      when.current.fixed = Math.min(when.current.fixed, 0);
      when.current.ticks[3] = 0;
      // said only once the page is up: the server cannot know it, and would leave the old words standing
      setRight(true);
    }

    /** One stroke as the quiz lays it: curves through the midpoints, each as wide as it was pressed. `to` is how much of
     *  it is written, `rubbed` how far the eraser has come over the board, from the left. */
    const lay = (k: Stroke, to: number, ink: string, wide: number, rubbed = -1e9, grow = 1) => {
      const n = length(k);
      const last = Math.min(n - 1, to * (n - 1));
      if (last <= 0) return;
      const mid = [(BOX[0] + BOX[2]) / 2, 0];
      if (grow !== 1) {
        let [x0, x1, y0, y1] = [9, -9, 9, -9];
        for (let i = 0; i < n; i++) {
          x0 = Math.min(x0, k.ink[i * 3]);
          x1 = Math.max(x1, k.ink[i * 3]);
          y0 = Math.min(y0, k.ink[i * 3 + 1]);
          y1 = Math.max(y1, k.ink[i * 3 + 1]);
        }
        mid[0] = (x0 + x1) / 2;
        mid[1] = (y0 + y1) / 2;
      }
      const at = (i: number, d: number) => mid[d] + (k.ink[i * 3 + d] - mid[d]) * grow;
      const X = (v: number) => left + (v - BOX[0]) * scale;
      const Y = (v: number) => top + (v - BOX[1]) * scale;
      c.strokeStyle = ink;
      c.lineCap = c.lineJoin = "round";
      let [fx, fy] = [at(0, 0), at(0, 1)];
      for (let i = 1; i <= Math.ceil(last); i++) {
        const part = Math.min(1, last - i + 1);
        const end = i >= n - 1;
        let tx = end ? at(i, 0) : (at(i, 0) + at(i + 1, 0)) / 2;
        let ty = end ? at(i, 1) : (at(i, 1) + at(i + 1, 1)) / 2;
        tx = fx + (tx - fx) * part;
        ty = fy + (ty - fy) * part;
        if (Math.max(fx, tx) > rubbed) {
          c.lineWidth = wide * (0.6 + 0.8 * k.ink[i * 3 + 2]);
          c.beginPath();
          c.moveTo(X(fx), Y(fy));
          if (part < 1) c.lineTo(X(tx), Y(ty));
          else c.quadraticCurveTo(X(at(i, 0)), Y(at(i, 1)), X(tx), Y(ty));
          c.stroke();
        }
        [fx, fy] = [tx, ty];
      }
    };

    const draw = () => {
      const t = clock.current;
      const { fixed, ticks, look } = when.current;
      const since = t - fixed;
      const wide = Math.max(2.1, scale * 0.066);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, el.width, el.height);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const k of LAID) {
        if (k.when === "ring") {
          const round = clamp((t - RINGED + 0.75) / 0.75);
          const gone = clamp((since - 0.15) / 0.4);
          if (gone >= 1) continue;
          const beat = ((t - RINGED) % 2.3) / 1.25;
          if (t > RINGED + 0.3 && beat < 1 && since < 0)
            lay(
              k,
              1,
              faded((1 - beat) ** 1.3 * 0.85),
              wide * (1.5 - beat),
              undefined,
              1 + beat * (2 - beat) * 0.36
            );
          // pointed to from a line below, it swells once
          const swell = Math.exp(-(t - look) * 3.2) * Math.sin(clamp((t - look) / 0.9) * Math.PI);
          lay(
            k,
            soft(round),
            faded(1 - soft(gone)),
            wide,
            undefined,
            1 + Math.max(0, swell) * 0.16
          );
        } else if (k.when === "minus")
          lay(k, soft(clamp((since - SIGN[1]) / 0.3)), inks.tutor, wide * 1.35);
        else if (k.when === "tick")
          lay(k, soft(clamp((t - ticks[k.row]) / 0.42)), inks.tick, wide * 1.15);
        else if (k.when === "is")
          lay(k, clamp((since - BELOW[k.row][1]) / 0.55), inks.student, wide);
        else {
          const [from, long] = FIRST.get(k)!;
          const rub = k.row === WRONG ? SIGN[0] : BELOW[k.row]?.[0];
          const over = k.when === "was" ? (since - rub) / RUB : -1;
          const low = k.row === WRONG ? 4 : 2;
          if (over < 1)
            lay(
              k,
              clamp((t - from) / long),
              inks.student,
              wide,
              over > 0 ? low + over * 3.6 : undefined
            );
        }
      }
    };
    const busy = () => {
      const { fixed, ticks } = when.current;
      const t = clock.current;
      return t < fixed + DONE + 0.3 || ticks.some((x) => x < Infinity && t < x + 0.6);
    };
    const step = (now: number) => {
      // a page that was out of sight goes on where it was
      clock.current += was ? Math.min(0.1, (now - was) / 1000) : 0;
      was = now;
      if (clock.current > ALONE) fix();
      draw();
      raf = busy() && !calm ? requestAnimationFrame(step) : 0;
      if (!raf) was = 0;
    };
    wake.current = () => {
      if (calm) {
        when.current.ticks = when.current.ticks.map((x) => (x < Infinity ? 0 : x));
        draw();
      } else if (!raf) raf = requestAnimationFrame(step);
    };
    const size = () => {
      const box = el.getBoundingClientRect();
      dpr = Math.min(3, devicePixelRatio || 1);
      el.width = Math.round(box.width * dpr);
      el.height = Math.round(box.height * dpr);
      const [w, h] = [BOX[2] - BOX[0], BOX[3] - BOX[1]];
      scale = Math.min((box.width * 0.88) / w, (box.height * 0.86) / h, 92);
      left = (box.width - w * scale) / 2;
      top = (box.height - h * scale) / 2;
      const rows = holder.current!.style;
      rows.setProperty("--row", `${LEAD * scale}px`);
      rows.setProperty("--first", `${top + (-BOX[1] - 0.46 - LEAD / 2) * scale}px`);
      draw();
    };
    size();
    wake.current();
    const watch = new ResizeObserver(size);
    watch.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      raf = 0;
      watch.disconnect();
      wake.current = () => {};
    };
  }, [calm, fix]);

  const now = right ? 1 : 0;
  return (
    <div ref={holder} className={s.board} role="group" aria-label={W.board.name[now]}>
      <canvas ref={canvas} aria-hidden="true" />
      {W.board.lines.map((line, row) => (
        <button
          key={row}
          type="button"
          style={{ top: `calc(var(--first) + var(--row) * ${row})` }}
          aria-label={row === WRONG && !now ? `${line[0]}. ${W.board.slip}` : line[now]}
          onClick={() => touch(row)}
        />
      ))}
      <p className={s.sr} role="status">
        {said}
      </p>
    </div>
  );
}
