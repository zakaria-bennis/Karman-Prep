"use client";

// Karman with a feeling: he acts it once with his face and ears, then rests at his everyday face. A student who asked
// for less motion, or has pinched in to read, sees the feeling's best moment held still. He is never shown during a
// question, and never twice on one screen.
import { useEffect, useId, useMemo, useRef, type ReactNode } from "react";
import { usePinched } from "@/components/learn/quiz-shell/use-pinched";
import { useStill } from "@/lib/painting/useStill";
import type { MakeHat, Worn } from "../animals/kinds";
import { FaceArt } from "./FaceArt";
import { ACTS, lasts, poseAt, type Feeling } from "./acts";
import { face, swinging, type Swing } from "./face";
import { hatOn, hatted, restingIn } from "./hat";
import type { Pose } from "./pose";

export type { Feeling } from "./acts";

/** Puts each part's attributes on the screen, touching only what changed since the last time. */
function painter(svg: SVGSVGElement, id: string, hat?: MakeHat) {
  const nodes = new Map<string, Element>();
  svg.querySelectorAll("[data-part]").forEach((el) => nodes.set(el.getAttribute("data-part")!, el));
  const worn = [...svg.querySelectorAll("[data-hat]")].map(
    (el) => [el, el.getAttribute("data-hat") as keyof Worn] as const
  );
  // the clip a hat asks for is his outline, drawn a second time
  const outline = svg.querySelector(`#${id}skull path`);
  return (pose: Pose, swing?: Swing) => {
    const parts = face(hat ? hatted(pose) : pose, swing);
    if (hat) {
      const on = hatOn(hat, pose, id, swing);
      for (const [el, where] of worn) el.innerHTML = on[where];
      outline?.setAttribute("d", String(parts.rim.d));
    }
    for (const [name, el] of nodes)
      for (const [key, value] of Object.entries(parts[name]))
        if (el.getAttribute(key) !== String(value)) el.setAttribute(key, String(value));
  };
}

/** His width: `size` pixels, and on a phone 390 wide `narrow` of them. */
export const widthOf = (size: number, narrow = size) =>
  narrow === size ? size : `min(${size}px, ${((narrow / 390) * 100).toFixed(1)}vw)`;

export function Karman({
  feeling,
  size,
  narrow,
  start = true,
  wait = 0.25,
  className,
  hat,
  children,
}: {
  feeling: Feeling;
  /** How wide his drawing is, in pixels, and how wide on a phone. */
  size: number;
  narrow?: number;
  /** He waits at rest until this is true, then `wait` seconds more. */
  start?: boolean;
  wait?: number;
  className?: string;
  /** A hat made for his head (animals/brims.ts). */
  hat?: MakeHat;
  /** What he wears (accessories.tsx), which moves with his head. */
  children?: ReactNode;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const id = useId().replace(/[^\w-]/g, "");
  const reduced = useStill();
  const pinched = usePinched();
  const still = reduced || pinched;
  useEffect(() => {
    if (!svg.current) return;
    const paint = painter(svg.current, id, hat);
    if (still) return paint(poseAt(feeling, ACTS[feeling].held));
    if (!start) return paint(poseAt(feeling, 0));
    const swing = swinging();
    const end = lasts(feeling);
    let t = -wait;
    let last: number | null = null;
    let frame = 0;
    const step = (now: number) => {
      // a page left in the background holds him where he was
      const dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now;
      t += dt;
      const pose = poseAt(feeling, Math.max(0, Math.min(t, end)));
      paint(pose, swing(pose, dt));
      // the ears settle for a moment after he does
      if (t < end + 0.6) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [feeling, start, wait, still, id, hat]);
  const atRest = useMemo(() => (hat ? restingIn(hat, id) : null), [hat, id]);
  return (
    <svg
      ref={svg}
      className={className}
      viewBox="-60 -112 120 128"
      data-feeling={feeling}
      aria-hidden="true"
      focusable="false"
      // a chat's or a button's own icon styles must not outline him
      style={{
        display: "block",
        width: widthOf(size, narrow),
        height: "auto",
        aspectRatio: "120 / 128",
        overflow: "visible",
        stroke: "none",
      }}
    >
      <FaceArt id={id} {...atRest}>
        {children}
      </FaceArt>
    </svg>
  );
}
