"use client";
/*
 * A class's students, grouped by what they need: stuck (and on what), quiet (no practice in seven
 * days, or joined and not started), and on track. Choosing one opens their sheet: their week, their
 * levels on the 72 skills as they see them, their homework and exams, and a nudge.
 */
import { useState } from "react";
import { LEVELS } from "@/app/dashboard/student/_portal/skills72";
import { tick } from "@/app/dashboard/student/_portal/sound";
import type { Need } from "@/lib/school/insights";
import { removeStudent } from "../actions";
import { NudgeButton } from "./Buttons";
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

const GROUPS: { need: Need[]; title: string }[] = [
  { need: ["stuck"], title: "Stuck" },
  { need: ["idle", "new"], title: "Quiet this week" },
  { need: ["steady"], title: "On track" },
];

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
  return (
    <>
      <div className={t.groups}>
        {GROUPS.map((g) => {
          const list = students.filter((x) => g.need.includes(x.need));
          if (!list.length) return null;
          return (
            <div key={g.title} className={t.group}>
              <h3>
                {g.title} <span className={s.count}>{list.length}</span>
              </h3>
              <ul className={s.rows}>
                {list.map((x) => (
                  <li key={x.seatId}>
                    <button
                      type="button"
                      className={s.row}
                      onClick={() => (tick(), setOpen(x.seatId))}
                      aria-haspopup="dialog"
                    >
                      <span className={s.who} data-need={x.need} aria-hidden="true">
                        {x.name.slice(0, 1).toUpperCase()}
                      </span>
                      <span className={s.rowText}>
                        <b>{x.name}</b>
                        <small>{x.line}</small>
                      </span>
                      <span className={s.rowEnd}>
                        {x.week.answered > 0
                          ? `${x.week.answered} this week`
                          : x.need === "new"
                            ? "New"
                            : "None this week"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <Sheet open={!!one} onClose={() => setOpen(null)} title={one?.name ?? ""} wide>
        {one && (
          <StudentSheet
            classId={classId}
            className={className}
            x={one}
            onGone={() => setOpen(null)}
          />
        )}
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
  const strong = x.domains.reduce((n, d) => n + d.skills.filter((k) => k.level >= 2).length, 0);
  return (
    <div className={t.sheet}>
      <div className={s.glance}>
        <div className={s.stat}>
          <b>{x.week.answered}</b>
          <span>Questions this week</span>
        </div>
        <div className={s.stat}>
          <b>
            {x.week.answered ? Math.round((x.week.right / x.week.answered) * 100) : "None"}
            {x.week.answered > 0 && <small>%</small>}
          </b>
          <span>Right this week</span>
        </div>
        <div className={s.stat}>
          <b>
            {x.week.days}
            <small>of 7</small>
          </b>
          <span>Days practiced</span>
        </div>
        {x.lastExam && (
          <div className={s.stat}>
            <b>{x.lastExam.total}</b>
            <span>Last full-length, {x.lastExam.when}</span>
          </div>
        )}
      </div>

      {x.stuck && (
        <p className={t.stuck}>
          Stuck on <b>{x.stuck.name}</b>: {x.stuck.right} of {x.stuck.total} right in the last two
          weeks.
        </p>
      )}

      <section className={t.part}>
        <h3>
          Skills <span className={s.count}>{strong} of 72 at Understanding or above</span>
        </h3>
        <div className={t.domains}>
          {x.domains.map((d) => (
            <div key={d.id} className={t.domain}>
              <small>{d.label}</small>
              <span className={t.squares}>
                {d.skills.map((k) => (
                  <i key={k.name} data-level={k.level} title={`${k.name}: ${LEVELS[k.level]}`} />
                ))}
              </span>
            </div>
          ))}
        </div>
        <p className={s.legend}>
          {LEVELS.map((l, n) => (
            <span key={l}>
              <i data-level={n} />
              {l}
            </span>
          ))}
        </p>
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
                <span className={s.rowEnd} data-done={h.done || undefined}>
                  {h.done ? "Finished" : "Not yet"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className={t.actions}>
        <NudgeButton
          classId={classId}
          seatIds={[x.seatId]}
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
              className={s.quiet}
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
            <button type="button" className={s.quiet} onClick={() => setSure(false)}>
              Keep
            </button>
          </span>
        ) : (
          <button
            type="button"
            className={s.quiet}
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
