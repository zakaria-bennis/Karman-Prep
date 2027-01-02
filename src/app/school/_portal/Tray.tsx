"use client";
// A few choices in one tray, with the lens that slides to the chosen one: the student Library's own
// filter (DESIGN.md section 7).
import { motion } from "framer-motion";
import { useEffect, useRef } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { useCalm } from "./useCalm";
import s from "./tray.module.css";

export function Tray<T extends string>({
  label,
  id,
  options,
  value,
  onChange,
}: {
  label: string;
  /** Names this tray's lens, so two trays on a page never trade it. */
  id: string;
  options: readonly { id: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const still = useCalm();
  const box = useRef<HTMLDivElement>(null);
  // where more choices than fit slide sideways (a phone), the chosen one is in the middle
  useEffect(() => {
    const tray = box.current;
    const on = tray?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!tray || !on || tray.scrollWidth <= tray.clientWidth) return;
    tray.scrollLeft = on.offsetLeft - (tray.clientWidth - on.offsetWidth) / 2;
  }, [value]);
  return (
    <div ref={box} className={`${lib.filter} ${s.tray}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          aria-label={o.count === undefined ? undefined : `${o.label}, ${o.count}`}
          onClick={() => onChange(o.id)}
        >
          {value === o.id && (
            <motion.span layoutId={id} className={lib.lens} transition={still ? STILL : SLIDE} />
          )}
          <span>
            {o.label}
            {o.count !== undefined && <i className={s.count}>{o.count}</i>}
          </span>
        </button>
      ))}
    </div>
  );
}
