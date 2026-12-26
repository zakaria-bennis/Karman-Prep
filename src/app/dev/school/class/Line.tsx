"use client";
// The class as one line over the weeks, with every student's own line thin behind it. A student's name,
// pointed at or reached by key, lights their line.
import { useState } from "react";
import { outOf, signed } from "@/components/portal-kit/format";
import { Meter, Panel } from "@/components/portal-kit/kit";
import { AssignButton } from "@/app/school/_portal/AssignRoom";
import { Tray } from "@/app/school/_portal/Tray";
import { noScore, type LookProps } from "./ClassLook";
import { EARLY, STRENGTH, WEEKS, daysIn, strength, type ClassSample, type Student } from "./sample";
import { useWidth } from "./useWidth";
import c from "./class.module.css";
import l from "./line.module.css";

type By = "score" | "practice" | "homework";
const BY: { id: By; label: string }[] = [
  { id: "score", label: "Score" },
  { id: "practice", label: "Practice" },
  { id: "homework", label: "Homework" },
];
const rank: Record<By, (x: Student) => number> = {
  score: (x) => x.now ?? x.exams.length - 2,
  practice: (x) => x.days * 1000 + x.questions,
  homework: (x) => Number(x.homework),
};

function Chart({ of, lit }: { of: ClassSample; lit: Student | null }) {
  const [box, width] = useWidth<HTMLDivElement>();
  const narrow = width < 520;
  const height = narrow ? 260 : 360;
  const pad = { left: 48, right: narrow ? 16 : 24, top: 8, bottom: 32 };
  const scored = of.students.filter((x) => x.now !== null);
  const all = scored.flatMap((x) => x.exams.map((e) => e.score));
  const low = Math.min(...all) - 40;
  const high = Math.max(...all) + 40;
  const step = high - low > 500 ? 200 : 100;
  const ticks: number[] = [];
  for (let t = Math.ceil(low / step) * step; t <= high; t += step) ticks.push(t);
  const X = (week: number) => pad.left + (week / WEEKS) * (width - pad.left - pad.right);
  const Y = (v: number) =>
    pad.top + (1 - (v - low) / (high - low)) * (height - pad.top - pad.bottom);
  const path = (p: { week: number; score: number }[]) =>
    p.map((e, i) => `${i ? "L" : "M"}${X(e.week).toFixed(1)} ${Y(e.score).toFixed(1)}`).join("");
  const months = [
    { week: 0, name: "September" },
    { week: 2.4, name: "October" },
    { week: 6.9, name: "November" },
    { week: 11.1, name: "December" },
  ];
  const end = of.line[of.line.length - 1];
  return (
    <div ref={box} className={l.chart} style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`Class average from ${of.now! - of.change!} in September to ${of.now} now`}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line className={l.grid} x1={pad.left} x2={width - pad.right} y1={Y(t)} y2={Y(t)} />
              <text x={pad.left - 10} y={Y(t) + 4} textAnchor="end">
                {t}
              </text>
            </g>
          ))}
          {months.map((m, i) => (
            <text
              key={m.name}
              x={i === 3 ? width - pad.right : X(m.week)}
              y={height - 8}
              textAnchor={i === 3 ? "end" : "start"}
            >
              {narrow ? m.name.slice(0, 3) : m.name}
            </text>
          ))}
          {scored.map((x) => (
            <path key={x.id} className={l.one} d={path(x.exams)} />
          ))}
          <path className={l.halo} d={path(of.line)} />
          <path className={l.class} d={path(of.line)} data-dim={lit !== null || undefined} />
          <circle className={l.end} cx={X(end.week)} cy={Y(end.score)} r="6" />
          {lit && lit.exams.length > 0 && (
            <g className={l.lit}>
              <path d={path(lit.exams)} />
              {lit.exams.map((e) => (
                <circle key={e.week} cx={X(e.week)} cy={Y(e.score)} r="5" />
              ))}
            </g>
          )}
        </svg>
      )}
    </div>
  );
}

export default function Line({ of, openStudent, openArea }: LookProps) {
  const fresh = of.now === null;
  const [by, setBy] = useState<By>(fresh ? "practice" : "score");
  const [lit, setLit] = useState<Student | null>(null);
  const n = of.students.length;
  const scored = of.students.filter((x) => x.now !== null);
  const went = of.students.filter((x) => x.days > 0).length;
  const people = [...of.students].sort(
    (a, b) => rank[by](b) - rank[by](a) || a.name.localeCompare(b.name)
  );
  return (
    <div className={l.look}>
      <Panel label="The class" className={l.main}>
        {fresh ? (
          <div className={c.wait}>
            <h2>The class score starts after 2 exams</h2>
            <p>{outOf(went, n)} students practiced this week.</p>
            <AssignButton start={{ classId: "p2" }} label="Assign an exam" />
          </div>
        ) : (
          <>
            <div className={l.top}>
              <p className={l.score}>
                <span>{lit ? lit.name : "Average predicted score"}</span>
                <b>{lit?.now ?? of.now}</b>
                <strong>{signed(lit?.change ?? of.change!)} since September</strong>
              </p>
            </div>
            <Chart of={of} lit={lit} />
            {scored.length < n && (
              <p className={c.note}>
                From the {scored.length} of {n} students with 2 exams or more. Thin lines are
                students.
              </p>
            )}
          </>
        )}
      </Panel>
      <Panel title="Skills" className={l.areas}>
        <ul>
          {of.areas.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => openArea(a)}>
                <span>{a.name}</span>
                <small>{of.early ? EARLY : STRENGTH[strength(a.share)]}</small>
                <Meter value={a.share / 100} label={`${a.share}% of the way`} />
              </button>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Students" className={l.side}>
        <Tray label="Show" id="line-by" options={BY} value={by} onChange={setBy} />
        <ul className={l.people}>
          {people.map((x) => (
            <li key={x.id}>
              <button
                type="button"
                onClick={() => openStudent(x)}
                onPointerEnter={(e) => e.pointerType === "mouse" && x.now !== null && setLit(x)}
                onPointerLeave={() => setLit(null)}
                onFocus={(e) => e.target.matches(":focus-visible") && x.now !== null && setLit(x)}
                onBlur={() => setLit(null)}
              >
                <span>{x.name}</span>
                {by === "score" ? (
                  x.now === null ? (
                    <small>{noScore(x)}</small>
                  ) : (
                    <>
                      <b>{x.now}</b>
                      <i>{signed(x.change!)}</i>
                    </>
                  )
                ) : by === "practice" ? (
                  <b data-none={!x.days || undefined}>{daysIn(x.days)}</b>
                ) : (
                  <b data-none={!x.homework || undefined}>{x.homework ? "Done" : "Not done"}</b>
                )}
              </button>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
