"use client";
// Karman's own quiz icons: one 1.75 stroke on a 24 grid, currentColor only (spec: Look, Motion).
import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { useShellMotion, useStateTransition } from "../motion";

export type IconProps = { state?: "on" | "off"; size?: number; title?: string };

function Svg({
  size = 20,
  title,
  children,
}: {
  size?: number;
  title?: string;
  children: ReactNode;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : "true"}
      role={title ? "img" : undefined}
    >
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}

/** Ribbon drops with a small overshoot when on, lifts when off. */
export function BookmarkIcon({ state = "off", ...p }: IconProps) {
  const t = useStateTransition(true);
  const on = state === "on";
  return (
    <Svg {...p}>
      <motion.path
        d="M7 3.5h10v17l-5-3.6-5 3.6z"
        initial={false}
        animate={{ y: on ? 0 : -1.5, fillOpacity: on ? 1 : 0 }}
        fill="currentColor"
        transition={t}
      />
    </Svg>
  );
}

/**
 * Asking the tutor: a raised hand (founder, 2026-11-08, in place of the flag). When on, the hand
 * lifts, gives one small wave and two short strokes appear beside it.
 */
export function RaiseHandIcon({ state = "off", ...p }: IconProps) {
  const t = useStateTransition(true);
  const { reduced } = useShellMotion();
  const on = state === "on";
  return (
    <Svg {...p}>
      <motion.g
        initial={false}
        animate={{ y: on ? -1.5 : 0.5, rotate: on && !reduced ? [0, -8, 6, 0] : 0 }}
        style={{ originX: "50%", originY: "100%" }}
        transition={{ ...t, rotate: { type: "tween", duration: 0.55, ease: "easeInOut" } }}
      >
        <path d="M8.5 12.5V7a1.5 1.5 0 0 1 3 0v5" />
        <path d="M11.5 11.5V5a1.5 1.5 0 0 1 3 0v6.5" />
        <path d="M14.5 11.5V6.5a1.5 1.5 0 0 1 3 0v7" />
        <path d="M17.5 10a1.5 1.5 0 0 1 3 0v4.5a7 7 0 0 1-7 7h-.8a6 6 0 0 1-4.5-2l-3.5-4a1.6 1.6 0 0 1 2.4-2.1l1.4 1.5V12.5" />
      </motion.g>
      <motion.path
        d="M3.5 6.5l1.6 1.2M5 3.5l.9 1.8"
        initial={false}
        animate={{ opacity: on ? 1 : 0, scale: on ? 1 : 0.6 }}
        style={{ originX: "100%", originY: "100%" }}
        transition={t}
      />
    </Svg>
  );
}

/** Bluebook's mark for review: a tag whose corner flips in. */
export function ReviewMarkIcon({ state = "off", ...p }: IconProps) {
  const t = useStateTransition();
  const on = state === "on";
  return (
    <Svg {...p}>
      <path d="M5 4h10l4 4v12H5z" />
      <motion.path
        d="M15 4v4h4z"
        initial={false}
        animate={{ scale: on ? 1 : 0, fillOpacity: on ? 1 : 0 }}
        style={{ originX: 1, originY: 0 }}
        fill="currentColor"
        transition={t}
      />
      <motion.path
        d="M9 12.5l2 2 4-4"
        initial={false}
        animate={{ pathLength: on ? 1 : 0 }}
        transition={t}
      />
    </Svg>
  );
}

/** Crossing out an answer (founder, 2026-12-09): an answer's bubble with a line through it, the
 *  small button inside each choice. Fuller once the choice is crossed out. */
export function CrossOutIcon({ state = "off", ...p }: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="6.5" fill="currentColor" fillOpacity={state === "on" ? 0.22 : 0} />
      <path d="M3.5 12h17" />
    </Svg>
  );
}

