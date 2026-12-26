"use client";

// What the tutor means to teach next, for one student or one class: kept in state and saved at each
// change; a failed save puts the last saved plan back and says so.
import { useRef, useState } from "react";
import type { PlanItem } from "@/lib/tutor-portal/brief";
import { actionSavePlan } from "./plan-actions";

export function usePlan(
  start: PlanItem[],
  where: { studentClerkId: string } | { cohortId: string }
): [PlanItem[], (next: PlanItem[]) => void, string | null] {
  const [plan, setPlan] = useState(start);
  const [error, setError] = useState<string | null>(null);
  /** The last plan the server kept. */
  const saved = useRef(start);
  const save = (next: PlanItem[]) => {
    setPlan(next);
    setError(null);
    actionSavePlan({ ...where, items: next })
      .catch(() => ({ ok: false as const, error: "That didn't save. Check the connection." }))
      .then((r) => {
        if (r.ok) return void (saved.current = next);
        setPlan(saved.current);
        setError(r.error);
      });
  };
  return [plan, save, error];
}
