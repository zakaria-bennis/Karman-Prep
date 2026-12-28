"use client";
// The switch between a subject's domains (founder, 2026-12-27: all four stay up there, "so you can quickly switch between
// domains"). Each is its ring and its name; the one that is open is lit. In one row on a phone, at the head of a
// domain's page and of the Skills page; on a computer (`wide`) four pieces of glass, on the Skills page only.
import { far, platinum, ringPaint } from "./domainStanding";
import styles from "./domainPick.module.css";
import lib from "./library.module.css";
import type { Domain } from "./skills72";

/** Four stand side by side on a phone: the two long names say their first subject. */
const SHORT: Record<string, string> = {
  "Problem-Solving and Data Analysis": "Data Analysis",
  "Geometry and Trigonometry": "Geometry",
};

export function DomainPick({
  domains,
  open,
  wide = false,
  onPick,
}: {
  domains: Domain[];
  open: string;
  wide?: boolean;
  onPick: (domain: string) => void;
}) {
  return (
    <nav className={wide ? styles.wide : `${lib.glass} ${styles.pick}`} aria-label="Domains">
      {domains.map((d) => (
        <button
          key={d.name}
          type="button"
          className={wide ? lib.glass : undefined}
          aria-current={d.name === open || undefined}
          aria-label={`${d.name}, ${far(d)} of the way to Platinum, ${platinum(d)}`}
          onClick={() => d.name !== open && onPick(d.name)}
        >
          <span className={styles.ring}>
            <i style={{ background: ringPaint(d) }} />
            <b>{far(d)}</b>
          </span>
          <span className={styles.name}>
            {wide ? d.name : (SHORT[d.name] ?? d.name)}
            {wide && <small>{platinum(d)}</small>}
          </span>
        </button>
      ))}
    </nav>
  );
}