/** The cap slides off when the pencil is on and snaps back when off. */
export function PenIcon({ state = "off", tip, ...p }: IconProps & { tip?: string }) {
  const t = useStateTransition(true);
  const on = state === "on";
  return (
    <Svg {...p}>
      {/* a pencil on its point; picked up, it tips a little and its point takes the ink's colour */}
      <motion.g
        initial={false}
        animate={{ rotate: on ? -10 : 0 }}
        transition={t}
        style={{ transformOrigin: "5px 19px" }}
      >
        <path d="M5 19l1-4.200L16.300 4.500a2.100 2.100 0 0 1 3 3L9.200 18z" />
        <path d="M14.300 6.500l3.200 3.200" />
        <path d="M6 14.800l3.200 3.200" />
        <path
          d="M5 19l1.900-.5-1.400-1.400z"
          fill={tip ?? "currentColor"}
          stroke={tip ?? "currentColor"}
        />
      </motion.g>
      {/* a small scribble under the point, drawn while the pointer rests on the tool
          (tool-motion.module.css); not there otherwise */}
      <path
        data-draw="scribble"
        pathLength={1}
        d="M8 22.3c1.1-1.5 1.9-1.5 2.4 0s1.3 1.5 2.4 0 1.3-1.5 2.4 0 1.3 1.5 2.4 0"
        stroke={tip ?? "currentColor"}
        strokeWidth={1.5}
      />
    </Svg>
  );
}

export function EraserIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4 15.5l9-9 6.5 6.5-7 7H8z" />
      <path d="M8.5 11l6.5 6.5M12 20h8" />
    </Svg>
  );
}

export function UndoIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M9 8H5V4" />
      <path d="M5.5 8a8 8 0 1 1-1 7" />
    </Svg>
  );
}

export function RedoIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M15 8h4V4" />
      <path d="M18.5 8a8 8 0 1 0 1 7" />
    </Svg>
  );
}

/** A bin: what removes a highlight. */
export function TrashIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4.5 7h15M9.500 7V4.800h5V7" />
      <path d="M6.500 7l.800 11.200a1.500 1.500 0 0 0 1.500 1.300h6.400a1.500 1.500 0 0 0 1.500-1.300L17.500 7" />
      <path d="M10.200 11v5M13.800 11v5" />
    </Svg>
  );
}

/** A slip of paper with a turned corner: a note on a highlight. */
export function NoteIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M5 5.500a1.500 1.500 0 0 1 1.500-1.500h11A1.500 1.500 0 0 1 19 5.500V14l-5 5H6.500A1.500 1.500 0 0 1 5 17.500z" />
      <path d="M19 14h-3.500a1.500 1.500 0 0 0-1.500 1.500V19" />
      <path d="M8.500 8.500h7M8.500 12h4" />
    </Svg>
  );
}

/** A plain cross: closes a sheet. (CrossIcon is the wrong-answer mark, and draws itself.) */
export function CloseIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M6.500 6.500l11 11M17.500 6.500l-11 11" />
    </Svg>
  );
}

export function CalculatorIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M8 7h8M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01" />
    </Svg>
  );
}

export function ReferenceIcon(p: IconProps) {
  return (
    <Svg {...p}>
      {/* an open book */}
      <path d="M12 6.200C10 5 7 4.600 4 5v14c3-.4 6 0 8 1.200 2-1.200 5-1.600 8-1.200V5c-3-.4-6 0-8 1.200z" />
      <path d="M12 6.200v14" />
    </Svg>
  );
}

/** A hint: a small light bulb; lit (filled softly) once the hint is open. */
export function HintIcon({ state = "off", ...p }: IconProps) {
  const on = state === "on";
  return (
    <Svg {...p}>
      <path
        d="M9 17.5h6M10 20.5h4M12 3.5a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.300 1.100 2.200h5c0-.9.4-1.700 1.100-2.200A6 6 0 0 0 12 3.500z"
        fill="currentColor"
        fillOpacity={on ? 0.28 : 0}
      />
    </Svg>
  );
}

