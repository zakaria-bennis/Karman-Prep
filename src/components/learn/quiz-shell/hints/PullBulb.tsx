"use client";
// The Hint button's light bulb, with the cord that turns it on. The cord is a weight on a string: a press
// draws it down, letting go lights the bulb, and the cord springs back up and swings to rest.
import { useEffect, useRef } from "react";
import styles from "./hints.module.css";

const ROOT = { x: 15.3, y: 18 };
const REST = 7.6;
const DRAW = 6.5;
/** A quick tap still shows the cord going down. */
const SHORTEST = 110;

type Props = { lit: boolean; still: boolean; onLight(): void };

export function PullBulb({ lit, still, onLight }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const cord = useRef<SVGPathElement>(null);
  const bead = useRef<SVGGElement>(null);
  const light = useRef(onLight);
  useEffect(() => {
    light.current = onLight;
  });

  useEffect(() => {
    const button = svg.current?.closest("button");
    if (!button) return;
    const spent = () => button.getAttribute("aria-disabled") === "true";
    const at = { long: 0, speed: 0, turn: 0, spin: 0 };
    let [held, since, frame, last] = [false, 0, 0, 0];
    let wait: ReturnType<typeof setTimeout> | undefined;
    const draw = () => {
      const long = REST + at.long;
      const x = ROOT.x + Math.sin(at.turn) * long;
      const y = ROOT.y + Math.cos(at.turn) * long;
      // the middle of the cord trails behind the weight, and bows when the cord is slack
      const bow = -at.spin * 0.16 + Math.min(0, at.long) * 0.7;
      const [mx, my] = [(ROOT.x + x) / 2 + bow, (ROOT.y + y) / 2];
      cord.current?.setAttribute("d", `M${ROOT.x} ${ROOT.y}Q${mx} ${my} ${x} ${y}`);
      const lean = (-at.turn * 180) / Math.PI;
      bead.current?.setAttribute("transform", `translate(${x} ${y}) rotate(${lean})`);
    };
    const step = (now: number) => {
      let left = Math.min(0.04, (now - last) / 1000);
      last = now;
      for (; left > 0; left -= 0.004) {
        const dt = Math.min(left, 0.004);
        const goal = held ? DRAW : 0;
        at.speed += ((goal - at.long) * (held ? 2600 : 1100) - at.speed * (held ? 90 : 26)) * dt;
        at.long = Math.max(-2.4, at.long + at.speed * dt);
        at.spin += (-at.turn * 210 - at.spin * 5.5) * dt;
        at.turn += at.spin * dt;
      }
      draw();
      const moving = Math.abs(at.speed) + Math.abs(at.spin) + Math.abs(at.turn) * 9 > 0.12;
      frame = held || moving ? requestAnimationFrame(step) : 0;
    };
    const run = () => {
      if (frame || still) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    };
    const down = () => {
      if (held || spent()) return;
      held = true;
      since = performance.now();
      run();
    };
    const up = () => {
      if (!held) return;
      held = false;
      at.spin = 5.5;
      run();
    };
    const press = () => {
      clearTimeout(wait);
      if (spent()) return;
      if (still) return light.current();
      down();
      wait = setTimeout(
        () => {
          up();
          light.current();
          // the bulb flares as it comes on
          svg.current
            ?.querySelector("[data-halo]")
            ?.animate?.([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, {}], {
              duration: 620,
              easing: "ease-out",
            });
        },
        Math.max(0, SHORTEST - (performance.now() - since))
      );
    };
    // let go somewhere else: the cord goes back and nothing is lit
    const away = () => setTimeout(() => wait === undefined && up(), 60);
    const over = () => {
      wait = undefined;
      down();
    };
    draw();
    button.addEventListener("pointerdown", over);
    button.addEventListener("click", press);
    window.addEventListener("pointerup", away);
    window.addEventListener("pointercancel", away);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(wait);
      button.removeEventListener("pointerdown", over);
      button.removeEventListener("click", press);
      window.removeEventListener("pointerup", away);
      window.removeEventListener("pointercancel", away);
    };
  }, [still]);

  return (
    <svg
      ref={svg}
      className={styles.bulb}
      data-pull-bulb=""
      data-lit={lit || undefined}
      viewBox="0 0 24 30"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="hint-halo">
          <stop offset="0.25" stopColor="var(--gold)" stopOpacity="0.75" />
          <stop offset="0.6" stopColor="var(--gold)" stopOpacity="0.22" />
          <stop offset="1" stopColor="var(--gold)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hint-glass" cx="0.5" cy="0.55" r="0.6">
          <stop offset="0" stopColor="var(--gold-hot)" />
          <stop offset="1" stopColor="var(--gold)" />
        </radialGradient>
      </defs>
      <circle data-halo="" className={styles.halo} cx="12" cy="9.5" r="17" fill="url(#hint-halo)" />
      <path
        className={styles.glass}
        fill="url(#hint-glass)"
        d="M12 3.5a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.300 1.100 2.200h5c0-.9.4-1.700 1.100-2.200A6 6 0 0 0 12 3.500z"
      />
      <path className={styles.wire} d="M10.900 16 10.200 10.800l.9.9.9-.9.9.9.9-.9-.7 5.200" />
      <path
        className={styles.ink}
        d="M9 17.900h6M10 20.500h4M12 3.5a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.300 1.100 2.200h5c0-.9.4-1.700 1.100-2.200A6 6 0 0 0 12 3.500z"
      />
      <path ref={cord} className={styles.cord} />
      <g ref={bead}>
        <path className={styles.bead} d="M-.55-.3h1.100l.75 2.300a1.300 1.300 0 0 1-2.600 0z" />
      </g>
    </svg>
  );
}
