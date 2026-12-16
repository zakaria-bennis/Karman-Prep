"use client";

// Lab (2026-12-16, the founder picked "B, the number" from prototypes/first-screen-2026-12-09): the home
// page's opening when ?bg=descent is on (lab-bg.ts). The screen opens as one solid color with +280 cut out of
// it, and the endless descent falls away inside the digits. Then we fly through the 0 into the world, and the
// offer arrives low on the left. Without the lab switch this draws nothing and the opening is unchanged.
//
// It plays once a visit. Reduced motion, the footer's "Hold the painting still", a visit that has seen it,
// or any scroll or key press goes straight to the end.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { RUSH_EVENT, type Rush } from "@/components/descent/Descent";
import { useLabBackground } from "../lab-bg";
import { motionPaused } from "../live/motion";
import styles from "./numberOpening.module.css";

const SEEN = "karman:number-seen";
/** When each part arrives, in ms. */
const AT = { lead: 400, tail: 1100, leave: 3700, fly: 4000, flyFor: 1500 };

type Phase = "veil" | "fly" | "done";

const rush = (r: Rush) => document.dispatchEvent(new CustomEvent(RUSH_EVENT, { detail: r }));
const easeIn = (x: number) => Math.pow(Math.min(1, Math.max(0, x)), 3);

export default function NumberOpening({
  lead,
  number,
  tail,
  source,
  children,
}: {
  lead: string;
  number: string;
  tail: string;
  source: string;
  children: ReactNode;
}) {
  const bg = useLabBackground();
  const [phase, setPhase] = useState<Phase>("veil");
  const [shown, setShown] = useState({ lead: false, tail: false, leave: false });
  const svg = useRef<SVGSVGElement>(null);
  const text = useRef<SVGTextElement>(null);
  const zoom = useRef<SVGGElement>(null);
  const lineA = useRef<HTMLParagraphElement>(null);
  const lineB = useRef<HTMLParagraphElement>(null);
  const rim = useRef<SVGGElement>(null);
  const offer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (bg !== "descent") return;
    const ks = document.getElementById("ks");
    ks?.setAttribute("data-lab", "number");
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN) === "1";
    } catch {}
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let arrived = false;
    const finish = () => {
      if (arrived) return;
      arrived = true;
      setPhase("done");
      // the offer's lines rise in one after another (played here, so the old opening's CSS cannot clash)
      const lines = offer.current?.querySelectorAll<HTMLElement>(":scope > .say > *") ?? [];
      if (!reduce && !seen)
        lines.forEach((el, i) =>
          el.animate(
            [
              { opacity: 0, transform: "translateY(16px)", filter: "blur(6px)" },
              { opacity: 1, transform: "none", filter: "blur(0)" },
            ],
            {
              duration: 1000,
              delay: 120 * i,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              fill: "backwards",
            }
          )
        );
      ks?.removeAttribute("data-veil");
      try {
        sessionStorage.setItem(SEEN, "1");
      } catch {}
    };
    if (seen || reduce || motionPaused()) {
      finish();
      return () => ks?.removeAttribute("data-lab");
    }
    ks?.setAttribute("data-veil", "");

    const timers: number[] = [];
    let raf = 0;
    let focus: [number, number] = [0, 0];

    // The number fills the middle of the screen; the sentence it belongs to sits above and below it.
    const lay = () => {
      const t = text.current;
      if (!t) return;
      const w = innerWidth;
      const h = innerHeight;
      const size = Math.min(w * 0.4, h * 0.6);
      t.setAttribute("x", String(w / 2));
      t.setAttribute("y", String(h / 2));
      t.setAttribute("font-size", String(size));
      const r = rim.current?.firstElementChild;
      ["x", "y", "font-size"].forEach((a) => r?.setAttribute(a, t.getAttribute(a) ?? ""));
      if (lineA.current) lineA.current.style.top = `${h / 2 - size * 0.48 - 70}px`;
      if (lineB.current) lineB.current.style.top = `${h / 2 + size * 0.42}px`;
      // we fly in through the left stroke of the last digit, so the screen fills with the world
      const last = t.getNumberOfChars() - 1;
      const box = t.getExtentOfChar(last);
      focus = [box.x + box.width * 0.2, box.y + box.height * 0.5];
    };

    const fly = () => {
      setPhase("fly");
      rush({ speed: 1.1, fade: 1.6 });
      const t0 = performance.now();
      const step = (now: number) => {
        const k = easeIn((now - t0) / AT.flyFor);
        const s = 1 + 80 * k;
        const [cx, cy] = focus;
        const tf = `translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`;
        zoom.current?.setAttribute("transform", tf);
        rim.current?.setAttribute("transform", tf);
        if (k < 1) raf = requestAnimationFrame(step);
        else finish();
      };
      raf = requestAnimationFrame(step);
    };

    // a scroll, a swipe or a key press means the visitor wants the page: go straight to the end
    const skip = () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
      finish();
    };
    const skipOn: (keyof WindowEventMap)[] = ["wheel", "touchmove", "keydown"];
    skipOn.forEach((e) => addEventListener(e, skip, { once: true, passive: true }));

    document.fonts.ready.then(() => {
      lay();
      if (svg.current) svg.current.dataset.on = "";
      rush({ speed: 0.5, fade: 4 });
      timers.push(
        window.setTimeout(() => setShown((s) => ({ ...s, lead: true })), AT.lead),
        window.setTimeout(() => setShown((s) => ({ ...s, tail: true })), AT.tail),
        window.setTimeout(() => setShown((s) => ({ ...s, leave: true })), AT.leave),
        window.setTimeout(fly, AT.fly)
      );
    });
    addEventListener("resize", lay);

    return () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
      skipOn.forEach((e) => removeEventListener(e, skip));
      removeEventListener("resize", lay);
      ks?.removeAttribute("data-lab");
      ks?.removeAttribute("data-veil");
    };
  }, [bg]);

  if (bg !== "descent") return null;

  const line = (on: boolean) =>
    `${styles.says} ${on ? styles.on : ""} ${shown.leave ? styles.off : ""}`;

  return (
    <>
      {phase !== "done" ? (
        <div className={styles.veil} aria-hidden="true">
          <svg ref={svg} className={styles.cut}>
            <defs>
              <mask id="karman-number-cut" maskUnits="userSpaceOnUse">
                <rect width="100%" height="100%" fill="#fff" />
                <g ref={zoom}>
                  <text
                    ref={text}
                    className={styles.num}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#000"
                  >
                    {number}
                  </text>
                </g>
              </mask>
            </defs>
            <rect
              className={styles.fill}
              width="100%"
              height="100%"
              mask="url(#karman-number-cut)"
            />
            {/* a faint rim, so every digit reads even where the world behind it is dark */}
            <g ref={rim}>
              <text
                className={`${styles.num} ${styles.rim}`}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {number}
              </text>
            </g>
          </svg>
          <p ref={lineA} className={line(shown.lead)}>
            {lead}
          </p>
          <p ref={lineB} className={line(shown.tail)}>
            {tail}
            <small>{source}</small>
          </p>
        </div>
      ) : null}
      <div
        className={styles.scrim}
        data-on={phase === "done" ? "" : undefined}
        aria-hidden="true"
      />
      <div ref={offer} className={styles.offer} data-on={phase === "done" ? "" : undefined}>
        {children}
      </div>
    </>
  );
}
