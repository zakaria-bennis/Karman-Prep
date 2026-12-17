// The phone keypad and the graph (owner decision, 2026-10-21). On a phone (a touch calculator
// under 450 by 495 px, the compact touch layout) the open keypad must not hide the graph:
// - the graph's view is centred above the part of the graph the open keypad covers (keypadInset,
//   measured from the full keypad and held while it stays open; GraphPanel moves the view);
// - a touch on the graph while the keypad is open shrinks it to a thin Show keypad bar and goes on
//   to pan, trace or open a label; the bar, a focused row or the keypad closing brings it back;
// - upright (the stacked layout), the list keeps the height it has above the full keypad, so the
//   graph grows into the space the bar frees and shrinks back with the keys (phoneKeypadState and
//   base.css; the tray's height change is the animation, and the view keeps its centre and scale).
// Desktop and tablet layouts keep the reference behaviour (a graph touch puts the keypad away).

import { useEffect, useLayoutEffect, useState, type RefObject } from "react";
import type { CalculatorEngine } from "@/lib/calculator/core/api/engine";

export interface PhoneKeypadOptions {
  phone: boolean;
  keypadOpen: boolean;
  engine: CalculatorEngine;
  graph: RefObject<HTMLElement | null>;
  keypad: RefObject<HTMLElement | null>;
  /** Re-measure when the container changes size. */
  sizeKey: string;
}

export interface PhoneKeypad {
  minimized: boolean;
  keypadInset: number;
  /** A pointer went down on the graph. */
  onGraphPointerDown(event: { pointerType: string }): void;
  restore(): void;
}

/**
 * The calculator root's data-phone-keypad: set only upright on a phone with the keypad open,
 * "open" with the keys and "bar" while the keypad is a thin bar. Undefined elsewhere (the side by
 * side layout of a phone on its side keeps its keypadInset behaviour).
 */
export function phoneKeypadState(o: {
  phone: boolean;
  layout: "desktop" | "stacked";
  keypadOpen: boolean;
  minimized: boolean;
}): "open" | "bar" | undefined {
  if (!o.phone || o.layout !== "stacked" || !o.keypadOpen) return undefined;
  return o.minimized ? "bar" : "open";
}

/**
 * A phone's key height (founder, 2026-12-09), in CSS px. PHONE_KEYS.tall is the height he
 * measured on his own phone (440 x 956) and asked for; the 5 px between rows and the 8 px above
 * and below the keys are in styles/base.css ([data-tall-keys]).
 */
export const PHONE_KEYS = {
  tall: 49,
  /** Never shorter than this on a phone (spec K-6). */
  least: 44,
  /** What the tray adds to four keys: four 5 px gaps, 5.5 px of padding twice and a 1 px edge. */
  trayExtra: 32,
  /** The list's share of the calculator, tray included, upright on a phone (styles/base.css). */
  listShare: 0.58,
  /** What the list must still hold above the keypad (L-14): its 48 px toolbar and one whole
   *  focused row (56.23 px, measured 2026-12-09), rounded up. */
  listNeeds: 105,
} as const;

/**
 * The key height for an upright phone whose calculator is `calculatorHeight` px tall: the
 * tallest from 49 down to 44 that leaves the list its toolbar and one whole row above the
 * keypad. Under 540 px tall the keys stay 44 and the graph gives up the difference
 * (styles/base.css keeps the list's 105 px), down to SHORTEST, where the graph would be too
 * small. Null there, or where the height is not known yet: the keypad keeps its 36 px keys.
 */
export function phoneKeyHeight(calculatorHeight: number | undefined): number | null {
  if (calculatorHeight === undefined || !Number.isFinite(calculatorHeight)) return null;
  const { tall, least, trayExtra, listShare, listNeeds } = PHONE_KEYS;
  const fits = Math.floor((listShare * calculatorHeight - listNeeds - trayExtra) / 4);
  if (fits >= least) return Math.min(tall, fits);
  return calculatorHeight >= SHORTEST ? least : null;
}

/** The shortest phone calculator (px) with 44 px keys: the graph keeps about 150 px of it. */
const SHORTEST = 460;
/** The shortest tablet calculator (px) with tall keys. */
const TABLET_LEAST = 600;

/**
 * A tablet's key height (founder, 2026-12-16: easier to press): the phone's 49 px for a finger,
 * wherever the calculator is tall enough to spare them. Null (36 px keys) otherwise.
 */
export function tabletKeyHeight(calculatorHeight: number | undefined): number | null {
  if (calculatorHeight === undefined || !Number.isFinite(calculatorHeight)) return null;
  return calculatorHeight >= TABLET_LEAST ? PHONE_KEYS.tall : null;
}

/** CSS px of `graph`'s height that `cover` overlaps. */
export function overlapPx(graph: DOMRect, cover: DOMRect): number {
  const px = Math.min(graph.bottom, cover.bottom) - Math.max(graph.top, cover.top);
  return px > 0 && cover.width > 0 ? Math.min(px, graph.height) : 0;
}

export function usePhoneKeypad(o: PhoneKeypadOptions): PhoneKeypad {
  const { phone, keypadOpen, engine, graph, keypad, sizeKey } = o;
  const [minimized, setMinimized] = useState(false);
  const [keypadInset, setInset] = useState(0);
  const active = phone && keypadOpen;

  if (!active && minimized) setMinimized(false);

  useLayoutEffect(() => {
    if (!active) {
      setInset(0);
      return;
    }
    if (minimized) return; // measured from the full keypad; the bar keeps it
    const g = graph.current?.getBoundingClientRect();
    const k = keypad.current?.getBoundingClientRect();
    setInset(g === undefined || k === undefined ? 0 : Math.round(overlapPx(g, k)));
  }, [active, minimized, graph, keypad, sizeKey]);

  // Focusing a row while the keypad is a bar brings the keys back.
  useEffect(() => {
    if (!minimized) return;
    let last = engine.getSnapshot().focusedRowId;
    return engine.subscribe(() => {
      const next = engine.getSnapshot().focusedRowId;
      if (next !== last && next !== null) setMinimized(false);
      last = next;
    });
  }, [engine, minimized]);

  return {
    minimized: active && minimized,
    keypadInset,
    onGraphPointerDown(event) {
      if (active && event.pointerType === "touch") setMinimized(true);
    },
    restore: () => setMinimized(false),
  };
}
