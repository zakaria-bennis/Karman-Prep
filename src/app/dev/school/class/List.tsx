"use client";
// The class as one list. Each student's score is drawn on the same scale, from the first exam to the
// latest; the class is the first row. The headings sort it. Skills are the same list, one press away.
import { useState } from "react";
import { signed } from "@/components/portal-kit/format";
import { Meter, Panel } from "@/components/portal-kit/kit";
import { Tray } from "@/app/school/_portal/Tray";
import { Chevron } from "@/app/school/_portal/bits";
import { noScore, type LookProps } from "./ClassLook";
import { EARLY, HOMEWORK, STRENGTH, daysIn, strength, type Area, type Student } from "./sample";
import t from "./list.module.css";

type By = "name" | "now" | "change" | "days" | "homework";
/** `brief` is the heading on a phone, where the name needs none. */
const HEADS: { id: By; label: string; brief?: string }[] = [
  { id: "name", label: "Student" },
  { id: "now", label: "Predicted score", brief: "Score" },
  { id: "change", label: "Since September", brief: "Change" },
  { id: "days", label: "Practice this week", brief: "Practice" },
  { id: "homework", label: `Homework: ${HOMEWORK}`, brief: "Homework" },
];
const value: Record<Exclude<By, "name">, (x: Student) => number> = {
  now: (x) => x.now ?? x.exams.length - 2,
  change: (x) => x.change ?? -999,
  days: (x) => x.days * 1000 + x.questions,
  homework: (x) => Number(x.homework),
};
const [LOW, HIGH] = [800, 1600];
const at = (score: number) => `${((score - LOW) / (HIGH - LOW)) * 100}%`;

/** From the first exam (a ring) to the latest (a full dot), on the one scale of the list. */
function Way({ from, to }: { from: number; to: number }) {
  return (
    <span className={t.way} data-down={to < from || undefined} aria-hidden="true">
      <i
        style={{ left: at(Math.min(from, to)), right: `calc(100% - ${at(Math.max(from, to))})` }}
      />
      <u style={{ left: at(from) }} />
      <b style={{ left: at(to) }} />
    </span>
  );
}

const Row = ({
  name,
  now,
  change,
  days,
  homework,
  none,
}: {
  name: string;
  now: number | null;
  change: number | null;
  days: string;
  homework: string;
  none?: string;
}) => (
  <>
    <span className={t.name}>{name}</span>
    {now === null || change === null ? (
      <small className={t.none}>{none}</small>
    ) : (
      <>
        <b className={t.now}>{now}</b>
        <Way from={now - change} to={now} />
        <span className={t.change} data-down={change < 0 || undefined}>
          {signed(change)}
        </span>
      </>
    )}
    <span className={t.days} data-none={days === "None" || undefined}>
      <span className={t.brief}>Practice: </span>
      {days}
    </span>
    <span className={t.work} data-none={homework === "Not done" || undefined}>
      <span className={t.brief}>Homework: </span>
      {homework}
    </span>
  </>
);

export default function List({ of, openStudent, openArea }: LookProps) {
  const fresh = of.now === null;
  const [show, setShow] = useState<"students" | "skills">("students");
  const [by, setBy] = useState<By>(fresh ? "days" : "now");
  const [up, setUp] = useState(false);
  const n = of.students.length;
  const people = [...of.students].sort((a, b) => {
    const names = a.name.localeCompare(b.name);
    if (by === "name") return up ? -names : names;
    return (value[by](b) - value[by](a)) * (up ? -1 : 1) || names;
  });
  const sort = (id: By) => {
    setUp(id === by ? !up : false);
    setBy(id);
  };
  const went = of.students.filter((x) => x.days > 0).length;
  const done = of.students.filter((x) => x.homework).length;
  const areas: Area[] = [...of.areas].sort((a, b) => a.share - b.share);
  return (
    <Panel label={of.name} className={t.look}>
      <div className={t.top}>
        <Tray
          label="Show"
          id="list-show"
          options={[
            { id: "students", label: "Students" },
            { id: "skills", label: "Skills" },
          ]}
          value={show}
          onChange={setShow}
        />
        {show === "students" && !fresh && (
          <p className={t.key}>
            <u /> First exam <b /> Now
          </p>
        )}
      </div>
      {show === "students" ? (
        <>
          <div className={t.sorts} role="group" aria-label="Sort by">
            {HEADS.map((h) => (
              <button
                key={h.id}
                type="button"
                className={t[h.id]}
                aria-pressed={by === h.id}
                onClick={() => sort(h.id)}
              >
                <span className={t.long}>{h.label}</span>
                <span className={t.brief}>{h.brief}</span>
                {by === h.id && (
                  <i data-up={up || undefined}>
                    <Chevron down />
                  </i>
                )}
              </button>
            ))}
            {!fresh && (
              <span className={t.scale} aria-hidden="true">
                {[1000, 1200, 1400].map((v) => (
                  <i key={v} style={{ left: at(v) }}>
                    {v}
                  </i>
                ))}
              </span>
            )}
          </div>
          <div className={`${t.row} ${t.class}`}>
            <Row
              name="Class average"
              now={of.now}
              change={of.change}
              days={`${went} of ${n}`}
              homework={`${done} of ${n}`}
              none="After 2 exams"
            />
          </div>
          <ul className={t.rows}>
            {people.map((x) => (
              <li key={x.id}>
                <button type="button" className={t.row} onClick={() => openStudent(x)}>
                  <Row
                    name={x.name}
                    now={x.now}
                    change={x.change}
                    days={daysIn(x.days)}
                    homework={x.homework ? "Done" : "Not done"}
                    none={noScore(x)}
                  />
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <ul className={t.areas}>
          {areas.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => openArea(a)}>
                <b>{a.name}</b>
                <Meter value={a.share / 100} label={`${a.share}% of the way`} />
                <span>{of.early ? EARLY : STRENGTH[strength(a.share)]}</span>
                <Chevron />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
