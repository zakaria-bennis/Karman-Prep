"use client";
// A screen whose read failed (Homework, Progress, Mistake Log, Rewards, and Chat's first read): it says it
// didn't load, with a way to read it again, and never draws its empty state ("Nothing due",
// "0 of 2 taken", "Nothing yet", 0 coins). The words are the ones Settings already uses for a read
// that failed (Your class, Scholarship). Sweep, 2026-12-09.
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import lib from "./library.module.css";

export const UNREAD_WORDS = "This didn't load. Try again in a moment.";

export default function DidntLoad({
  onRetry,
}: {
  /** Reads it again; without it, the page is read again from the server. */
  onRetry?: () => void;
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <section className={`${lib.glass} ${kit.none}`} role="alert">
      <b>{UNREAD_WORDS}</b>
      <button
        type="button"
        className={kit.go}
        disabled={busy}
        aria-busy={busy || undefined}
        onClick={() => (onRetry ? onRetry() : start(() => router.refresh()))}
      >
        Try again
      </button>
    </section>
  );
}
