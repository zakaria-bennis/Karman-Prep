"use client";

/*
 * The home page's flown landscape behind every portal (founder, 2026-11-12: "on all the websites,
 * sub pages, portals, and homepage"). The same engine as the public site (lib/flight, SiteFlight):
 * scrolling flies a stretch of the route, and day or night follows the portal's mode
 * (`data-kp-mode` on the root, which follows the device unless somebody flipped the switch).
 * Reduce motion, the device's or the one in Settings, holds it still. The engine loads in its own
 * chunk after the page is up; a browser that cannot draw it keeps the plain sky behind.
 */
import { useEffect, useLayoutEffect, useRef } from "react";
import type { FlightOptions, FlightSky } from "@/lib/flight/engine";
import { MOTION_EVENT, prefersStill } from "@/lib/painting/motion";

/** The stretch every portal flies: late morning over the valleys, calm behind dense pages. */
export const PORTAL_ROUTE: [number, number] = [0.3, 0.5];

/** A carried landscape between two screens of one page (see `carry`): its canvas, still drawing, and
 *  how to put it away if no screen takes it. */
let parked: {
  canvas: HTMLCanvasElement;
  key: string;
  wake: () => void;
  /** Parked (true) it holds its last frame and no longer keeps the page's landscape still. */
  park: (on: boolean) => void;
  release: () => void;
  timer: ReturnType<typeof setTimeout>;
} | null = null;
/** How long a carried landscape waits for the next screen before it is put away. */
const PARK_MS = 1500;
/** A quiz's world holds its last frame this long after the page last scrolled (engine `restAfter`). */
export const QUIZ_REST_MS = 6000;

/** The landscape now drawing on each canvas, and the canvases whose graphics context was given back. */
const owner = new WeakMap<HTMLCanvasElement, object>();
const spent = new WeakSet<HTMLCanvasElement>();

/** Gives a put-away landscape's graphics memory back now, rather than whenever the browser collects the
 *  old context: on a phone, screens come and go faster than that. Left alone while a newer landscape
 *  draws on the same canvas. A canvas given back is never drawn on again (see `fresh`). */
function lose(canvas: HTMLCanvasElement, who: object) {
  if (owner.get(canvas) !== who) return;
  owner.delete(canvas);
  spent.add(canvas);
  canvas.getContext("webgl")?.getExtension("WEBGL_lose_context")?.loseContext();
}

/** The canvas to draw on: this one, or a new one in its place if its context was given back. */
function fresh(canvas: HTMLCanvasElement): HTMLCanvasElement {
  if (!spent.has(canvas)) return canvas;
  const next = document.createElement("canvas");
  canvas.replaceWith(next);
  return next;
}

export default function PortalFlight({
  route = PORTAL_ROUTE,
  sky,
  world,
  carry = false,
}: {
  /** Hand the live landscape to the next screen that also carries it (the quiz screens: the exam's
   *  start, its questions and its result are one unbroken world), instead of starting it again. */
  carry?: boolean;
  /** The endless world instead of the fixed route (see FlightOptions.world). */
  world?: FlightOptions["world"];
  route?: [number, number];
  /** The visitor's own weather, when the page follows it. */
  sky?: () => FlightSky | null;
}) {
  const [from, to] = route;
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const skyNow = useRef(sky);
  const worldNow = useRef(world);
  useEffect(() => {
    skyNow.current = sky;
    worldNow.current = world;
  }, [sky, world]);
  const worldKey = JSON.stringify(world ?? null);

  // a layout effect, so a carried canvas is moved across before the next screen is painted
  useLayoutEffect(() => {
    const root = document.documentElement;
    const stage = host.current;
    const el = canvas.current;
    if (!stage || !el) return;
    const key = `${from},${to},${worldKey}`;
    let disposed = false;
    let dispose: (() => void) | null = null;
    let live: HTMLCanvasElement = el;
    let wake = () => {};
    let park: (still: boolean) => void = () => {};
    const leave = () => {
      disposed = true;
      if (!carry || !dispose) return dispose?.();
      if (parked) {
        clearTimeout(parked.timer);
        parked.release();
      }
      const release = dispose;
      const mine = live;
      park(true);
      parked = {
        canvas: mine,
        key,
        wake,
        park,
        release,
        timer: setTimeout(() => {
          if (parked?.canvas !== mine) return;
          parked = null;
          release();
        }, PARK_MS),
      };
    };
    const kept = carry && parked?.key === key ? parked : null;
    if (kept) {
      parked = null;
      clearTimeout(kept.timer);
      const painted = kept.canvas.parentElement?.hasAttribute("data-painted");
      el.replaceWith(kept.canvas);
      // the ref follows it, so an effect run again draws on the canvas on the page, not the old one
      canvas.current = kept.canvas;
      live = kept.canvas;
      dispose = kept.release;
      wake = kept.wake;
      park = kept.park;
      if (painted) stage.setAttribute("data-painted", "");
      kept.park(false);
      kept.wake();
      return leave;
    }
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");

    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
    };
    const later = (fn: () => void) =>
      w.requestIdleCallback ? w.requestIdleCallback(fn, { timeout: 500 }) : setTimeout(fn, 80);

    later(async () => {
      if (disposed) return;
      try {
        const { Flight } = await import("@/lib/flight/engine");
        if (disposed) return;
        const on = fresh(el);
        if (on !== el) canvas.current = on;
        live = on;
        const flight = new Flight(on, {
          still: prefersStill,
          night: () => root.getAttribute("data-kp-mode") === "dark",
          settled: () => root.hasAttribute("data-kp-settled"),
          route: [from, to],
          sky: () => skyNow.current?.() ?? null,
          world: worldNow.current,
          // a carried world is a quiz's, drawn over the portal: the portal's own landscape rests
          front: carry,
          // and it rests while a question is read and answered: only scrolling wakes it
          restAfter: carry ? QUIZ_REST_MS : undefined,
          // the canvas may have been carried to another screen's backdrop by then
          onReady: () => (on.parentElement ?? stage).setAttribute("data-painted", ""),
        });
        if (!flight.start()) return;
        owner.set(on, flight);
        wake = () => flight.wake();
        park = (still) => flight.park(still);
        const mode = new MutationObserver(wake);
        mode.observe(root, {
          attributes: true,
          attributeFilter: ["data-kp-mode", "data-kp-settled"],
        });
        window.addEventListener(MOTION_EVENT, wake);
        reduce.addEventListener("change", wake);
        dispose = () => {
          mode.disconnect();
          window.removeEventListener(MOTION_EVENT, wake);
          reduce.removeEventListener("change", wake);
          flight.dispose();
          lose(on, flight);
        };
      } catch (error) {
        console.error("[portal-flight] the landscape could not load", error);
      }
    });
    return leave;
  }, [from, to, worldKey, carry]);

  return (
    <div ref={host} className="kp-backdrop kp-flight" aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
