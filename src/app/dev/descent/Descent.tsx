"use client";
// The descent (founder, 2026-12-05): on the home page the page's scroll is a camera coming down from
// space (dark) or the upper air (light), tilted 30° down, through the clouds, leveling out in a valley
// among mountains at sunrise or sunset. Other pages and the portal sit in the same valley afterwards.
//
// How it is drawn: every layer is a canvas painted once. The scroll only changes each layer's transform
// and opacity. Where the browser can, that is a CSS scroll-driven animation, which runs on the
// compositor and keeps moving even while the page's own scripts are busy; elsewhere a frame loop sets
// the same values. Only small things in the valley stir by themselves (mist, the river's light, the
// clouds overhead), and nothing moves under reduced motion. Dev only (/dev/descent).
import { useEffect, useRef, type CSSProperties } from "react";
import { MOMENTS, fogAt, layerAt, pageLayerAt, type LayerState } from "./journey";
import { limbY, paintedLayers, type Ctx, type Layer } from "./layers";
import { skyFor, type Mode, type Time } from "./palettes";
import { photoLayers } from "./photo";
import "../backdrops/backdrops.css";
import "./descent.css";

export type Look = "paint" | "photo";
/** journey = the home page's full descent; page = a subpage after it; still / barely = the portal */
export type Stay = "journey" | "page" | "still" | "barely";

const STEPS = 60;
const tf = (s: LayerState) => `translate3d(0,${s.y.toFixed(1)}px,0) scale(${s.scale.toFixed(4)})`;

