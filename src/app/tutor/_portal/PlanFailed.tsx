"use client";

// An outside tutor's renewal failed and the plan still runs, for a few days (tutorGraceEndsAt): what stops and
// when, and the way to the card. Once it has stopped, it is PlanOff.tsx.
import { useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import type { TutorData } from "@/lib/tutor-portal/types";
import { openBillingPortalAction } from "../affiliate-actions";
import { Empty } from "./Bits";
import { useTutor } from "./tutorData";
import { useWhen } from "./useWhen";

export const planFailed = ({ seats }: Pick<TutorData, "seats">) =>
  !!seats && !seats.unread && seats.active && seats.status === "past_due";

/** What a failed payment stops, and when: here and on Code. */
export const failedLine = (renews: string | null, day: (iso: string) => string) =>
  `Update the card${renews ? ` by ${day(renews)}` : ""}, or your plan and your students' Pro stop.`;

export function PlanFailed() {
  const { seats, readOnly } = useTutor();
  const when = useWhen();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = async () => {
    setBusy(true);
    setError(null);
    const r = await openBillingPortalAction().catch(() => null);
    if (r?.ok) return window.location.assign(r.url);
    setBusy(false);
    setError(r?.error ?? "That didn't open. Check the connection.");
  };
  return (
    <>
      <Empty
        title="Your last payment failed"
        line={failedLine(seats?.renews ?? null, (iso) => when.dayIn(iso, when.now))}
      >
        {!readOnly && (
          <button type="button" className={kit.go} disabled={busy} onClick={() => void open()}>
            {busy ? "Opening" : "Update the card"}
          </button>
        )}
      </Empty>
      {error && <Say tone="problem">{error}</Say>}
    </>
  );
}
