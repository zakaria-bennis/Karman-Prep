"use client";

// A ticking countdown to a moment (registration closing), drawn as a departure board: four dark split
// cards for days, hours, minutes and seconds (the founder's pick of five, 2026-11-12). The server's count
// shows first and the browser takes over. The moment is the server's own (midnight Central at the end of
// the close day, src/lib/dates/test-day.ts), never the visitor's midnight. It takes the moment and its
// words as props on purpose: importing the site's facts or words here would ship them all to the browser.
import { useEffect, useState } from "react";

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
    <div className="pg-clock" role="timer" aria-label={label}>
      <p>{label}</p>
      <ol suppressHydrationWarning>
        {parts.map((v, i) => (
          <li key={units[i]}>
            <b className="num" key={v} suppressHydrationWarning>
              {String(v).padStart(2, "0")}
            </b>
            <span>{units[i]}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
