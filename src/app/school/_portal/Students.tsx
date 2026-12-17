"use client";
/*
 * A class's students, grouped by what they need: stuck (and on what), quiet (no practice in seven
 * days, or joined and not started), and on track. Choosing one opens their sheet: their week in the
 * kit's big numbers, their levels on the 72 skills as the kit's squares, their homework, and a nudge.
 */
import { useState } from "react";
import { pct } from "@/components/portal-kit/format";
import { Pill, Stat, Stats } from "@/components/portal-kit/kit";
import { LevelKey, LevelSquares } from "@/components/portal-kit/levels";
import type { Need } from "@/lib/school/insights";
import { removeStudent } from "../actions";
import { NudgeButton } from "./Buttons";
import { Status } from "./bits";
import Sheet from "./Sheet";
import { useAct } from "./useAct";
import s from "./school.module.css";
import t from "./students.module.css";

export interface StudentCard {
  seatId: string;
  name: string;
  firstName: string;
  need: Need;
  /** What the row says under the name. */
  line: string;
  week: { answered: number; right: number; days: number };
  percent: number;
  stuck: { name: string; right: number; total: number } | null;
  domains: { id: string; label: string; skills: { name: string; level: 0 | 1 | 2 | 3 }[] }[];
  homework: { id: string; title: string; due: string; done: boolean }[];
  lastExam: { total: number; when: string } | null;
  nudged: string | null;
  canNudge: boolean;
}

export default function Students({
  classId,
  className,
  students,
  openFirst,
}: {
  classId: string;
  className: string;
  students: StudentCard[];
  openFirst: string | null;
}) {
  const [open, setOpen] = useState<string | null>(
    students.some((x) => x.seatId === openFirst) ? openFirst : null
  );
  const one = students.find((x) => x.seatId === open);
  // a sheet opened from a link (?student=, from Today) is closed for good: the address forgets it, so
  // a reload does not open it again
  const close = () => {
    setOpen(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has("student")) {
      url.searchParams.delete("student");
      window.history.replaceState(window.history.state, "", url);
    }
  };
  const order = { stuck: 0, idle: 1, new: 2, steady: 3 } as const;
  const sorted = [...students].sort((a, b) => order[a.need] - order[b.need]);
  return (
    <>
      <ul className={s.rows}>
        {sorted.map((x) => (
          <li key={x.seatId}>
            <button
              type="button"
              className={`${s.row} ${s.plain}`}
              onClick={() => setOpen(x.seatId)}
              aria-haspopup="dialog"
            >
              <span className={s.rowText}>
                <b>{x.name}</b>
                <small>{x.line}</small>
              </span>
              <Status need={x.need} />
            </button>
          </li>
        ))}
      </ul>
      <Sheet open={!!one} onClose={close} title={one?.name ?? ""} wide>
        {one && <StudentSheet classId={classId} className={className} x={one} onGone={close} />}
      </Sheet>
    </>
  );
}

function StudentSheet({
  classId,
  className,
  x,
  onGone,
}: {
  classId: string;
  className: string;
  x: StudentCard;
  onGone: () => void;
}) {
  const { run, pending } = useAct();
  const [sure, setSure] = useState(false);
  const counts = [0, 0, 0, 0];
  for (const d of x.domains) for (const k of d.skills) counts[k.level] += 1;
  return (
    <div className={t.sheet}>
      <Stats n={x.lastExam ? 2 : 3}>
        <Stat value={x.week.answered} label="Questions this week" />
        <Stat
          value={x.week.answered ? pct(x.week.right / x.week.answered) : "None"}
          label="Right this week"
        />
        <Stat value={x.week.days} unit="of 7" label="Days practiced" />
        {x.lastExam && (
          <Stat value={x.lastExam.total} label={`Last full-length, ${x.lastExam.when}`} />
        )}
      </Stats>

      {x.stuck && (
        <p className={t.stuck}>
          <Pill tone="bad">Stuck</Pill>
          <span>
            <b>{x.stuck.name}</b>: {x.stuck.right} of {x.stuck.total} right in the last two weeks.
          </span>
        </p>
      )}

      <section className={t.part}>
        <h3>Skills</h3>
        <div className={t.domains}>
          {x.domains.map((d) => (
            <div key={d.id} className={t.domain}>
              <small>{d.label}</small>
              <LevelSquares skills={d.skills} />
            </div>
          ))}
        </div>
        <LevelKey counts={counts} />
      </section>

      {x.homework.length > 0 && (
        <section className={t.part}>
          <h3>Homework</h3>
          <ul className={s.rows}>
            {x.homework.map((h) => (
              <li key={h.id} className={`${s.row} ${s.plain}`}>
                <span className={s.rowText}>
                  <b>{h.title}</b>
                  <small>{h.due}</small>
                </span>
                {h.done ? <Pill tone="good">Done</Pill> : <Pill>Not yet</Pill>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className={t.actions}>
        <NudgeButton
          classId={classId}
          seatIds={x.canNudge ? [x.seatId] : []}
          label={x.canNudge ? `Nudge ${x.firstName}` : "Nudged today"}
          tone="go"
        />
        {x.nudged && <span className={s.note}>Last nudge {x.nudged}</span>}
        <span className={t.spacer} />
        {sure ? (
          <span className={t.confirm}>
            <span className={s.note}>
              {x.firstName} leaves {className}. Their own practice stays theirs.
            </span>
            <button
              type="button"
              className={s.minor}
              data-tone="danger"
              disabled={pending}
              onClick={() =>
                run(
                  () => removeStudent({ seatId: x.seatId }),
                  (r) => r.ok && onGone()
                )
              }
            >
              {pending ? "Removing" : `Remove ${x.firstName}`}
            </button>
            <button type="button" className={s.minor} onClick={() => setSure(false)}>
              Keep
            </button>
          </span>
        ) : (
          <button
            type="button"
            className={s.minor}
            data-tone="danger"
            onClick={() => setSure(true)}
          >
            Remove from class
          </button>
        )}
      </div>
    </div>
  );
}
