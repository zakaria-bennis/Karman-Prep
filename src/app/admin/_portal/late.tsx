"use client";

// What became of a press whose row was left before it was saved (held.tsx). The row can no longer say it, so the
// portal does, on whichever page he is by then.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LATE, Toast, type Result } from "./client";

/** A failure stays longer than a "done". */
const SHOWN_MS = 9000;
const DONE_MS = 4000;

type Late = { ok: boolean; text: string | null; reread?: boolean };

/** Waits for the save. A failure is said, after `what`; either way the page reads its data again. */
export async function saveLate(work: Promise<Result>, what: string): Promise<void> {
  const r = await work.catch(() => ({
    ok: false as const,
    error: "That did not go through. Try again.",
  }));
  window.dispatchEvent(
    new CustomEvent(LATE, {
      detail: { ok: r.ok, text: r.ok ? null : `${what} ${r.error}`, reread: true },
    })
  );
}

export function LateWords() {
  const router = useRouter();
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    const hear = (e: Event) => {
      const { ok, text, reread } = (e as CustomEvent<Late>).detail;
      if (text) setSaid({ ok, text });
      if (reread) router.refresh();
    };
    window.addEventListener(LATE, hear);
    return () => window.removeEventListener(LATE, hear);
  }, [router]);
  useEffect(() => {
    if (!said) return;
    const t = window.setTimeout(() => setSaid(null), said.ok ? DONE_MS : SHOWN_MS);
    return () => window.clearTimeout(t);
  }, [said]);
  return <Toast said={said} />;
}
