"use client";

// The press that settles a waiting row, on Today and on the page the row belongs to.
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import type { Need } from "@/lib/admin/portal/needs-types";
import { useLeave, usePress } from "../_portal/opens";
import { settleNeed } from "../today-actions";

export type Of<K extends Need["kind"]> = Extract<Need, { kind: K }>;
/** Said at the foot of the list once a row has gone, with a way back when there is one. */
export type Gone = { said: string; undo?: string };
export type Done = (gone: Gone) => void;

/** The press that settles a row: it leaves the list, and the foot says what was done. */
export function useSettle(need: Need, onGone: Done) {
  const leave = useLeave();
  const { busy, problem, press } = usePress();
  const gone = (g: Gone) => leave(() => onGone(g));
  /** `then` runs once it is saved: words he typed for it are let go of. */
  const settle = (
    how: { do: string } & Record<string, unknown>,
    said: string,
    undo = false,
    then?: () => void
  ) =>
    press(
      how.do,
      () => settleNeed({ id: need.id, title: need.title, how }),
      (message) => {
        then?.();
        gone({ said: message ?? said, undo: undo ? need.id : undefined });
      }
    );
  return { busy, problem, press, settle, gone };
}

export const Problem = ({ children }: { children: string | null }) =>
  children ? <Say tone="problem">{children}</Say> : null;
