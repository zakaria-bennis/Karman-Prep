"use client";
// A new class: its name, and it is made. It opens on its own page with its join code.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClass } from "../actions";
import { Problem, useAct } from "./act";
import { BTN, GO, type BtnTone } from "./btn";
import Sheet from "./Sheet";
import s from "./school.module.css";

export function NewClass({ tone = "go", label }: { tone?: BtnTone; label: string }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const act = useAct();
  const router = useRouter();
  const close = () => {
    setOpen(false);
    setName("");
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
              () => createClass({ name }),
              (r) => {
                if (r.ok && r.id) router.push(`/school/classes/${r.id}`);
              }
            );
          }}
        >
          <label className={s.field}>
            <span>Name</span>
            <input
              className={s.input}
              data-first
              name="name"
              required
              maxLength={80}
              autoComplete="off"
              placeholder="Period 4 SAT Prep"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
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
