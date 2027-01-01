// The time as a page shows it, and whether the page holds still. Apart from homeworkMotion.ts, which brings GSAP: a page
// that only tells the time does not wait for it.
import { useEffect, useState } from "react";
import { prefersStill } from "@/lib/painting/motion";

/** Still when the device asks for less motion or the student chose Still in Settings. */
export const calm = () => typeof window !== "undefined" && prefersStill();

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