/** Three lines, each its own path so they can draw in one after another on hover. */
export function MoreIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path data-draw="line" pathLength={1} d="M4 7h16" />
      <path data-draw="line" pathLength={1} d="M4 12h11" />
      <path data-draw="line" pathLength={1} d="M4 17h7" />
    </Svg>
  );
}

export function ClockIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="13" r="7.5" />
      <path d="M12 9v4l2.5 2M10 3h4" />
    </Svg>
  );
}

/** Our own drawn flame for streaks; it flares once when it appears. */
export function FlameIcon(p: IconProps) {
  const { reduced } = useShellMotion();
  return (
    <Svg {...p}>
      <motion.path
        d="M12 21c-3.6 0-6-2.4-6-5.6 0-3.5 3-5.2 3.4-8.9 2.4 1.6 3.4 3.6 3.2 5.5 1-.6 1.7-1.6 1.9-2.9 1.7 1.5 3.5 3.6 3.5 6.3 0 3.2-2.4 5.6-6 5.6z"
        initial={reduced ? false : { scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        style={{ originY: 1 }}
        transition={useStateTransition(true)}
      />
    </Svg>
  );
}

/** The tick draws itself. */
export function TickIcon(p: IconProps) {
  const { reduced } = useShellMotion();
  return (
    <Svg {...p}>
      <motion.path
        d="M5 12.5l4.5 4.5L19 7.5"
        initial={reduced ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
      />
    </Svg>
  );
}

/** The cross draws one stroke, then the other. */
export function CrossIcon(p: IconProps) {
  const { reduced } = useShellMotion();
  return (
    <Svg {...p}>
      <motion.path
        d="M6.5 6.5l11 11"
        initial={reduced ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.18 }}
      />
      <motion.path
        d="M17.5 6.5l-11 11"
        initial={reduced ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.18, delay: 0.12 }}
      />
    </Svg>
  );
}

/** Exit: a plain close mark. */
export function ExitIcon(p: IconProps) {
  return (
    <Svg {...p}>
      {/* the plain sign for leaving: a doorway, and an arrow going out of it */}
      <path d="M9.500 20.500H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2h3.500" />
      <path d="M15.500 16.500l4.500-4.500-4.500-4.500" />
      <path d="M20 12H9.500" />
    </Svg>
  );
}

/** Highlighter: a chisel marker over a stroke of colour. */
export function HighlightIcon(p: IconProps) {
  return (
    <Svg {...p}>
      {/* a slim marker with a slanted tip, laying down a wide stroke */}
      <path d="M16.400 4.400l3.200 3.200-8 8-3.200-3.200z" />
      <path d="M8.400 12.400l-2.300 4.300 1.200 1.200 4.300-2.300" />
      <path d="M14.200 6.600l3.200 3.200" />
      <path d="M3.500 20.500h10" strokeWidth={3.4} opacity={0.45} />
      {/* a fresh stroke laid down over it while the pointer rests on the tool */}
      <path
        data-draw="fresh"
        pathLength={1}
        d="M3.500 20.500h10"
        strokeWidth={3.4}
        strokeLinecap="butt"
        opacity={0.8}
      />
    </Svg>
  );
}

/** Hide the clock: an eye, struck through once hidden. */
export function EyeIcon({ state = "on", ...p }: IconProps) {
  return (
    <Svg {...p}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
      {state === "off" && <path d="M4 4l16 16" />}
    </Svg>
  );
}

export function ChevronIcon({
  dir = "right",
  ...p
}: IconProps & { dir?: "left" | "right" | "up" }) {
  const d = dir === "left" ? "M15 5l-7 7 7 7" : dir === "up" ? "M5 15l7-7 7 7" : "M9 5l7 7-7 7";
  return (
    <Svg {...p}>
      <path d={d} />
    </Svg>
  );
}
