"use client";
// How the class did, as water: its percent right is the level. It stands where the class was, moves once to
// where the class is now, and the old level stays as a line. The deeper the water, the more lives in it. The
// numbers are text; the sea is only drawn. Counts and the class's own percent, never a student's name.
import { useLayoutEffect, useRef } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import type { ClassMove } from "@/lib/school/practice-rules";
import { useCalm } from "../useCalm";
import { ARRIVED, HOLD, Sea } from "./sea";
import { numberAt, wasAt, type Panel } from "./words";
import m from "./sea.module.css";

const SAY = 2;
/** By now the water is quiet and its color is its own again. */
const SETTLED = 9;
const out = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 4;

export function ClassSea({
  move,
  size,
  settled,
  onSettled,
}: {
  move: ClassMove;
  /** How many are in the class: a percent of few answers says that it is of few. */
  size: number;
  /** It has been seen already: it opens where it ended. */
  settled: boolean;
  onSettled: () => void;
}) {
  const { before, now, up, of } = move;
  const compared = before !== null;
  const box = useRef<HTMLElement>(null);
  const calm = useCalm();
  // read once as it opens: being seen must not start it again
  const seen = useRef(settled);
  const told = useRef(onSettled);
  const latest = useRef(move);
  /** How far in it is: numbers that change on the way never start it again. */
  const at = useRef(0);
  const changed = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    told.current = onSettled;
    latest.current = move;
  });
  useLayoutEffect(() => {
    const el = box.current!;
    const canvas = el.querySelector("canvas")!;
    const c = canvas.getContext("2d");
    const part = (k: string) => el.querySelector<HTMLElement>(`[data-k="${k}"]`)!;
    const [num, say, was] = [part("num"), part("say"), part("was")];
    let sea: Sea;
    let panel: Panel;
    let wasY = 0;
    let [w, h] = [0, 0];
    let sharp = Math.min(2, window.devicePixelRatio || 1);

    const place = (t: number) => {
      const { now, before } = latest.current;
      const old = before ?? 0;
      const lift = sea.lift({ ...panel.num, y: 0 });
      const y = numberAt(panel, sea.top(t), (t - HOLD) / (ARRIVED - HOLD), lift);
      const level = sea.level(t);
      num.style.transform = `translateY(${y}px)`;
      num.firstChild!.nodeValue = String(
        t >= ARRIVED + 1
          ? now
          : Math.round(now >= old ? Math.min(now, level) : Math.max(now, level))
      );
      const said = out((t - SAY) / 0.7);
      say.style.opacity = String(said);
      say.style.transform = `translateY(${(1 - said) * 10}px)`;
      was.style.opacity = String(out((t - 0.5) / 0.6));
      was.style.transform = `translateY(${wasY}px)`;
      sea.setWords({
        num: { ...panel.num, y },
        say: panel.say,
        was: compared ? { ...panel.was, y: wasY } : null,
        said,
      });
    };
    const draw = (t: number) => {
      // the animals keep off the words as they stand at each moment, also when it opens where it ended
      while (sea.t < t - 0.1) {
        sea.to(sea.t + 0.1);
        place(sea.t);
      }
      sea.to(t);
      place(t);
      if (!c) return;
      c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      sea.draw(c);
    };
    const paper = () => {
      canvas.width = Math.round(w * sharp);
      canvas.height = Math.round(h * sharp);
    };
    /** The words as they are now, and where they stand. */
    const measure = () => {
      const { now, before } = latest.current;
      [w, h] = [el.clientWidth, el.clientHeight];
      const size = (e: HTMLElement) => ({ x: e.offsetLeft, w: e.offsetWidth, h: e.offsetHeight });
      num.firstChild!.nodeValue = String(now);
      panel = {
        h,
        from: before,
        now,
        num: size(num),
        was: size(was),
        say: { ...size(say), y: say.offsetTop },
      };
      wasY = wasAt(panel);
    };
    const make = (t: number) => {
      const { now, before } = latest.current;
      measure();
      paper();
      const y = numberAt(panel, h * (1 - (before ?? 0) / 100), 0);
      sea = new Sea(w, h, before, now, {
        num: { ...panel.num, y },
        say: panel.say,
        was: compared ? { ...panel.was, y: wasY } : null,
        said: 0,
      });
      draw(t);
    };

    const still = calm;
    if (still || seen.current) at.current = SETTLED;
    const again = () => make(Math.min(SETTLED, at.current));
    again();
    changed.current = () => {
      if (still || el.clientWidth !== w || el.clientHeight !== h) return again();
      measure();
      sea.shift(latest.current.before, latest.current.now);
    };
    el.dataset.on = "";
    const resized = new ResizeObserver(() => {
      if (el.clientWidth !== w || el.clientHeight !== h) again();
    });
    resized.observe(el);
    if (still) {
      told.current();
      return () => resized.disconnect();
    }

    let raf = 0;
    let last = 0;
    let slow = 0;
    const run = (n: number) => {
      at.current += Math.min(0.05, last ? (n - last) / 1000 : 0);
      last = n;
      const began = performance.now();
      draw(at.current);
      // a slow computer gets fewer dots, never fewer frames
      slow = performance.now() - began > 11 ? slow + 1 : 0;
      if (slow > 12 && sharp > 1) {
        sharp = 1;
        paper();
      }
      if (at.current >= SETTLED && !seen.current) {
        seen.current = true;
        told.current();
      }
      raf = requestAnimationFrame(run);
    };
    // it is drawn only while it is on the screen
    let shown = false;
    const go = () => {
      const want = shown && document.visibilityState === "visible";
      cancelAnimationFrame(raf);
      last = 0;
      if (want) raf = requestAnimationFrame(run);
    };
    const watched = new IntersectionObserver(([e]) => {
      shown = e.isIntersecting;
      go();
    });
    watched.observe(el);
    document.addEventListener("visibilitychange", go);
    return () => {
      cancelAnimationFrame(raf);
      resized.disconnect();
      watched.disconnect();
      document.removeEventListener("visibilitychange", go);
    };
  }, [compared, calm]);
  const drawn = useRef(false);
  useLayoutEffect(() => {
    if (drawn.current) changed.current?.();
    drawn.current = true;
  }, [before, now, up, of]);
  return (
    <section ref={box} className={`${lib.glass} ${m.sea}`} aria-label="How the class did">
      <canvas aria-hidden="true" />
      <p className={m.said}>
        {now}% right{before === null ? "" : `, ${before}% before`}
      </p>
      <p data-k="was" className={m.was} aria-hidden="true">
        {before === null ? null : `${before}% before`}
      </p>
      <p data-k="num" className={m.num} data-full={now === 100 || undefined} aria-hidden="true">
        {now}
        <span>%</span>
        <em>right</em>
      </p>
      <p data-k="say" className={m.say}>
        {up === null ? (
          <>
            <b>{of}</b> of {size} answered
          </>
        ) : (
          <>
            <b>{up}</b> of {of} students improved
          </>
        )}
      </p>
    </section>
  );
}
