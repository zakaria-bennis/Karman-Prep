"use client";
// Moves a student to another class: pick it, and they are in it. Nobody types a code, and their Pro goes on.
import { useState } from "react";
import { moveStudent } from "../actions";
import { Problem, useAct } from "./act";
import Sheet from "./Sheet";
import s from "./school.module.css";

export function MoveStudent({
  seatId,
  firstName,
  from,
  to,
  after,
}: {
  seatId: string;
  firstName: string;
  from: string;
  to: readonly { id: string; name: string }[];
  after: () => void;
}) {
  const [open, setOpen] = useState(false);
  const act = useAct();
  return (
    <>
      <button type="button" className={s.minor} onClick={() => (act.clear(), setOpen(true))}>
        Move
      </button>
      <Sheet
        open={open}
        onClose={() => !act.pending && setOpen(false)}
        title={`Move ${firstName}`}
        small
      >
        <p className={s.says}>
          {firstName} leaves {from} and its homework, and keeps all their own work. Pick the new
          class.
        </p>
        <div className={s.chips}>
          {to.map((c) => (
            <button
              key={c.id}
              type="button"
              className={s.chip}
              disabled={act.pending}
              onClick={() =>
                act.run(
                  () => moveStudent({ seatId, toClassId: c.id }),
                  (r) => {
                    if (!r.ok) return;
                    setOpen(false);
                    after();
                  }
                )
              }
            >
              {c.name}
            </button>
          ))}
        </div>
        <Problem of={act} />
      </Sheet>
    </>
  );
}