export default function Descent({
  look,
  mode,
  time,
  stay,
  still,
}: {
  look: Look;
  mode: Mode;
  time: Time;
  stay: Stay;
  still: boolean;
}) {
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current!;
    const sky = skyFor(mode, time);
    const dark = mode === "dark";
    const reduce = still || matchMedia("(prefers-reduced-motion: reduce)").matches;
    stage.toggleAttribute("data-still", reduce || stay === "still");
    stage.toggleAttribute("data-slow", stay === "barely" || stay === "page");
    stage.toggleAttribute("data-journey", stay === "journey" && !reduce);
    let disposed = false;
    let cleanup = () => {};

    const build = () => {
      cleanup();
      stage.replaceChildren();
      stage.removeAttribute("data-painted");
      const W = innerWidth;
      const H = innerHeight;
      const ctx: Ctx = { W, H, sky, dark, phone: W < 700 };
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      const all = look === "photo" ? photoLayers(ctx) : paintedLayers(ctx);
      // after the home page, only the valley is left
      const layers = stay === "journey" ? all : all.filter((l) => l.scene === "valley");

      const els = layers.map((l) => {
        const wrap = document.createElement("div");
        wrap.className = "ds-wrap";
        const w = l.width ?? W;
        const left = l.left ?? 0;
        Object.assign(wrap.style, {
          left: `${left}px`,
          top: `${l.top}px`,
          width: `${w}px`,
          height: `${l.height}px`,
          transformOrigin:
            l.scene === "orbit"
              ? `${W * 0.45 - left}px ${limbY(ctx) - l.top}px`
              : l.scene === "sea"
                ? `50% ${H * 0.8 - l.top}px`
                : `50% ${H - l.top}px`,
        });
        const canvas = document.createElement("canvas");
        canvas.className = `ds-layer${l.life ? ` ${l.life}` : ""}`;
        wrap.append(canvas);
        stage.append(wrap);
        return { l, wrap, canvas, w };
      });
      const fog = document.createElement("div");
      fog.className = "ds-wrap ds-fog";
      if (stay === "journey") stage.append(fog);

      /* -------------------------------------------- painting: the first view now, the rest when idle */
      const t0 = performance.now();
      const paint = async (e: (typeof els)[number]) => {
        const res = e.l.res * dpr;
        e.canvas.width = Math.max(1, Math.round(e.w * res));
        e.canvas.height = Math.max(1, Math.round(e.l.height * res));
        const g = e.canvas.getContext("2d")!;
        g.setTransform(res, 0, 0, res, 0, 0);
        try {
          await e.l.paint(g, e.w, e.l.height);
        } catch {
          // a photo that did not load leaves its layer empty; the others still paint
          stage.setAttribute("data-failed", String(+(stage.getAttribute("data-failed") ?? 0) + 1));
          return;
        }
        if (!disposed) e.canvas.classList.add("ds-in");
      };
      const firstOnes = els.filter((e) => e.l.first || stay !== "journey");
      const rest = els.filter((e) => !firstOnes.includes(e));
      void (async () => {
        for (const e of firstOnes) await paint(e);
        const idle =
          window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 16) as unknown as number);
        let i = 0;
        const step = async () => {
          if (disposed) return;
          const e = rest[i++];
          if (!e) {
            stage.setAttribute("data-painted", `${Math.round(performance.now() - t0)}`);
            return;
          }
          await paint(e);
          idle(() => void step(), { timeout: 400 });
        };
        void step();
      })();

      /* -------------------------------------------- the camera */
      const stateAt = (l: Layer, p: number): LayerState =>
        stay === "journey"
          ? layerAt(l.scene, l.k, p, H)
          : stay === "page"
            ? pageLayerAt(l.k, p, H)
            : { y: 0, scale: 1, opacity: 1 };
      const apply = (p: number) => {
        for (const e of els) {
          const s = stateAt(e.l, p);
          e.wrap.style.transform = tf(s);
          e.wrap.style.opacity = s.opacity.toFixed(3);
        }
        fog.style.opacity = (fogAt(p) * 0.95).toFixed(3);
        stage.setAttribute("data-p", p.toFixed(3));
      };

      if (stay === "still" || stay === "barely") {
        apply(1);
        return;
      }
      const target = () => {
        const max = document.documentElement.scrollHeight - innerHeight;
        return max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
      };

      if (reduce) {
        // no movement: the five moments (or just the valley), swapped with a short fade
        const keys = stay === "journey" ? Object.values(MOMENTS) : [1];
        const nearest = (p: number) =>
          keys.reduce((a, b) => (Math.abs(b - p) < Math.abs(a - p) ? b : a), keys[0]);
        let shown = nearest(target());
        apply(shown);
        let timer = 0;
        const onScroll = () => {
          const m = nearest(target());
          if (m === shown) return;
          shown = m;
          clearTimeout(timer);
          stage.style.opacity = "0";
          timer = window.setTimeout(() => {
            apply(m);
            stage.style.opacity = "1";
          }, 220);
        };
        addEventListener("scroll", onScroll, { passive: true });
        cleanup = () => {
          removeEventListener("scroll", onScroll);
          clearTimeout(timer);
        };
        return;
      }

      if (CSS.supports("animation-timeline: scroll()")) {
        // the compositor drives it: one keyframe track per layer, sampled from the curve
        const rules: string[] = [];
        const track = (name: string, frame: (p: number) => string, steps: number) =>
          `@keyframes ${name}{${Array.from({ length: steps + 1 }, (_, s) => `${((s / steps) * 100).toFixed(2)}%{${frame(s / steps)}}`).join("")}}` +
          `.${name}{animation-name:${name};animation-timing-function:linear;animation-fill-mode:both;animation-duration:auto;animation-timeline:scroll(root block)}`;
        els.forEach((e, i) => {
          e.wrap.classList.add(`ds-k${i}`);
          rules.push(
            track(
              `ds-k${i}`,
              (p) => {
                const s = stateAt(e.l, p);
                return `transform:${tf(s)};opacity:${s.opacity.toFixed(3)}`;
              },
              STEPS
            )
          );
        });
        fog.classList.add("ds-kfog");
        rules.push(track("ds-kfog", (p) => `opacity:${(fogAt(p) * 0.95).toFixed(3)}`, STEPS * 2));
        const style = document.createElement("style");
        style.textContent = rules.join("\n");
        stage.append(style);
        stage.setAttribute("data-driver", "scroll-timeline");
        const onScroll = () => stage.setAttribute("data-p", target().toFixed(3));
        onScroll();
        addEventListener("scroll", onScroll, { passive: true });
        cleanup = () => removeEventListener("scroll", onScroll);
        return;
      }

      // otherwise a frame loop, only while the page is scrolling
      stage.setAttribute("data-driver", "frames");
      let raf = 0;
      let cur = target();
      const tick = () => {
        const t = target();
        cur += (t - cur) * 0.3;
        if (Math.abs(t - cur) < 0.0005) cur = t;
        apply(cur);
        raf = cur === t ? 0 : requestAnimationFrame(tick);
      };
      const onScroll = () => {
        if (!raf) raf = requestAnimationFrame(tick);
      };
      apply(cur);
      addEventListener("scroll", onScroll, { passive: true });
      cleanup = () => {
        removeEventListener("scroll", onScroll);
        cancelAnimationFrame(raf);
      };
    };

    build();
    let lastW = innerWidth;
    let lastH = innerHeight;
    let rt = 0;
    const onResize = () => {
      // a phone's address bar sliding is not a new size; a real change rebuilds
      if (Math.abs(innerWidth - lastW) < 40 && Math.abs(innerHeight - lastH) < 140) return;
      clearTimeout(rt);
      rt = window.setTimeout(() => {
        lastW = innerWidth;
        lastH = innerHeight;
        build();
      }, 300);
    };
    addEventListener("resize", onResize);
    return () => {
      disposed = true;
      cleanup();
      removeEventListener("resize", onResize);
      clearTimeout(rt);
    };
  }, [look, mode, time, stay, still]);

  return (
    <div
      ref={stageRef}
      className="bp-stage ds-stage"
      data-look={look}
      aria-hidden="true"
      style={
        {
          background: skyFor(mode, time).low[1],
          "--ds-fog": skyFor(mode, time).fog,
        } as CSSProperties
      }
    />
  );
}
