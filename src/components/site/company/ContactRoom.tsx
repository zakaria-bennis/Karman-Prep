"use client";

// The writing room behind the Contact page (founder, 2026-12-29: "writing room", picked from three): the inside of our
// cabin, with letters on a cord and Karman's portrait. It is a saved picture, not a live scene: on a phone the
// conversation scrolls over it, and a picture costs that scroll nothing. Only small things move on it: the letters sway,
// snow falls outside (snow.ts), and the lamp breathes. There is one picture for each shape of screen, so what matters
// stands beside the phone, or in the gaps of the conversation. The pictures, and the places in contact-room.json, are
// made together by scripts/site/contact-room/make.mjs. Styles: contact-room.css.
import { useEffect, useRef, type CSSProperties } from "react";
import { cover, onZoom, zoomed } from "@/lib/flight/hold";
import { loadAhead } from "@/lib/themes/sky-turn";
import { stillChosen } from "@/lib/painting/motion";
import places from "./contact-room.json";
import { snowfall, type Snow } from "./snow";

type Shape = keyof typeof places;
type Hour = "day" | "night";
const SHAPES = Object.keys(places) as Shape[];
/** ContactChat says so when a message has really been sent. */
export const POSTED = "karman:posted";
/** A change of light waits this long at most for the other picture. */
const PATIENCE_MS = 700;

const pct = (v: number) => `${(v * 100).toFixed(2)}%`;
const file = (name: string) => `/site/contact/${name}.webp`;

/** Each letter leans its own way and sways in its own time. */
function letterStyle([x, y]: number[], size: number, i: number) {
  const own = (k: number) => (i * 0.618 * k + 0.31) % 1;
  return {
    left: pct(x),
    top: pct(y),
    width: pct(size * 1.2),
    "--paper": i % 3,
    "--lean": `${(own(1) * 5 - 2.5).toFixed(2)}deg`,
    "--slow": `${(4.6 + own(2) * 2.6).toFixed(2)}s`,
    "--quick": `${(2.9 + own(3) * 1.5).toFixed(2)}s`,
    "--from": `${(-own(5) * 9).toFixed(2)}s`,
  } as CSSProperties;
}

function Stage({ shape }: { shape: Shape }) {
  const { letters, size, pane, lamp } = places[shape];
  const [left, top, right, bottom] = pane;
  return (
    <div className="ct-stage" data-shape={shape}>
      <canvas
        className="ct-snow"
        style={{
          left: pct(left),
          top: pct(top),
          width: pct(right - left),
          height: pct(bottom - top),
        }}
      />
      <i
        className="ct-glow"
        style={{ left: pct(lamp[0]), top: pct(lamp[1]), width: pct(size * 7) }}
      />
      {letters.map((at, i) => (
        <div
          key={i}
          className="ct-letter"
          data-new={i === letters.length - 1 || undefined}
          style={letterStyle(at, size, i)}
        >
          <i />
        </div>
      ))}
    </div>
  );
}

export default function ContactRoom() {
  const root = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLElement>(null);

  useEffect(() => {
    const room = root.current;
    const ks = document.getElementById("ks");
    if (!room || !ks || !end.current) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const hour = (): Hour => (ks.dataset.mode === "light" ? "day" : "night");
    const stage = () =>
      [...room.querySelectorAll<HTMLElement>(".ct-stage")].find((s) => s.offsetWidth) ?? null;
    const off = new AbortController();
    const { signal } = off;

    /* the snow: one canvas, for the shape that shows */
    let snow: Snow | null = null;
    let snowing: HTMLElement | null = null;
    let seen = true;
    const pace = () => {
      const moves = seen && !document.hidden && !zoomed() && !reduce.matches && !stillChosen();
      room.toggleAttribute("data-rest", !moves);
      const at = stage();
      if (moves && at && at !== snowing) {
        snow?.stop();
        snow = null;
        snowing = at;
        const glass = new Image();
        glass.src = file(`glass-${at.dataset.shape}`);
        void glass.decode().then(
          () => {
            const canvas = at.querySelector("canvas");
            if (signal.aborted || snowing !== at || !canvas) return;
            snow = snowfall(canvas, glass);
            canvas.dataset.falling = "";
            pace();
          },
          () => {} // no snow then: the room is whole without it
        );
      }
      snow?.run(moves);
      /* held still for good, it is gone: the picture has its own weather */
      const canvas = snowing?.querySelector("canvas");
      if (snow) canvas?.toggleAttribute("data-falling", !reduce.matches && !stillChosen());
    };
    document.addEventListener("visibilitychange", pace, { signal });
    document.addEventListener("karman:motion", pace, { signal });
    reduce.addEventListener("change", pace, { signal });
    addEventListener("resize", pace, { passive: true, signal });
    onZoom(pace, signal);

    /* while the room fills the screen, the valley behind it need not be drawn */
    let uncover: (() => void) | null = null;
    const full = (on: boolean) => {
      room.toggleAttribute("data-full", on);
      if (on) uncover ??= cover();
      else {
        uncover?.();
        uncover = null;
      }
    };
    const eye = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting, boundingClientRect } of entries)
        if (target === room) {
          seen = isIntersecting;
          pace();
        } else full(!isIntersecting && boundingClientRect.top > 0);
    });
    eye.observe(room);
    eye.observe(end.current);

    /* the light changes with the page's switch, once the other picture is here: until then the room keeps its old one */
    const other = () => (hour() === "day" ? "night" : "day");
    const picture = (h: Hour) => file(`room-${stage()?.dataset.shape ?? "wide"}-${h}`);
    room.dataset.hour = hour();
    const turn = () => {
      const next = hour();
      if (room.dataset.hour === next) return;
      const get = [picture(next), file(`letters-${next}`)].map((src) => {
        const image = new Image();
        image.src = src;
        return image.decode().catch(() => {});
      });
      const late = new Promise((done) => setTimeout(done, PATIENCE_MS));
      void Promise.race([Promise.all(get), late]).then(() => {
        if (!signal.aborted && hour() === next) room.dataset.hour = next;
      });
    };
    const mode = new MutationObserver(turn);
    mode.observe(ks, { attributes: true, attributeFilter: ["data-mode"] });
    /* a hand on its way to the switch has the other picture fetched */
    const ready = () => {
      loadAhead(picture(other()));
      loadAhead(file(`letters-${other()}`));
    };
    for (const b of ks.querySelectorAll(".theme"))
      for (const type of ["pointerenter", "focus"])
        b.addEventListener(type, ready, { once: true, signal });

    /* a message went out: its letter is pegged to the cord */
    document.addEventListener(POSTED, () => room.setAttribute("data-posted", ""), { signal });

    return () => {
      off.abort();
      eye.disconnect();
      mode.disconnect();
      snow?.stop();
      uncover?.();
    };
  }, []);

  return (
    <div className="ct-room" ref={root} aria-hidden="true">
      <div className="ct-view">
        {SHAPES.map((shape) => (
          <Stage key={shape} shape={shape} />
        ))}
      </div>
      <i className="ct-end" ref={end} />
    </div>
  );
}
