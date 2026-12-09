// Shared by the three first-screen prototypes (a.html, b.html, c.html). Bundled to world.js with esbuild:
//   npx esbuild prototypes/first-screen-2026-12-09/world.ts --bundle --outfile=prototypes/first-screen-2026-12-09/world.js
// It draws the real descent engine (src/lib/descent) and runs the top bar's day and night switch.
import { createDescent } from "../../src/lib/descent/engine";

const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");

/** Day or night: ?mode=light|dark, else dark (the site is dark by default). */
const asked = new URLSearchParams(location.search).get("mode");
root.dataset.mode = asked === "light" ? "light" : "dark";

/** Pages ask for the depth each frame; dt in seconds, t seconds since the page opened. */
type Depth = (dt: number, t: number) => number;

function start(canvas: HTMLCanvasElement, depthAt: Depth) {
  const phone = matchMedia("(max-width: 700px)").matches;
  const engine = createDescent(canvas, { resolution: phone ? 0.6 : 0.85 });
  if (!engine) return;
  const isDay = () => (root.dataset.mode === "light" ? 1 : 0);
  let day = isDay();
  let last = performance.now();
  const t0 = last;
  const frame = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    day += (isDay() - day) * (1 - Math.exp(-dt * 2.5));
    engine.draw(Math.max(0, depthAt(dt, (now - t0) / 1000)), (now - t0) / 1000, day);
    canvas.dataset.on = "";
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  addEventListener("resize", () => engine.resize());
}

/** The sun and moon switch in the top bar. */
document.querySelector<HTMLButtonElement>("[data-switch]")?.addEventListener("click", () => {
  root.dataset.mode = root.dataset.mode === "light" ? "dark" : "light";
});

/** Prototype only: a quiet Replay control, so the arrival can be watched again. */
document.querySelector<HTMLButtonElement>("[data-replay]")?.addEventListener("click", () => {
  const u = new URL(location.href);
  u.searchParams.set("mode", root.dataset.mode ?? "dark");
  location.href = u.toString();
});

const ease = {
  out: (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3),
  inOut: (x: number) => {
    const c = Math.min(1, Math.max(0, x));
    return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
  },
  in: (x: number) => Math.pow(Math.min(1, Math.max(0, x)), 3),
};

Object.assign(window, { World: { start, reduce, ease } });
