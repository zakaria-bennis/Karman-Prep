"use client";
// A new class: its name, who teaches it when an admin makes it, and it is made. It opens on its own page with its join code.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClass } from "../actions";
import { Problem, useAct } from "./act";
import { ClassNameInput } from "./ClassNameInput";
import { BTN, GO, type BtnTone } from "./btn";
import Sheet from "./Sheet";
import { useTell } from "./Told";
import s from "./school.module.css";
import list from "@/components/portal-kit/select.module.css";

export function NewClass({
  tone = "go",
  label,
  teachers,
}: {
  tone?: BtnTone;
  label: string;
  /** Who can teach it, for an admin; null for a teacher, whose class it is. */
  teachers: { userId: string; name: string }[] | null;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [teacher, setTeacher] = useState("");
  const act = useAct();
  const tell = useTell();
  const router = useRouter();
  const close = () => {
    setOpen(false);
    setName("");
    setTeacher("");
  };
  return (
    <>
      <button type="button" className={BTN[tone]} onClick={() => (act.clear(), setOpen(true))}>
        {label}
      </button>
      <Sheet open={open} onClose={close} title="New class" small>
        <form
          className={s.stack}
          onSubmit={(e) => {
            e.preventDefault();
            act.run(
              () => createClass({ name, teacherUserId: teacher || null }),
              (r) => {
                if (!r.ok || !r.id) return;
                tell(r.message, true);
                router.push(`/school/classes/${r.id}`);
              }
            );
          }}
        >
          <div className={s.field}>
            <label htmlFor="new-class-name">Name</label>
            <ClassNameInput
              id="new-class-name"
              data-first
              placeholder="Period 4 SAT Prep"
              value={name}
              onValue={setName}
            />
          </div>
          {teachers && (
            <label className={s.field}>
              <span>Teacher</span>
              <select
                className={`${s.input} ${list.select}`}
                name="teacher"
                value={teacher}
                onChange={(e) => setTeacher(e.target.value)}
              >
                <option value="">No teacher yet</option>
                {teachers.map((t) => (
                  <option key={t.userId} value={t.userId}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Problem of={act} />
          <button
            type="submit"
            className={GO}
            disabled={!name.trim()}
            aria-busy={act.pending || undefined}
          >
            Make class
          </button>
        </form>
      </Sheet>
    </>
  );
}
