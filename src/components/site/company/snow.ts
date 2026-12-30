// The snow outside the writing room's window (ContactRoom.tsx). It is drawn on a small canvas over the window and cut to
// what the glass really shows (glass-*.webp: the panes, less what stands or hangs in front of them). Every
// flake falls by itself, so the fall never repeats. Browser only.

/** Flakes for a window this many pixels across and this many down, on the page. */
const flakesFor = (w: number, h: number) => Math.min(110, Math.round(32 + (w * h) / 2200));
/** A flake never moves further than this in one step, however long the page was away. */
const LONGEST_S = 0.05;
/** On a screen that draws 120 pictures a second, every other one is enough. */
const LEAST_MS = 12;

interface Flake {
  x: number;
  y: number;
  /** 0 far off, 1 close to the window. */
  near: number;
  sway: number;
  phase: number;
}

export interface Snow {
  /** Lets it fall, or holds it where it is. */
  run: (on: boolean) => void;
  stop: () => void;
}

/** A soft flake, drawn once and stamped from then on. */
function stamp(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  const soft = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  soft.addColorStop(0, "#fff");
  soft.addColorStop(0.42, "rgb(255 255 255 / 0.92)");
  /* the least shade at its rim, so it shows on white snow by day but never as a ring */
  soft.addColorStop(0.66, "rgb(196 212 235 / 0.3)");
  soft.addColorStop(1, "rgb(170 192 224 / 0)");
  g.fillStyle = soft;
  g.fillRect(0, 0, 32, 32);
  return c;
}

export function snowfall(canvas: HTMLCanvasElement, glass: HTMLImageElement): Snow {
  const g = canvas.getContext("2d");
  if (!g) return { run: () => {}, stop: () => {} };
  const flake = stamp();
  let flakes: Flake[] = [];
  let [w, h, dots] = [0, 0, 1];
  let raf = 0;
  let last = 0;
  let time = Math.random() * 100;

  const size = () => {
    [w, h] = [canvas.clientWidth, canvas.clientHeight];
    dots = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(w * dots);
    canvas.height = Math.round(h * dots);
    flakes = Array.from({ length: flakesFor(w, h) }, () => ({
      x: Math.random(),
      y: Math.random(),
      near: Math.random() ** 1.7,
      sway: 0.4 + Math.random() * 0.9,
      phase: Math.random() * 6.3,
    }));
  };
  const draw = (dt: number) => {
    time += dt;
    g.setTransform(dots, 0, 0, dots, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, w, h);
    /* the wind comes and goes */
    const wind = 3 * Math.sin(time * 0.17) + 2 * Math.sin(time * 0.071 + 2);
    const tall = h / 260;
    for (const f of flakes) {
      f.y += ((13 + 25 * f.near) * tall * dt) / h;
      f.x += ((wind + 7 * f.sway * Math.sin(time * f.sway + f.phase)) * (0.4 + f.near) * dt) / w;
      if (f.y > 1.04) [f.y, f.x] = [-0.04, Math.random()];
      f.x -= Math.floor(f.x);
      const r = (1.8 + 3.2 * f.near) * Math.max(0.85, Math.min(1.5, tall));
      g.globalAlpha = 0.5 + 0.5 * f.near;
      g.drawImage(flake, f.x * w - r, f.y * h - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "destination-in";
    g.drawImage(glass, 0, 0, w, h);
  };
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (now - last < LEAST_MS) return;
    draw(Math.min(LONGEST_S, (now - last) / 1000));
    last = now;
  };
  const watch = new ResizeObserver(() => {
    if (canvas.clientWidth === w && canvas.clientHeight === h) return;
    size();
    draw(0);
  });
  size();
  draw(0);
  watch.observe(canvas);
  return {
    run(on) {
      cancelAnimationFrame(raf);
      raf = 0;
      if (!on) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      cancelAnimationFrame(raf);
      watch.disconnect();
    },
  };
}
