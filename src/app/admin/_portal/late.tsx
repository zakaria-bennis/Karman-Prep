"use client";

// What became of a press whose row was left before it was saved (held.tsx). The row can no longer say it, so the
// portal does, on whichever page he is by then.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Toast, type Result } from "./client";

const EVENT = "karman-admin-late";
const SHOWN_MS = 9000;

/** Waits for the save. A failure is said, after `what`; either way the page reads its data again. */
export async function saveLate(work: Promise<Result>, what: string): Promise<void> {
  const r = await work.catch(() => ({
    ok: false as const,
    error: "That did not go through. Try again.",
  }));
  window.dispatchEvent(new CustomEvent(EVENT, { detail: r.ok ? null : `${what} ${r.error}` }));
}

export function LateWords() {
  const router = useRouter();
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => {
    const hear = (e: Event) => {
      const words = (e as CustomEvent<string | null>).detail;
      if (words) setSaid(words);
      router.refresh();
    };
    window.addEventListener(EVENT, hear);
    return () => window.removeEventListener(EVENT, hear);
  }, [router]);
  useEffect(() => {
    if (!said) return;
    const t = window.setTimeout(() => setSaid(null), SHOWN_MS);
    return () => window.clearTimeout(t);
  }, [said]);
  return <Toast said={said ? { ok: false, text: said } : null} />;
}
