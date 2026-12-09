"use client";

// The preview home page's clock (2026-12-04). The landscape behind the page runs one day along its route
// (lib/flight/shader.ts: light mode from just after sunrise to just after sunset, dark mode one night). The
// live home page flies it at an even pace; here each section sets the hour it sits at, so the sun touches
// the sea exactly as the guarantee arrives. A section says its hour with `data-hour`: one number for the
// moment it is in the middle of the screen, or two ("0.8 0.88") for the hour when it reaches the top and the
// hour when it leaves. The page's top is hour 0 and its bottom hour 1.
//
// It tells the landscape the hour through SiteFlight's "steps" mode (karman:fly), so the engine is shared,
// unchanged. Positions are measured on load and on resize, never while scrolling. On a first visit it also
// asks the landscape for its opening: the sun rises behind the paper's cut.
import { useEffect } from "react";

type Mark = [scroll: number, hour: number];

const SUNRISE_SEEN = "karman:pv-sunrise";

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Where a word's shadow falls at an hour of the page, from the same sun the landscape draws
 * (lib/flight/shader.ts: light mode climbs from 8 to 44 degrees and sets, dark mode is under the moon; the
 * sun swings from 26 degrees left of ahead to 8 right). The sun is ahead of the viewer, behind the words,
 * so the shadow falls toward the viewer, down the screen: long and warm when the sun is low, short at
 * midday, faint and blue by moonlight. Offsets are in em, so every size of word casts the same shape.
 */
function shadow(p: number, dark: boolean): [dx: number, dy: number, blur: number, shade: string] {
  const elev = dark
    ? mix(mix(-4.5, -30, smoothstep(0, 0.22, p)), 1.4, smoothstep(0.76, 1, p))
    : mix(mix(8, 44, smoothstep(0, 0.45, p)), -8, smoothstep(0.5, 0.96, p));
  const az = mix(-26, 8, p);
  const sun = smoothstep(-2, 4, elev); /* 0 once the sun is down: the moon casts instead */
  const lightElev = mix(36, Math.max(elev, 3), sun);
  const lightAz = mix(mix(40, 22, p), az, sun);
  const rad = Math.PI / 180;
  const length = Math.min(0.2, 0.025 / Math.tan(lightElev * rad));
  const low =
    1 - smoothstep(6, 26, elev); /* how much of a sunrise or sunset there is in the light */
  const dx = -Math.sin(lightAz * rad) * length * 1.6;
  const dy = length;
  const blur = 0.05 + length * 0.9; /* soft, as light falls, never a crisp drop shadow */
  const alpha = mix(0.06, mix(0.1, 0.2, low), sun);
  const [r, g, b] =
    sun > 0.5 ? [mix(40, 92, low), mix(36, 44, low), mix(44, 20, low)] : [10, 18, 40];
  return [dx, dy, blur, `rgb(${r | 0} ${g | 0} ${b | 0} / ${alpha.toFixed(3)})`];
}

