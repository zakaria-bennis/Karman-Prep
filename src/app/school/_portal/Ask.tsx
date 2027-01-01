"use client";
// "Are you sure?", in the portal's own dialog: what will happen in a line, the button that does it, and
// a way to keep things as they are. Every press that cannot be taken back goes through here. Done, the page
// says so in a few words (Told.tsx).
import { useState, type ReactNode } from "react";
import type { Result } from "../actions";
import { Problem, useAct } from "./act";
import { DANGER, GO, QUIET } from "./btn";
import Sheet, { useReady } from "./Sheet";
import { useTell } from "./Told";
import s from "./school.module.css";

export function Ask({
  title,
  children,
  yes,
  no = "Keep it",
  danger = true,
  act,
  after,
  trigger,
}: {
  title: string;
  /** What happens, in a sentence. */
  children: ReactNode;
  yes: string;
  no?: string;
  danger?: boolean;
  act: () => Promise<Result>;
  after?: () => void;
  /** Draws the button that asks. */
  trigger: (ask: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const does = useAct();
  const tell = useTell();
  const ready = useReady(open);
  return (
    <>
      {trigger(() => (does.clear(), setOpen(true)))}
      <Sheet open={open} onClose={() => !does.pending && setOpen(false)} title={title} small>
        <p className={s.says}>{children}</p>
        <Problem of={does} />
        <div className={s.askEnd}>
          <button type="button" className={QUIET} data-first onClick={() => setOpen(false)}>
            {no}
          </button>
          <button
            type="button"
            className={danger ? DANGER : GO}
            // the red one has no ring that turns while it waits
            aria-disabled={!ready || (danger && does.pending) || undefined}
            aria-busy={does.pending || undefined}
            onClick={() =>
              ready &&
              does.run(act, (r) => {
                if (!r.ok) return;
                setOpen(false);
                tell(r.message);
                after?.();
              })
            }
          >
            {yes}
          </button>
        </div>
      </Sheet>
    </>
  );
}
