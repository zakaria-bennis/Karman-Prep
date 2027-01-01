"use client";
// One piece of homework's rare things: a new due date, and taking it off its students' Homework, once the
// teacher has said so twice.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { dayWords } from "@/lib/school/piece";
import { cancelAssignment, changeDue } from "../actions";
import { Problem, useAct } from "./act";
import { Ask } from "./Ask";
import { GO } from "./btn";
import Sheet from "./Sheet";
import { useTell } from "./Told";
import h from "./homework.module.css";
import s from "./school.module.css";

export function AssignmentTools({
  assignmentId,
  title,
  dueOn,
  today,
  lastDay,
}: {
  assignmentId: string;
  title: string;
  /** YYYY-MM-DD */
  dueOn: string;
  today: string;
  /** The school's last day. */
  lastDay: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [due, setDue] = useState(dueOn);
  const act = useAct();
  const tell = useTell();
  const gone = !!due && due < today;
  const ask = () => {
    act.clear();
    setDue(dueOn);
    setOpen(true);
  };
  return (
    <div className={h.tools}>
      <button type="button" className={s.minor} onClick={ask}>
        Change the date
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Change the due date" small>
        <form
          className={s.stack}
          onSubmit={(e) => {
            e.preventDefault();
            act.run(
              () => changeDue({ assignmentId, dueOn: due }),
              (r) => {
                if (!r.ok) return;
                setOpen(false);
                tell(r.message);
              }
            );
          }}
        >
          <label className={s.field}>
            <span>Due</span>
            <input
              className={s.input}
              data-first
              type="date"
              required
              min={today}
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </label>
          {due > lastDay && lastDay >= today && (
            <p className={s.says} role="status">
              That is after your school&apos;s last day, {dayWords(lastDay, today)}.
            </p>
          )}
          <Problem of={act} />
          <button
            type="submit"
            className={GO}
            disabled={!due || gone || due === dueOn}
            aria-busy={act.pending || undefined}
          >
            {gone ? "Pick a later day" : "Save"}
          </button>
        </form>
      </Sheet>
      <Ask
        title="Take it off?"
        yes="Take it off"
        act={() => cancelAssignment({ assignmentId })}
        after={() => router.push("/school/homework")}
        trigger={(take) => (
          <button type="button" className={s.minor} data-tone="danger" onClick={take}>
            Take it off
          </button>
        )}
      >
        {title} leaves everyone&apos;s Homework. What they already did still counts for them.
      </Ask>
    </div>
  );
}
