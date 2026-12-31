"use client";
// The report's bar on screen (it is left off the paper): the way back, and print.
import Link from "next/link";
import r from "./report.module.css";

export function PrintBar({ back, to }: { back: string; to: string }) {
  return (
    <nav className={r.bar} aria-label="Report">
      <Link href={back} className={r.btn}>
        Back to {to}
      </Link>
      <button type="button" className={`${r.btn} ${r.main}`} onClick={() => window.print()}>
        Print or save as PDF
      </button>
    </nav>
  );
}
