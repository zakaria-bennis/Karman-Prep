"use client";
// From the last question into the ending (founder, 2026-11-19: "a crazy good animation ... right as
// you submit your last question"; then: the shatter only, and "a singularity animation that
// explodes into the final card"). The last question is the player's own live quiz screen, still
// drawn underneath (PlayLayer.tsx); the ending (ActivityEnd.tsx) mounts over it, unseen, and this
// carries the screen away at once:
//   singularity  the screen is pulled into a black hole that collapses to a point and explodes into
//                the ending (introSingularity.ts)
//   shatter      the glass breaks into shards that close up into the ring (introShatter.ts)
// The moment the screen is drawn on the canvas it is taken (onTaken: its glass hidden, its landscape
// kept); the ending begins to open when the transition lands (onLanded) and the layer goes when it
// is over (onGone). The ending plays none of it when less motion is asked for.
import { useEffect, useRef, type RefObject } from "react";
import type { Run } from "./introKit";
import { shatter } from "./introShatter";
import { singularity } from "./introSingularity";
import q from "./intro.module.css";
import { onStill } from "@/lib/painting/motion";

export const INTROS = { singularity, shatter } as const;
export type IntroKind = keyof typeof INTROS;

/** The longest it may take to carry the screen away, from then to hand over, and from then to be gone. The
 *  transition's own times (introSingularity.ts), with the most it may lag behind and a little more. */
const LONGEST = { taken: 3000, landed: 2400, gone: 2800 } as const;

export function Intro({
  kind,
  card,
  target,
  onTaken,
  onLanded,
  onGone,
}: {
  kind: IntroKind;
  /** The quiz screen to carry away (the player's `[data-quiz-shell]`). */
  card: HTMLElement;
  /** The ending's ring, where the transition ends. */
  target: RefObject<SVGSVGElement | null>;
  onTaken: () => void;
  onLanded: () => void;
  onGone: () => void;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  // the latest handlers, so a parent's new functions never restart the transition
  const told = useRef({ onTaken, onLanded, onGone });
  useEffect(() => {
    told.current = { onTaken, onLanded, onGone };
  }, [onTaken, onLanded, onGone]);

  useEffect(() => {
    const host = layer.current;
    if (!host) return;
    // from here the quiz is only a picture: presses go through to the ending
    card.style.pointerEvents = "none";
    const said = { taken: false, landed: false, gone: false };
    let timer = 0;
    let stop = () => {};
    const within = (ms: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(end, ms);
    };
    const taken = () => {
      if (said.taken) return;
      said.taken = true;
      within(LONGEST.landed);
      told.current.onTaken();
    };
    const landed = () => {
      if (said.landed) return;
      said.landed = true;
      within(LONGEST.gone);
      told.current.onLanded();
    };
    const gone = () => {
      if (said.gone) return;
      said.gone = true;
      window.clearTimeout(timer);
      told.current.onGone();
    };
    /** Straight to the ending, from wherever it is. */
    function end() {
      if (said.gone) return;
      stop();
      taken();
      landed();
      gone();
    }
    const left = () => document.hidden && end();
    within(document.hidden ? 0 : LONGEST.taken);
    document.addEventListener("visibilitychange", left);
    // less motion on the way: the ending is simply there
    const off = onStill(end);
    // its canvas is put in the layer by the transition; this event does not rise, so it is caught on its way down
    host.addEventListener("webglcontextlost", end, true);
    const run: Run = INTROS[kind];
    stop = run({
      card,
      host,
      flash: flash.current,
      veil: veil.current,
      ring: target.current?.getBoundingClientRect() ?? null,
      onTaken: taken,
      onLanded: landed,
      onGone: gone,
      onFail: end,
    });
    return () => {
      off();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", left);
      host.removeEventListener("webglcontextlost", end, true);
      stop();
    };
  }, [kind, card, target]);

  return (
    <div className={q.layer} ref={layer} aria-hidden="true">
      <div className={q.veil} ref={veil} />
      <div className={q.flash} ref={flash} />
    </div>
  );
}
