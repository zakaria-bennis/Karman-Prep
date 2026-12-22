"use client";
// The study-time tile's picture: a sand clock drawn grain by grain on a canvas (founder, 2026-12-21:
// the first one was "a dotted line that travels downward" and ran out too fast).
//   - The sand above sinks with a funnel in its middle; the sand below grows as a mound, each at the
//     level its real share of the sand gives in a glass of this shape.
//   - The stream is single grains that fall faster as they go, land on the mound and roll down it.
//   - One glass of sand takes a minute and a half. Then the clock turns over and starts again.
// It only runs while it is on screen, and stands still, half run, when motion is reduced.
import { useEffect, useRef } from "react";
import { prefersStill } from "@/lib/painting/motion";
import a from "./plan-art.module.css";

const W = 100;
const H = 130;
const CX = 50;
const TOP = 17; // inside of the upper cap
const NECK = 65;
const LOW = 113; // inside of the lower cap
const BULB = NECK - TOP;
const WIDE = 30;
const THIN = 2.1;
const RUN = 90; // seconds for the sand to run through
const REST = 1.4; // seconds it stands full before it turns
const TURN = 1.7; // seconds to turn over
const SAND = ["#f3dba6", "#e8c988", "#d9b46c", "#f8e7bd"];

/** Half the glass's inside width at height y: thin at the neck, wide at each cap. */
const half = (y: number) => {
  const t = Math.min(1, Math.abs(y - NECK) / BULB);
  return THIN + ((WIDE - THIN) * (1 - Math.cos(Math.PI * t))) / 2;
};
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** The sand's area between the neck and each height, going up and going down, in 1-unit slices. */
const SLICES = 400;
const AREA = Array.from({ length: SLICES + 1 }, () => 0);
for (let k = 1; k <= SLICES; k++)
  AREA[k] = AREA[k - 1] + 2 * half(NECK + (k - 0.5) * (BULB / SLICES)) * (BULB / SLICES);
/** How far from the neck a body of sand of this area reaches, filling from the neck outward. */
function reachFromNeck(area: number) {
  let lo = 0;
  let hi = SLICES;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (AREA[mid] < area) lo = mid + 1;
    else hi = mid;
  }
  return (lo * BULB) / SLICES;
}
/** How far from the cap a body of sand of this area reaches, filling from the cap inward. */
const reachFromCap = (area: number) => BULB - reachFromNeck(Math.max(0, AREA[SLICES] - area));
const FULL = AREA[Math.round(SLICES * 0.8)]; // the glass is never filled to the cap

function glassPath() {
  const p = new Path2D();
  p.moveTo(CX - half(TOP), TOP);
  for (let y = TOP; y <= LOW; y += 1) p.lineTo(CX + half(y), y);
  for (let y = LOW; y >= TOP; y -= 1) p.lineTo(CX - half(y), y);
  p.closePath();
  return p;
}

interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** falling in the stream, or rolling down the mound */
  rolling: boolean;
  life: number;
  tone: number;
}

