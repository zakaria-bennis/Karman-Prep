"use client";
// A small celebration when work is assigned: a burst of colored pieces from the middle of the screen
// and the portal's three rising notes. Nothing moves for anyone who asked for less motion.
import { useEffect, useState } from "react";
import { chosen } from "@/app/dashboard/student/_portal/sound";
import c from "./celebrate.module.css";

const EVENT = "kp-school-celebrate";
const COLORS = ["#2f9e6f", "#e3a21a", "#4f7fc4", "#e5484d", "#9b6ad6", "#86d0ac"];

export function celebrate() {
  window.dispatchEvent(new Event(EVENT));
}

export function Celebration() {
  const [round, setRound] = useState(0);
  useEffect(() => {
    const go = () => {
      chosen();
      setRound((r) => r + 1);
    };
    window.addEventListener(EVENT, go);
    return () => window.removeEventListener(EVENT, go);
  }, []);
  useEffect(() => {
    if (!round) return;
    const t = window.setTimeout(() => setRound(0), 1300);
    return () => window.clearTimeout(t);
  }, [round]);
  if (!round) return null;
  return (
    <div className={c.burst} key={round} aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2;
        const d = 120 + ((i * 37) % 90);
        return (
          <i
            key={i}
            style={
              {
                "--x": `${Math.cos(a) * d}px`,
                "--y": `${Math.sin(a) * d - 40}px`,
                "--r": `${(i * 53) % 360}deg`,
                background: COLORS[i % COLORS.length],
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
