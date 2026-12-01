"use client";
// A class's join card (code, link, a fresh code) and its settings (name, teacher, close).
import { useRouter } from "next/navigation";
import { useState } from "react";
import { archiveClass, newJoinCode, renameClass } from "../actions";
import { handClass } from "../admin-actions";
import { CopyButton } from "./Buttons";
import Sheet from "./Sheet";
import { useAct } from "./useAct";
import { ON_SKY, QUIET } from "./btn";
import s from "./school.module.css";

export function JoinCard({ classId, code, link }: { classId: string; code: string; link: string }) {
  const { run, pending } = useAct();
  return (
    <div className={s.stack}>
      <p className={s.code} aria-label={`Join code ${code.split("").join(" ")}`}>
        {code}
      </p>
      <p className={s.note}>
        Students sign in, then type the code at{" "}
        {link.replace(/^https?:\/\//, "").replace(/\?.*$/, "")}. The link fills it in for them.
      </p>
      <div className={s.inline}>
        <CopyButton text={link} label="Copy link" done="Link copied" />
        <CopyButton text={code} label="Copy code" done="Code copied" />
        <a className={QUIET} href={`/school/board/${classId}`}>
          Show on the board
        </a>
      </div>
      <div>
        <button
          type="button"
          className={s.minor}
          disabled={pending}
          onClick={() => run(() => newJoinCode({ classId }))}
        >
          Make a new code
        </button>
      </div>
    </div>
  );
}

export function ClassSettings({
  classId,
  name,
  teacherUserId,
  teachers,
  empty,
}: {
  classId: string;
  name: string;
  teacherUserId: string | null;
  /** The school's members a class can go to; null for a teacher (only admins hand classes over). */
  teachers: { userId: string; name: string }[] | null;
  empty: boolean;
}) {
  const { run, pending } = useAct();
  const router = useRouter();
  const [value, setValue] = useState(name);
  return (
    <div className={s.stack}>
      <form
        className={s.field}
        onSubmit={(e) => {
          e.preventDefault();
          run(() => renameClass({ classId, name: value }));
        }}
      >
        <span>Name</span>
        <span className={s.inline}>
          <input
            className={s.input}
            value={value}
            maxLength={80}
            required
            aria-label="Class name"
            onChange={(e) => setValue(e.target.value)}
          />
          <button
            type="submit"
            className={QUIET}
            disabled={pending || value.trim() === name || !value.trim()}
          >
            Rename
          </button>
        </span>
      </form>
      {teachers && (
        <label className={s.field}>
          <span>Teacher</span>
          <select
            className={s.input}
            value={teacherUserId ?? ""}
            disabled={pending}
            onChange={(e) =>
              run(() => handClass({ classId, teacherUserId: e.target.value || null }))
            }
          >
            <option value="">No teacher</option>
            {teachers.map((t) => (
              <option key={t.userId} value={t.userId}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div>
        <button
          type="button"
          className={s.minor}
          data-tone="danger"
          disabled={pending || !empty}
          onClick={() =>
            run(
              () => archiveClass({ classId }),
              (r) => r.ok && router.push("/school/classes")
            )
          }
        >
          Close this class
        </button>
        {!empty && <p className={s.note}>A class closes once it has no students.</p>}
      </div>
    </div>
  );
}

/** "Settings": the class's code, its screen and report, its name and teacher, in one sheet. */
export function ClassSheet({
  classId,
  name,
  code,
  link,
  teacherUserId,
  teachers,
  empty,
}: {
  classId: string;
  name: string;
  code: string;
  link: string;
  teacherUserId: string | null;
  teachers: { userId: string; name: string }[] | null;
  empty: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={ON_SKY} onClick={() => setOpen(true)}>
        Settings
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Class settings" wide>
        <section className={s.stack}>
          <h3 className={s.sheetHead}>Join code</h3>
          <JoinCard classId={classId} code={code} link={link} />
        </section>
        <section className={s.inline}>
          <a className={QUIET} href={`/school/report/${classId}`}>
            Print a report
          </a>
        </section>
        <section className={s.stack}>
          <h3 className={s.sheetHead}>Class</h3>
          <ClassSettings
            classId={classId}
            name={name}
            teacherUserId={teacherUserId}
            teachers={teachers}
            empty={empty}
          />
        </section>
      </Sheet>
    </>
  );
}