export function SandClock() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const still = prefersStill();
    const glass = glassPath();
    const grains: Grain[] = [];
    let frame = 0;
    let last = 0;
    let t = still ? RUN * 0.45 : 0; // seconds into this glass of sand
    let owed = 0;
    // a fixed scatter of darker and lighter grains, so the sand is not one flat color
    const specks = Array.from({ length: 260 }, (_, n) => ({
      x: CX - WIDE + ((n * 61) % 600) / 10,
      y: TOP + ((n * 97) % 960) / 10,
      tone: n % SAND.length,
    }));

    function sandBodies(share: number) {
      const ctx2 = ctx!;
      // above: what is left, sitting on the neck, with a funnel in the middle
      const left = FULL * (1 - share);
      const up = reachFromNeck(left);
      const yS = NECK - up;
      const wS = half(yS);
      const dip = Math.min(up * 0.45, 1.5 + 4.5 * Math.min(1, share * 5));
      // below: what has fallen, lying on the cap, heaped under the stream
      const down = reachFromCap(FULL * share);
      const yP = LOW - down;
      const wP = half(yP);
      const heap = Math.min(9, 2 + down * 0.5) * Math.min(1, share * 30);
      const body = new Path2D();
      if (left > 0.5) {
        body.moveTo(CX - wS - 1, yS - dip);
        body.quadraticCurveTo(CX - wS * 0.35, yS - dip * 0.2, CX, yS + dip);
        body.quadraticCurveTo(CX + wS * 0.35, yS - dip * 0.2, CX + wS + 1, yS - dip);
        body.lineTo(CX + WIDE, NECK);
        body.lineTo(CX - WIDE, NECK);
        body.closePath();
      }
      if (share > 0) {
        body.moveTo(CX - wP - 1, yP + heap);
        body.quadraticCurveTo(CX - wP * 0.4, yP + heap * 0.3, CX, yP - heap);
        body.quadraticCurveTo(CX + wP * 0.4, yP + heap * 0.3, CX + wP + 1, yP + heap);
        body.lineTo(CX + WIDE, LOW + 1);
        body.lineTo(CX - WIDE, LOW + 1);
        body.closePath();
      }
      ctx2.save();
      ctx2.clip(glass);
      ctx2.clip(body);
      const tone = ctx2.createLinearGradient(CX - WIDE, 0, CX + WIDE, 0);
      tone.addColorStop(0, "#d2ab62");
      tone.addColorStop(0.42, "#f1d8a0");
      tone.addColorStop(1, "#c79c52");
      ctx2.fillStyle = tone;
      ctx2.fillRect(0, 0, W, H);
      for (const k of specks) {
        ctx2.fillStyle = SAND[k.tone];
        ctx2.globalAlpha = 0.55;
        ctx2.fillRect(k.x, k.y, 0.9, 0.9);
      }
      ctx2.globalAlpha = 1;
      ctx2.restore();
      return { peak: yP - heap, yP, wP, heap, running: left > 0.5 };
    }

    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      if (!el || !ctx) return;
      const at = el.getBoundingClientRect();
      if (!at.width || at.bottom < 0 || at.top > window.innerHeight) {
        last = 0;
        return;
      }
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (!still) t += dt;
      if (t > RUN + REST + TURN) {
        t = 0;
        grains.length = 0;
      }
      const scale = Math.min(2, window.devicePixelRatio || 1);
      const px = Math.round(at.width * scale);
      if (el.width !== px) {
        el.width = px;
        el.height = Math.round((px * H) / W);
      }
      const ink = getComputedStyle(el).color;
      ctx.setTransform(px / W, 0, 0, px / W, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const turning = Math.max(0, Math.min(1, (t - RUN - REST) / TURN));
      const share = Math.min(1, t / RUN);
      ctx.save();
      ctx.translate(CX, H / 2);
      ctx.rotate(Math.PI * ease(turning));
      ctx.translate(-CX, -H / 2);

      // the glass: a faint fill, then the sand, then its edge and a line of light down one side
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = ink;
      ctx.fill(glass);
      ctx.globalAlpha = 1;
      const pile = sandBodies(share);

      if (!still && pile.running && share < 1) {
        owed += dt * 70;
        while (owed >= 1 && grains.length < 150) {
          owed -= 1;
          grains.push({
            x: CX + (Math.random() - 0.5) * 1.5,
            y: NECK - 1,
            vx: (Math.random() - 0.5) * 2,
            vy: 14 + Math.random() * 8,
            rolling: false,
            life: 1,
            tone: Math.floor(Math.random() * SAND.length),
          });
        }
      }
      ctx.save();
      ctx.clip(glass);
      for (let k = grains.length - 1; k >= 0; k--) {
        const g = grains[k];
        if (g.rolling) {
          // down the mound's side, slowing, until it is part of the mound
          g.x += g.vx * dt;
          const along = Math.min(1, Math.abs(g.x - CX) / Math.max(1, pile.wP));
          g.y = pile.peak + along * along * pile.heap * 2 + 0.4;
          g.vx *= 1 - dt * 3.2;
          g.life -= dt * 1.7;
        } else {
          g.vy += 170 * dt;
          g.x += g.vx * dt;
          g.y += g.vy * dt;
          if (g.y >= pile.peak) {
            g.rolling = true;
            g.y = pile.peak;
            g.vx = (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 16);
          }
        }
        if (g.life <= 0) {
          grains.splice(k, 1);
          continue;
        }
        ctx.globalAlpha = Math.min(1, g.life * 1.6);
        ctx.fillStyle = SAND[g.tone];
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.rolling ? 0.62 : 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 1;

      ctx.lineWidth = 1.1;
      ctx.strokeStyle = ink;
      ctx.globalAlpha = 0.42;
      ctx.stroke(glass);
      // light caught on the glass: one soft stroke down the left of each bulb
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = "#fff";
      ctx.lineCap = "round";
      ctx.lineWidth = 1.5;
      for (const [from, to] of [
        [TOP + 6, NECK - 16],
        [NECK + 18, LOW - 6],
      ]) {
        ctx.beginPath();
        for (let y = from; y <= to; y += 1) ctx.lineTo(CX - half(y) + 3.6, y);
        ctx.stroke();
      }
      // the two caps and the posts that join them
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = ink;
      for (const y of [TOP - 8, LOW]) {
        ctx.beginPath();
        ctx.roundRect(CX - WIDE - 7, y, (WIDE + 7) * 2, 8, 3.5);
        ctx.fill();
      }
      ctx.globalAlpha = 0.3;
      for (const x of [CX - WIDE - 3.5, CX + WIDE + 1.5]) ctx.fillRect(x, TOP, 2, LOW - TOP);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={ref} className={a.sandClock} aria-hidden="true" />;
}