export default function DayClock() {
  useEffect(() => {
    const ks = document.getElementById("ks");
    const main = document.getElementById("main");
    if (!ks || !main) return;
    let marks: Mark[] = [[0, 0]];
    let raf = 0,
      last = -1,
      shaded = -1;

    const measure = () => {
      const vh = innerHeight;
      const max = Math.max(1, document.documentElement.scrollHeight - vh);
      const found: Mark[] = [[0, 0]];
      for (const el of main.querySelectorAll<HTMLElement>("[data-hour]")) {
        const hours = (el.dataset.hour ?? "").split(" ").map(Number).filter(Number.isFinite);
        const box = el.getBoundingClientRect();
        const top = box.top + scrollY;
        if (hours.length === 1) found.push([top + box.height / 2 - vh / 2, hours[0]]);
        else if (hours.length >= 2) {
          found.push([top, hours[0]]);
          found.push([top + Math.max(1, box.height - vh), hours[1]]);
        }
      }
      found.push([max, 1]);
      marks = found
        .map(([s, h]): Mark => [Math.min(max, Math.max(0, s)), h])
        .sort((a, b) => a[0] - b[0]);
      last = -1;
      tick();
    };

    const hourAt = (y: number) => {
      for (let i = 1; i < marks.length; i++) {
        const [s1, h1] = marks[i];
        const [s0, h0] = marks[i - 1];
        if (y <= s1) return s1 > s0 ? h0 + ((y - s0) / (s1 - s0)) * (h1 - h0) : h1;
      }
      return 1;
    };

    const tick = () => {
      raf = 0;
      const hour = Math.min(1, Math.max(0, hourAt(scrollY)));
      if (Math.abs(hour - last) < 0.0002) return;
      last = hour;
      ks.dataset.flown = String(hour);
      document.dispatchEvent(new CustomEvent("karman:fly", { detail: hour }));
      /* the shadows move too little to see between nearby hours: restyle the words only every 0.005 */
      if (Math.abs(hour - shaded) >= 0.005 || hour === 0 || hour === 1) shadeAt(hour);
    };

    /* the words' shadows, cast by the landscape's own sun (or moon) at this hour */
    const shadeAt = (hour: number) => {
      shaded = hour;
      const [dx, dy, blur, shade] = shadow(hour, ks.dataset.mode === "dark");
      main.style.setProperty("--sun-x", `${dx.toFixed(3)}em`);
      main.style.setProperty("--sun-y", `${dy.toFixed(3)}em`);
      main.style.setProperty("--sun-blur", `${blur.toFixed(3)}em`);
      main.style.setProperty("--sun-shade", shade);
    };
    const modes = new MutationObserver(() => shadeAt(last < 0 ? 0 : last));
    modes.observe(ks, { attributes: true, attributeFilter: ["data-mode"] });
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    /* the sunrise behind the cut, once per visit, from the top of the page */
    try {
      const calm =
        matchMedia("(prefers-reduced-motion: reduce)").matches ||
        sessionStorage.getItem(SUNRISE_SEEN) === "1";
      if (!calm && scrollY < 40) {
        ks.dataset.intro = "1";
        sessionStorage.setItem(SUNRISE_SEEN, "1");
        document.dispatchEvent(new Event("karman:intro"));
      }
    } catch {
      /* no storage: no sunrise */
    }

    measure();
    const size = new ResizeObserver(measure);
    size.observe(main);
    addEventListener("resize", measure, { passive: true });
    addEventListener("scroll", onScroll, { passive: true });
    let meter = 0,
      badge: HTMLElement | null = null;
    if (process.env.NODE_ENV !== "production") {
      /* for a walkthrough recorder (the one that made the review clips is kept with the design sketches):
         the hour the page asks for at a scroll position */
      (window as unknown as { __hourAt?: (y: number) => number }).__hourAt = hourAt;
      /* ?fps: a frame counter in the corner, for reading the frame rate in the iPhone simulator */
      if (/[?&]fps\b/.test(location.search)) {
        const out = document.createElement("output");
        out.style.cssText =
          "position:fixed;left:8px;bottom:8px;z-index:99;padding:4px 8px;border-radius:8px;background:#000c;color:#fff;font:600 13px/1.3 monospace;white-space:pre";
        document.body.append(out);
        badge = out;
        let n = 0,
          from = performance.now(),
          worst = 0,
          last = from;
        const tick = (t: number) => {
          n++;
          worst = Math.max(worst, t - last);
          last = t;
          if (t - from > 1000) {
            out.textContent = `${Math.round((n * 1000) / (t - from))} fps\nworst ${Math.round(worst)} ms`;
            n = 0;
            worst = 0;
            from = t;
          }
          meter = requestAnimationFrame(tick);
        };
        meter = requestAnimationFrame(tick);
      }
    }
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(meter);
      badge?.remove();
      size.disconnect();
      modes.disconnect();
      removeEventListener("resize", measure);
      removeEventListener("scroll", onScroll);
      delete ks.dataset.intro;
    };
  }, []);
  return null;
}
