"use client";
// Did it work: the class's percent as a water level. It stands where the class was, moves to where the class is
// now, and the old level stays as a line. The deeper the water, the more lives in it. Never a student's name.
import { useLayoutEffect, useRef } from "react";
import { useCalm } from "../../_portal/useCalm";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { Sea, type Box } from "./sea";
import m from "./mock.module.css";

const SAY = 2, SETTLED = 9;
const out = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 4;

export function Level({ before, now, up, of }: { before: number | null; now: number; up?: number; of: number }) {
  const box = useRef<HTMLElement>(null);
  const still = useCalm();
  useLayoutEffect(() => {
    const el = box.current!, canvas = el.querySelector("canvas")!, c = canvas.getContext("2d")!;
    const q = (k: string) => el.querySelector<HTMLElement>(`[data-k="${k}"]`)!;
    const num = q("num"), say = q("say"), was = q("was");
    let sea: Sea, W = 0, H = 0;
    const place = (t: number) => {
      const y = sea.top(t), y0 = H * (1 - (before ?? 0) / 100), under = Math.max(before ?? 0, now) > 72, down = before !== null && now < before;
      // it rides the water while that is stirred
      const lift = sea.lift({ x: num.offsetLeft, y: 0, w: num.offsetWidth, h: 0 }), ny = under ? y + 24 - lift * 0.4 : y - num.offsetHeight - 14 - Math.max(0, lift);
      num.style.transform = `translateY(${ny}px)`;
      const lv = sea.level(t), old = before ?? 0;
      num.firstChild!.nodeValue = String(Math.round(now >= old ? Math.min(now, lv) : Math.max(now, lv)));
      const s = out((t - SAY) / 0.7);
      say.style.opacity = String(s); say.style.transform = `translateY(${(1 - s) * 10}px)`;
      const w = out((t - 0.5) / 0.6); was.style.opacity = before === null ? "0" : String(w);
      // on the side of the line the water is not on: under it once the class has risen, over it once it has dropped
      was.style.transform = `translateY(${down ? y0 - was.offsetHeight - 10 : y0 + 10}px)`;
      const of = (e: HTMLElement, top: number): Box => ({ x: e.offsetLeft, y: top, w: e.offsetWidth, h: e.offsetHeight });
      sea.setWords({ num: of(num, ny), say: of(say, say.offsetTop), was: before === null ? null : of(was, down ? y0 - was.offsetHeight - 10 : y0 + 10), said: Math.max(0, s) });
    };
    const draw = (t: number) => { sea.to(t); place(t); const d = canvas.width / W; c.setTransform(d, 0, 0, d, 0, 0); sea.draw(c); };
    const make = (t: number) => {
      W = el.clientWidth; H = el.clientHeight;
      const d = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
      const b = (e: HTMLElement): Box => ({ x: e.offsetLeft, y: 0, w: e.offsetWidth, h: e.offsetHeight });
      const y0 = H * (1 - (before ?? 0) / 100), under = Math.max(before ?? 0, now) > 72;
      sea = new Sea(W, H, before, now, { num: { ...b(num), y: under ? y0 + 24 : y0 - num.offsetHeight }, say: { ...b(say), y: say.offsetTop }, was: before === null ? null : { ...b(was), y: now < before ? 0 : y0 + 10 }, said: 0 });
      place(0);
      draw(t);
    };
    const film = new URLSearchParams(location.search).get("film") !== null;
    let raf = 0, at = still ? SETTLED : 0;
    make(at);
    const see = new ResizeObserver(() => { if (el.clientWidth !== W || el.clientHeight !== H) make(at); });
    see.observe(el);
    if (film) (window as unknown as { seek: typeof draw }).seek = draw;
    else if (!still) {
      let last = performance.now();
      // it waits while nobody sees it
      const run = (n: number) => { at += Math.min(0.05, (n - last) / 1000); last = n; draw(at); raf = requestAnimationFrame(run); };
      raf = requestAnimationFrame(run);
    }
    return () => { cancelAnimationFrame(raf); see.disconnect(); };
  }, [before, now, still]);
  return (
    <section ref={box} className={`${lib.glass} ${m.level}`} aria-label={`${now}% right now${before === null ? "" : `, ${before}% before`}`}>
      <canvas aria-hidden="true" />
      <p data-k="was" className={m.was}>{before}% before</p>
      <p data-k="num" className={m.num}>{now}<span>%</span><em>right</em></p>
      <p data-k="say" className={m.say}>
        {up === undefined ? <><b>{of}</b> students finished</> : <><b>{up}</b> of {of} students improved</>}
      </p>
    </section>
  );
}
