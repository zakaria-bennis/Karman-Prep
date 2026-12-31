"use client";
// The time left in the practice a student's class is in, where the skill's page says when homework is due.
import { useEffect, useState } from "react";
import { clockWords } from "@/lib/school/practice-rules";

export function PracticeClock({ ends, className }: { ends: number; className: string }) {
  const [left, setLeft] = useState(() => ends - performance.now());
  useEffect(() => {
    const tick = () => setLeft(ends - performance.now());
    tick();
    const t = window.setInterval(tick, 250);
    return () => window.clearInterval(t);
  }, [ends]);
  return (
    <p className={className} role="timer" aria-label="Time left">
      <svg
        viewBox="0 0 24 24"
        width="20"
        height="20"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="8.500" />
        <path d="M12 7.500V12l3 2" />
      </svg>
      {clockWords(left)}
    </p>
  );
}
