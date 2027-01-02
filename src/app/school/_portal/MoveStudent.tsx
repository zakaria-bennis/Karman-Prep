"use client";
// Moves a student to another class: pick it, and they are in it. Nobody types a code, and their Pro goes on.
import { useState } from "react";
import { moveStudent } from "../actions";
import { Problem, useAct } from "./act";
import Sheet, { useReady } from "./Sheet";
import { useTell } from "./Told";
import g from "./classGroups.module.css";
import s from "./school.module.css";

export function MoveStudent({
  seatId,
  name,
  from,
  to,
  after,
}: {
  seatId: string;
  /** All of it: two students of a class can share a first name. */
  name: string;
  from: string;
  to: readonly { id: string; name: string }[];
  after: () => void;
}) {
  const [open, setOpen] = useState(false);
  const act = useAct();
  const tell = useTell();
  const ready = useReady(open);
  return (
    <>
      <button
        type="button"
        className={`${s.minor} ${g.rare}`}
        onClick={() => (act.clear(), setOpen(true))}
      >
        Move
      </button>
      <Sheet
        open={open}
        onClose={() => !act.pending && setOpen(false)}
        title={`Move ${name}`}
        small
        foot={act.problem && <Problem of={act} />}
      >
        <p className={s.says}>
          {name} leaves {from} and its homework, and keeps all their own work. Pick the new class.
        </p>
        <div className={s.chips}>
          {to.map((c) => (
            <button
              key={c.id}
              type="button"
              className={s.chip}
              disabled={act.pending}
              aria-disabled={!ready || act.pending || undefined}
              onClick={() =>
                ready &&
                act.run(
                  () => moveStudent({ seatId, toClassId: c.id }),
                  (r) => {
                    if (!r.ok) return;
                    setOpen(false);
                    after();
                    tell(r.message);
                  }
                )
              }
            >
              {c.name}
            </button>
          ))}
        </div>
      </Sheet>
    </>
  );
}
