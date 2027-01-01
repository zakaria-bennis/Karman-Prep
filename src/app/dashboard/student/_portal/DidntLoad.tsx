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
  inline = false,
  waiting = false,
}: {
  /** Inside a panel that is already glass (Homework's day): no glass of its own. */
  inline?: boolean;
  /** Reads it again; without it, the page is read again from the server. */
  onRetry?: () => void;
  /** That read is on its way: the button waits. */
  waiting?: boolean;
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <section className={inline ? kit.none : `${lib.glass} ${kit.none}`} role="alert">
      <b>{UNREAD_WORDS}</b>
      <button
        type="button"
        // inside a panel it is one piece of a page that has its own main button
        className={inline ? kit.quiet : kit.go}
        disabled={busy || waiting}
        aria-busy={busy || waiting || undefined}
        onClick={() => (onRetry ? onRetry() : start(() => router.refresh()))}
      >
        Try again
      </button>
    </section>
  );
}
