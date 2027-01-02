"use client";

// The one sliding choice of every portal: a few views or filters in one tray, the chosen one on a lens that
// slides to it. A radio group: one Tab stop, and the arrow keys move the choice. On a phone it fills the width,
// and when its choices need more room it slides under the finger, with the chosen one always brought into sight.
import { motion } from "framer-motion";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { useStill } from "@/lib/painting/useStill";
import s from "./seg.module.css";

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

export function Seg<T extends string>({
  label,
  options,
  value,
  onChange,
  sunk,
}: {
  label: string;
  options: readonly { id: T; name: string; count?: number; disabled?: boolean }[];
  value: T;
  onChange: (next: T) => void;
  /** It stands on a panel of glass, not on the scenery. */
  sunk?: boolean;
}) {
  const still = useStill();
  const group = useId();
  const tray = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState<"start" | "end" | "both" | undefined>();

  // which side hides choices
  useEffect(() => {
    const el = tray.current;
    if (!el) return;
    const look = () => {
      const before = el.scrollLeft > 4;
      const after = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      setMore(before && after ? "both" : before ? "start" : after ? "end" : undefined);
    };
    look();
    el.addEventListener("scroll", look, { passive: true });
    const sized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(look);
    sized?.observe(el);
    return () => {
      el.removeEventListener("scroll", look);
      sized?.disconnect();
    };
  }, [options.length]);

  // the chosen one is never out of sight; only the tray moves, never the page
  useEffect(() => {
    const el = tray.current;
    const on = el?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!el || !on || el.scrollWidth <= el.clientWidth) return;
    const left = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
    el.scrollTo({ left, behavior: still ? "auto" : "smooth" });
  }, [value, still]);

  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = STEP[e.key];
    const open = options.filter((o) => !o.disabled);
    if (!step || open.length === 0) return;
    e.preventDefault();
    const at = open.findIndex((o) => o.id === value);
    const next = open[(at + step + open.length) % open.length];
    onChange(next.id);
    e.currentTarget
      .querySelectorAll<HTMLButtonElement>("[role=radio]")
      [options.indexOf(next)]?.focus();
  };
  const stop = options.some((o) => o.id === value) ? value : options[0]?.id;

  return (
    <div
      ref={tray}
      className={s.seg}
      role="radiogroup"
      aria-label={label}
      data-sunk={sunk || undefined}
      data-more={more}
      onKeyDown={move}
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={o.id === value}
          aria-label={o.count === undefined ? undefined : `${o.name}, ${o.count}`}
          tabIndex={o.id === stop ? 0 : -1}
          disabled={o.disabled}
          onClick={() => o.id !== value && onChange(o.id)}
        >
          {o.id === value && (
            <motion.span
              layoutId={group}
              className={s.lens}
              transition={still ? STILL : SLIDE}
              aria-hidden="true"
            />
          )}
          <span>
            {o.name}
            {o.count !== undefined && <small>{o.count}</small>}
          </span>
        </button>
      ))}
    </div>
  );
}
