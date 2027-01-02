"use client";

// How a student is doing, at the top of their page: the same mark the lists show, and the button that marks them
// as away until a day. While they are away nothing says they are slipping (src/lib/tutor-portal/rules.ts).
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { Pill } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import { SLIP_WORDS } from "@/lib/tutor-portal/rules";
import type { RosterStudent } from "@/lib/tutor-portal/types";
import { actionSetAway } from "./away-actions";
import { Sheet } from "./Bits";
import { atOf } from "./NewTime";
import s from "./schedule.module.css";
import st from "./statuses.module.css";
import { useTutor } from "./tutorData";

const DAY = 86_400_000;
const dayFrom = (days: number) => atOf(new Date(Date.now() + days * DAY).toISOString()).day;
export const backOn = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** The one mark a student wears, the same on every page. "On track" is said only when the parent's page has nothing
 *  to put right either: not with homework late or no starting score. */
export function Mark({
  of,
}: {
  of: Pick<RosterStudent, "slip" | "away" | "lastActive" | "noStart" | "homeworkLate">;
}) {
  if (of.away) return <Pill>Away until {backOn(of.away)}</Pill>;
  if (of.slip) return <Pill tone="warn">{SLIP_WORDS[of.slip]}</Pill>;
  if (of.noStart) return <Pill tone="warn">No placement exam yet</Pill>;
  if (of.homeworkLate) return <Pill>{of.homeworkLate} homework late</Pill>;
  return of.lastActive !== null ? <Pill tone="good">On track</Pill> : <Pill>Not started</Pill>;
}

export function Away({ of }: { of: RosterStudent }) {
  const router = useRouter();
  const { readOnly } = useTutor();
  const [open, setOpen] = useState(false);
  const [until, setUntil] = useState(() => dayFrom(7));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (day: string | null) => {
    setBusy(true);
    setError(null);
    const r = await actionSetAway({ clerkId: of.clerkId, until: day }).catch(() => null);
    setBusy(false);
    if (!r?.ok) {
      setOpen(true);
      return setError(r?.error ?? "That didn't save. Check your connection.");
    }
    setOpen(false);
    router.refresh();
  };

  return (
    <>
      <Mark of={of} />
      {!readOnly && (
        <button
          type="button"
          className={kit.quiet}
          disabled={busy}
          onClick={() => (of.away ? void save(null) : setOpen(true))}
        >
          {of.away ? "They're back" : "Mark away"}
        </button>
      )}
      <Sheet open={open} title={`${of.first} is away`} onClose={() => setOpen(false)}>
        <div className={st.add}>
          <p className={s.when}>
            Until then, nothing here or in your email says {of.first} is slipping. {of.first}{" "}
            isn&apos;t told.
          </p>
          <div className={st.when}>
            <label>
              Back on
              <input
                type="date"
                min={dayFrom(1)}
                max={dayFrom(119)}
                value={until}
                onChange={(e) => {
                  setError(null);
                  setUntil(e.target.value);
                }}
              />
            </label>
          </div>
          {error && <Say tone="problem">{error}</Say>}
          <div className={s.ends}>
            <button
              type="button"
              className={kit.go}
              disabled={busy || !until}
              onClick={() => void save(until)}
            >
              Mark as away
            </button>
            <button type="button" className={kit.quiet} onClick={() => setOpen(false)}>
              Go back
            </button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
