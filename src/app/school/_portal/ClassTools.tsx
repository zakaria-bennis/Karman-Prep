"use client";
// A class's way in (its code and link) and its settings: the report, the name, the teacher, a new
// code, and closing it. What cannot be taken back asks first (Ask.tsx).
import { useRouter } from "next/navigation";
import { useState } from "react";
import { count } from "@/components/portal-kit/format";
import { archiveClass, newJoinCode, renameClass } from "../actions";
import { handClass } from "../admin-actions";
import { Problem, useAct } from "./act";
import { Ask } from "./Ask";
import { ON_SKY, QUIET } from "./btn";
import { ClassNameInput } from "./ClassNameInput";
import Sheet from "./Sheet";
import { useTell } from "./Told";
import { ZoomForm } from "./ZoomForm";
import s from "./school.module.css";
import type { Meeting } from "@/lib/school/meeting-times";
import list from "@/components/portal-kit/select.module.css";

/** Copies, and says so on itself; where copying is not allowed, it says to select it instead. */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [said, setSaid] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        className={QUIET}
        onClick={async () => {
          const ok = await navigator.clipboard.writeText(text).then(
            () => true,
            () => false
          );
          setSaid(ok ? "Copied" : "Select it to copy");
          window.setTimeout(() => setSaid(null), 1800);
        }}
      >
        {said ?? label}
      </button>
      <span className="sr-only" role="status">
        {said}
      </span>
    </>
  );
}

export function JoinCard({
  classId,
  code,
  link,
  over,
}: {
  classId: string;
  code: string;
  link: string;
  /** The school's time has ended: the code lets nobody in (join_school_class). */
  over: boolean;
}) {
  if (over)
    return (
      <p className={s.says}>
        Your school&apos;s Karman license has ended, so new students cannot join this class.
      </p>
    );
  return (
    <div className={s.join}>
      <p className={s.code} aria-label={`Join code ${code.split("").join(" ")}`}>
        {code}
      </p>
      <p className={s.says}>
        Students sign in, then type it at {link.replace(/^https?:\/\//, "").replace(/\?.*$/, "")}
      </p>
      <div className={s.inline}>
        <a className={QUIET} href={`/school/board/${classId}`}>
          Show on the board
        </a>
        <CopyButton text={link} label="Copy link" />
      </div>
    </div>
  );
}

function NameForm({ classId, name }: { classId: string; name: string }) {
  const act = useAct();
  const tell = useTell();
  const [value, setValue] = useState(name);
  // not switched off: the keyboard stands on it as the new name is saved, and stays there
  const same = value.trim() === name || !value.trim();
  return (
    <form
      className={s.field}
      onSubmit={(e) => {
        e.preventDefault();
        if (same) return;
        act.run(
          () => renameClass({ classId, name: value }),
          (r) => r.ok && tell(r.message)
        );
      }}
    >
      <label htmlFor="class-name">Name</label>
      <span className={s.inline}>
        <ClassNameInput id="class-name" value={value} onValue={setValue} />
        <button
          type="submit"
          className={QUIET}
          aria-disabled={same || undefined}
          aria-busy={act.pending || undefined}
        >
          Rename
        </button>
      </span>
      <Problem of={act} />
    </form>
  );
}

function TeacherPick({
  classId,
  teacherUserId,
  teachers,
}: {
  classId: string;
  teacherUserId: string | null;
  teachers: { userId: string; name: string; email?: string }[];
}) {
  const act = useAct();
  const tell = useTell();
  const [value, setValue] = useState(teacherUserId ?? "");
  const same = value === (teacherUserId ?? "");
  const email = teachers.find((t) => t.userId === value)?.email;
  return (
    <form
      className={s.field}
      onSubmit={(e) => {
        e.preventDefault();
        if (same) return;
        act.run(
          () => handClass({ classId, teacherUserId: value || null, from: teacherUserId }),
          (r) => r.ok && tell(r.message)
        );
      }}
    >
      <label htmlFor="class-teacher">Teacher</label>
      <span className={s.inline}>
        <select
          id="class-teacher"
          className={`${s.input} ${list.select}`}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        >
          <option value="">No teacher</option>
          {teachers.map((t) => (
            <option key={t.userId} value={t.userId}>
              {t.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className={QUIET}
          aria-disabled={same || undefined}
          aria-busy={act.pending || undefined}
        >
          Change teacher
        </button>
        {/* a closed list cuts it short, and it is what tells two of one name apart */}
        {email && <small className={s.full}>{email}</small>}
      </span>
      <Problem of={act} />
    </form>
  );
}

/** "Settings", beside the class's name. */
export function ClassSheet({
  classId,
  name,
  code,
  link,
  teacherUserId,
  teachers,
  students,
  meeting,
  over,
}: {
  classId: string;
  name: string;
  code: string;
  link: string;
  teacherUserId: string | null;
  /** The school's people a class can go to; null for a teacher (only admins hand classes over). */
  teachers: { userId: string; name: string; email?: string }[] | null;
  /** How many sit in it: closing it lets them all go. */
  students: number;
  meeting: Meeting | null;
  over: boolean;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <button type="button" className={`${ON_SKY} ${s.gear}`} onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
          <circle cx="15" cy="7" r="2" />
          <circle cx="9" cy="17" r="2" />
        </svg>
        <span>Settings</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Class settings">
        <JoinCard classId={classId} code={code} link={link} over={over} />
        <NameForm classId={classId} name={name} />
        <ZoomForm classId={classId} meeting={meeting} />
        {teachers && (
          <TeacherPick classId={classId} teacherUserId={teacherUserId} teachers={teachers} />
        )}
        <div className={s.rare}>
          <a className={s.minor} href={`/school/report/${classId}`}>
            Print a report
          </a>
          {!over && (
            <Ask
              title="Make a new code?"
              yes="Make a new code"
              no={`Keep ${code}`}
              danger={false}
              act={() => newJoinCode({ classId })}
              trigger={(ask) => (
                <button type="button" className={s.minor} onClick={ask}>
                  New code
                </button>
              )}
            >
              {code} and its link stop working at once. Students already in the class stay in it.
            </Ask>
          )}
          <Ask
            title={`Close ${name}?`}
            yes="Close class"
            act={() => archiveClass({ classId })}
            after={() => router.push("/school/classes")}
            trigger={(ask) => (
              <button type="button" className={s.minor} data-tone="danger" onClick={ask}>
                Close class
              </button>
            )}
          >
            {students === 1 &&
              "Its student is removed from the class and its homework. Their Pro access ends if they are in no other class at your school. Their scores and progress stay in their account. "}
            {students > 1 &&
              `Its ${count(students)} students are removed from the class and its homework. Pro access ends for each student who is in no other class at your school. Their scores and progress stay in their accounts. `}
            The class code stops working. The results stay in Classes, where you can reopen the
            class.
          </Ask>
        </div>
      </Sheet>
    </>
  );
}
