"use client";
// The school portal's buttons that do something: assign (the sheet, or one tap for a suggestion),
// nudge, make a class, copy. Each says what happened in a toast (useAct).
import { useRouter } from "next/navigation";
import { useState } from "react";
import { assignWork, createClass, nudgeStudents } from "../actions";
import AssignSheet, { type AssignClass, type DomainList } from "./AssignSheet";
import { useToast } from "./Frame";
import Sheet from "./Sheet";
import { celebrate } from "./Celebrate";
import { useAct } from "./useAct";
import { tick } from "@/app/dashboard/student/_portal/sound";
import { BTN, GO, QUIET } from "./btn";
import s from "./school.module.css";

const Plus = () => (
  <svg className={s.ico} viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export function AssignButton({
  classes,
  domains,
  picked,
  examNote,
  preset,
  label = "Assign",
  tone = "go",
}: {
  classes: AssignClass[];
  domains: DomainList[];
  picked: string[];
  examNote: string | null;
  preset?: { skillId: string; name: string } | null;
  label?: string;
  tone?: "go" | "ghost" | "quiet";
}) {
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState(0);
  return (
    <>
      <button
        type="button"
        className={BTN[tone]}
        disabled={!classes.length}
        onClick={() => (tick(), setRound(round + 1), setOpen(true))}
      >
        {tone === "go" && <Plus />}
        {label}
      </button>
      <AssignSheet
        key={round}
        open={open}
        onClose={() => setOpen(false)}
        classes={classes}
        domains={domains}
        picked={picked}
        examNote={examNote}
        preset={preset}
      />
    </>
  );
}

/** One tap: the suggested skill goes on the class's Homework, due in a week. */
export function QuickAssign({
  classId,
  skillId,
  name,
  dueOn,
  label,
}: {
  classId: string;
  skillId: string;
  name: string;
  dueOn: string;
  /** The button's word; "Assign <skill>" when left out. */
  label?: string;
}) {
  const { run, pending } = useAct();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={GO}
      disabled={pending || done}
      onClick={() =>
        run(
          () =>
            assignWork({ classIds: [classId], kind: "skill_practice", targetId: skillId, dueOn }),
          (r) => {
            setDone(r.ok);
            if (r.ok) celebrate();
          }
        )
      }
      aria-label={`Assign ${name}, due in a week`}
    >
      {done ? "Assigned" : pending ? "Assigning" : (label ?? `Assign ${name}`)}
    </button>
  );
}

export function NudgeButton({
  classId,
  seatIds,
  assignmentId,
  label,
  tone = "ghost",
}: {
  classId: string;
  seatIds: string[];
  assignmentId?: string;
  label: string;
  tone?: "go" | "ghost" | "quiet";
}) {
  const { run, pending } = useAct();
  const [sent, setSent] = useState(false);
  return (
    <button
      type="button"
      className={BTN[tone]}
      disabled={pending || sent || !seatIds.length}
      onClick={() =>
        run(
          () => nudgeStudents({ classId, seatIds, assignmentId: assignmentId ?? null }),
          (r) => setSent(r.ok)
        )
      }
    >
      {sent ? "Nudged" : pending ? "Sending" : label}
    </button>
  );
}

export function NewClass({
  tone = "go",
  label = "New class",
}: {
  tone?: "go" | "ghost";
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const { run, pending } = useAct();
  const router = useRouter();
  return (
    <>
      <button type="button" className={BTN[tone]} onClick={() => (tick(), setOpen(true))}>
        <Plus />
        {label}
      </button>
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
          setName("");
        }}
        title="New class"
      >
        <form
          className={s.stack}
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => createClass({ name }),
              (r) => {
                if (!r.ok) return;
                setOpen(false);
                setName("");
                if (r.ok && r.id) router.push(`/school/classes/${r.id}`);
              }
            );
          }}
        >
          <label className={s.field}>
            <span>Class name</span>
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
          <p className={s.note}>It gets a join code at once. Students sign in with it.</p>
          <div>
            <button type="submit" className={GO} disabled={pending || !name.trim()}>
              {pending ? "Making it" : "Make class"}
            </button>
          </div>
        </form>
      </Sheet>
    </>
  );
}

export function CopyButton({
  text,
  label,
  done = "Copied",
}: {
  text: string;
  label: string;
  done?: string;
}) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={QUIET}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          toast(done);
          window.setTimeout(() => setCopied(false), 1800);
        } catch {
          toast("Copy didn't work here. Select it instead.", "error");
        }
      }}
    >
      {copied ? done : label}
    </button>
  );
}
