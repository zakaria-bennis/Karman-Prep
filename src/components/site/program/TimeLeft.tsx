"use client";

// The time left to register, in Karman's own world (founder, 2026-12-27): a painted valley with four panes of
// glass standing in it, and Karman looking out from behind them. The server's count shows first and the browser
// takes over. The moment is the server's own (midnight Central at the end of the close day,
// src/lib/dates/test-day.ts), never the visitor's midnight. Its words come in as props on purpose: importing the
// site's facts here would ship them all to the browser. Styles: program-page.css.
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const Karman = dynamic(() => import("@/components/portal/karman/Karman").then((m) => m.Karman), {
  ssr: false,
});

export const left = (until: string, now = Date.now()) => {
  const s = Math.max(0, Math.floor((Date.parse(until) - now) / 1000));
  return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
};

export default function TimeLeft({
  until,
  label,
  units,
}: {
  /** An ISO instant with its zone ("2026-12-29T06:00:00.000Z"). */
  until: string;
  label: string;
  units: string[];
}) {
  const [parts, set] = useState(() => left(until));
  useEffect(() => {
    set(left(until));
    const t = setInterval(() => set(left(until)), 1000);
    return () => clearInterval(t);
  }, [until]);
  return (
    <div className="pgm-clock" role="timer" aria-label={label}>
      <p>{label}</p>
      <span className="pgm-peek" aria-hidden="true">
        <Karman feeling="hopeful" size={86} />
      </span>
      <ol suppressHydrationWarning>
        {parts.map((v, i) => (
          <li key={units[i]}>
            <b suppressHydrationWarning>{String(v).padStart(2, "0")}</b>
            <span>{units[i]}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
