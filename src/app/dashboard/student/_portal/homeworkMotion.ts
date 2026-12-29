// Homework's motion, made with GSAP (founder, 2026-11-16: "start using GSAP more"). Each small
// picture has a movement of its own, played when its piece of work is pointed at or pressed.
import gsap from "gsap";
import { useEffect, useState } from "react";
import { prefersStill } from "@/lib/painting/motion";
import { DAY } from "./progressData";

/** Still when the device asks for less motion or the student chose Still in Settings. */
export const calm = () => typeof window !== "undefined" && prefersStill();

const MOVES: Record<string, (svg: SVGElement) => void> = {
  // the four squares light one after another
  skill: (svg) =>
    gsap.fromTo(
      svg.querySelectorAll("rect"),
      { opacity: 0.2, scale: 0.6, transformOrigin: "50% 50%" },
      { opacity: 1, scale: 1, duration: 0.4, stagger: 0.09, ease: "back.out(2.4)" }
    ),
  // the front card is flicked up and falls back
  cards: (svg) =>
    gsap.fromTo(
      svg.querySelector("[data-part]"),
      { rotate: 0, y: 0, transformOrigin: "50% 100%" },
      { rotate: -14, y: -3, duration: 0.2, yoyo: true, repeat: 1, ease: "power2.out" }
    ),
  // the stopwatch's hand goes once round
  trial: (svg) =>
    gsap.fromTo(
      svg.querySelector("[data-part]"),
      { rotate: 0, svgOrigin: "14 16" },
      { rotate: 360, duration: 0.9, ease: "power2.inOut" }
    ),
  // the compass's needle swings and settles
  strategy: (svg) =>
    gsap.fromTo(
      svg.querySelector("[data-part]"),
      { rotate: -70, svgOrigin: "14 14" },
      { rotate: 0, duration: 1.1, ease: "elastic.out(1, 0.3)" }
    ),
};

/** Plays every small picture inside `root`. */
export const stir = (root: Element) => {
  if (calm()) return;
  root.querySelectorAll<SVGElement>("svg[data-move]").forEach((svg) => {
    if (gsap.isTweening(svg.querySelectorAll("*"))) return;
    MOVES[svg.dataset.move ?? ""]?.(svg);
  });
};

/** A piece of work is finished (never when it is only started): its check is drawn, it slips away to the right, and the space it
 *  held closes behind it so the work below rises into place instead of jumping (cards never jump).
 *  Exits run on the out curve, the whole of it a little over 400 ms. Asked for less motion, it
 *  only fades, briefly, so it does not blink out. `holds`: the day's last, whose space tomorrow rises from
 *  (Tomorrow.tsx), so it stays open. */
export const finish = (el: HTMLElement, then: () => void, holds = false) => {
  if (calm()) {
    gsap.to(el, { opacity: 0, duration: 0.12, ease: "none", onComplete: then });
    return;
  }
  const li = el.closest("li");
  const line = gsap
    .timeline({ onComplete: then })
    .fromTo(
      el.querySelector("[data-check]"),
      { strokeDashoffset: 1, opacity: 1 },
      { strokeDashoffset: 0, duration: 0.18, ease: "expo.out" }
    )
    .to(el, { x: 40, opacity: 0, duration: 0.14, ease: "expo.out" });
  // the list's 8px gap closes with the row, so nothing below moves twice
  if (!holds)
    line.to(
      li ?? el,
      { height: 0, marginBottom: -8, duration: 0.18, ease: "power2.inOut" },
      "-=0.08"
    );
};

/** The time now, each second, or every `every` ms. A page asks for it seldom and leaves the seconds to the clocks on
 *  it: Today drew itself whole again each second for one clock's sake (2026-12-28). (It was the module's fixed "today" at the real time of day, which
 *  wrapped back to that same day once a page stayed open past midnight.) */
export function useClock(every = 1000) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), every);
    return () => window.clearInterval(timer);
  }, [every]);
  return now;
}

/** Whether it is late where the student is: from 9 at night to 5 in the morning. Known once the page is theirs, never
 *  on the server, whose clock is not. */
export function useLate(now: number) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const hour = new Date(now).getHours();
    setLate(hour >= 21 || hour < 5);
  }, [now]);
  return late;
}

/** What is left of a stretch of time, cut into days, hours, minutes and seconds. */
export const cut = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor(s / 3600) % 24,
    minutes: Math.floor(s / 60) % 60,
    seconds: s % 60,
  };
};
export const two = (n: number) => String(n).padStart(2, "0");
export { DAY };

/** The pieces of a day or a week come in from the side they were stepped toward. */
export const arrive = (root: Element | null, from: number) => {
  if (!root || calm()) return;
  gsap.fromTo(
    root.querySelectorAll("[data-in]"),
    { x: from * 44, opacity: 0 },
    {
      x: 0,
      opacity: 1,
      duration: 0.45,
      stagger: 0.045,
      ease: "power3.out",
      clearProps: "transform,opacity",
    }
  );
};
