"use client";

// The two answers of /checkout/who. The way on is a route that redirects by itself, so it is opened as a page load.
import { useState, useTransition } from "react";
import frame from "@/components/portal-kit/joinFrame.module.css";
import { kit } from "@/components/portal-kit/kit";
import { WHO_WORDS } from "@/lib/checkout/who-words";
import { sayWho } from "./actions";

export function WhoForm({ plan, term }: { plan: string; term: string }) {
  const [busy, start] = useTransition();
  const [bad, setBad] = useState(false);
  const answer = (who: "student" | "parent") =>
    start(async () => {
      setBad(false);
      const to = await sayWho({ who, plan, term }).catch(() => null);
      if (to) window.location.assign(to);
      else setBad(true);
    });
  return (
    <>
      <div className={frame.actions}>
        {(["student", "parent"] as const).map((who) => (
          <button
            key={who}
            type="button"
            className={kit.go}
            disabled={busy}
            aria-busy={busy || undefined}
            onClick={() => answer(who)}
          >
            {WHO_WORDS[who]}
          </button>
        ))}
      </div>
      {bad && (
        <p className={frame.problem} role="alert">
          {WHO_WORDS.again}
        </p>
      )}
    </>
  );
}
