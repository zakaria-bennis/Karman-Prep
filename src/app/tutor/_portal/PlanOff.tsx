"use client";

// An outside tutor whose plan isn't running keeps the names on their code and none of the students' work
// (lib/tutor-portal/access.ts, mayTeach). Where that work would open, the page says it is the plan, and
// leads to Code, which holds the way to start it or pay for it.
import kit from "@/components/portal-kit/kit.module.css";
import type { TutorData } from "@/lib/tutor-portal/types";
import { Empty } from "./Bits";
import type { Go } from "./go";

export const PLAN_OFF = "Your Tutor affiliate plan isn't active";

/** The plan was read, and it isn't running. A plan that could not be read is not known to be off. */
export const planOff = ({ kind, seats }: Pick<TutorData, "kind" | "seats">) =>
  kind === "affiliate" && seats !== null && !seats.unread && !seats.active;

export function PlanOff({
  onGo,
  line = "Your students' work opens here once it is.",
}: {
  onGo: Go;
  /** What waits for the plan here, when it is not their work. */
  line?: string;
}) {
  return (
    <Empty title={PLAN_OFF} line={line}>
      <button type="button" className={kit.go} onClick={() => onGo({ page: "code" })}>
        Go to Code
      </button>
    </Empty>
  );
}
