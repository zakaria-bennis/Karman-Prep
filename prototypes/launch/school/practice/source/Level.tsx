"use client";
// Did it work: the class's percent as a water level. It stands where the class was, rises (or falls) to where
// the class is now, and the line of before stays behind. Counts and the class's percent only, never a name.
import { useLayoutEffect, useRef } from "react";
import { useCalm } from "../../_portal/useCalm";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import m from "./mock.module.css";

const HOLD = 0.35, MOVE = 1.6, SAY = 1.7, END = 3;
/** cubic-bezier(0.65, 0, 0.35, 1): something already on the screen, moving. */
function inOut(x: number) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const at = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (at(0.65, 0.35, mid) < x) lo = mid; else hi = mid; }
  return at(0, 1, (lo + hi) / 2);
}
const out = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 4;

export function Level({ before, now, up, of }: { before: number | null; now: number; up?: number; of: number }) {
  const box = useRef<HTMLElement>(null);
  const still = useCalm();
  useLayoutEffect(() => {
    const el = box.current!;
    const q = (k: string) => el.querySelector<HTMLElement & SVGPathElement>(`[data-k="${k}"]`)!;
    const from = before ?? 0;
    const down = now < from;
    let W = 0, H = 0, last = END;
    const draw = (t: number) => {
      last = t;
      const p = inOut((t - HOLD) / MOVE);
      const lv = from + (now - from) * p;
      const y = H * (1 - lv / 100), y0 = H * (1 - from / 100);
      // the surface is stirred by the move and is flat again at the end
      const stir = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - HOLD) / (END - HOLD)))) ** 1.5 * Math.min(13, W / 60);
      const rest = Math.min(5, W / 160);
      const surface = (shift: number, k: number) => {
        let d = `M0 ${H} `;
        for (let i = 0; i <= 48; i++) {
          const x = (i / 48) * W;
          const w = Math.sin((x / W) * Math.PI * 2 * k + t * 3.4 + shift) + 0.5 * Math.sin((x / W) * Math.PI * 2 * (k + 1.3) - t * 2.6 + shift);
          const calm = Math.sin((x / W) * Math.PI * 2 * k * 0.8 + shift);
          d += `L${x.toFixed(1)} ${(y + w * stir * 0.66 + calm * rest).toFixed(2)} `;
        }
        return `${d}L${W} ${H}Z`;
      };
      q("back").setAttribute("d", surface(2.1, 1.2));
      const top = surface(0, 1.6);
      q("water").setAttribute("d", top);
      q("shine").setAttribute("d", top.replace(/^M0 \S+ L/, "M").replace(/L\S+ \S+Z$/, ""));
      const svg = el.querySelector("svg")!;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      // what was gained lies above the old line, what was lost is the empty band under it
      const band = q("band");
      const lip = down ? y0 : Math.min(y0, y - 16);
      band.setAttribute("y", String(lip));
      band.setAttribute("height", String(down ? Math.max(0, y - y0 + 8) : y0 - lip));
      const line = q("line");
      line.style.transform = `translateY(${y0}px)`;
      line.style.opacity = String(before === null ? 0 : Math.min(1, p * 5));
      const num = q("num");
      const tall = num.offsetHeight;
      // on the surface, or just under it when there is no room above
      const under = Math.max(from, now) > 72;
      num.style.transform = `translateY(${under ? y + 18 : y - tall - 10}px)`;
      num.firstChild!.nodeValue = String(Math.round(lv));
      // the old line never runs through the number: it starts beside it
      line.style.left = under || down ? `${num.offsetLeft + num.offsetWidth + 24}px` : "0";
      const say = q("say");
      const s = out((t - SAY) / 0.6);
      say.style.opacity = String(s);
      say.style.transform = `translateY(${(1 - s) * 10}px)`;
    };
    const size = () => { W = el.clientWidth; H = el.clientHeight; draw(last); };
    const film = new URLSearchParams(location.search).get("open") === "film";
    size();
    const see = new ResizeObserver(size);
    see.observe(el);
    let raf = 0;
    if (film) { draw(0); (window as unknown as { seek: typeof draw }).seek = draw; }
    else if (still) draw(END);
    else {
      const t0 = performance.now();
      const run = () => { const t = (performance.now() - t0) / 1000; draw(Math.min(END, t)); if (t < END) raf = requestAnimationFrame(run); };
      run();
    }
    return () => { cancelAnimationFrame(raf); see.disconnect(); };
  }, [before, now, still]);
  const down = before !== null && now < before;
  return (
    <section ref={box} className={`${lib.glass} ${m.level}`} aria-label={`${now}% right now${before === null ? "" : `, ${before}% before`}`}>
      <svg aria-hidden="true" preserveAspectRatio="none">
        <defs>
          <linearGradient id="deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a86ad" /><stop offset="0.45" stopColor="#1f5a87" /><stop offset="1" stopColor="#12305c" /></linearGradient>
          <linearGradient id="won" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4cc59a" /><stop offset="1" stopColor="#23796f" /></linearGradient>
          <linearGradient id="lost" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e2705f" stopOpacity="0.5" /><stop offset="1" stopColor="#e2705f" stopOpacity="0.16" /></linearGradient>
          <clipPath id="wet"><path data-k="water" /></clipPath>
        </defs>
        {down && <rect data-k="band" width="100%" fill="url(#lost)" />}
        <path data-k="back" fill="#9fdcf0" opacity="0.4" />
        <g clipPath="url(#wet)">
          <rect width="100%" height="100%" fill="url(#deep)" />
          {!down && <rect data-k="band" width="100%" fill={before === null ? "none" : "url(#won)"} />}
        </g>
        <path data-k="shine" fill="none" stroke="#e9fbff" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
      </svg>
      <p data-k="line" className={m.was} data-down={down || undefined}><span>{before}% before</span></p>
      <p data-k="num" className={m.num}>{now}<span>%</span><em>right</em></p>
      <p data-k="say" className={m.say}>
        {up === undefined ? <><b>{of}</b> students finished</> : <><b>{up}</b> of {of} students went up</>}
      </p>
    </section>
  );
}
