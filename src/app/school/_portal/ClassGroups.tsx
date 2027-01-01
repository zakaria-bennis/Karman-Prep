"use client";
/*
 * One class at a glance: the answer said in a line, then every student by name, standing in groups, so
 * how many stand where is seen before a number is read. Another question moves the same names into
 * other groups. A name opens that student, an area its skills. The rules are src/lib/school/glance.ts.
 */
import { motion } from "framer-motion";
import { useState } from "react";
import { count, outOf, signed } from "@/components/portal-kit/format";
import { Meter, Panel } from "@/components/portal-kit/kit";
import { SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import {
  STRENGTH,
  daysIn,
  examsTaken,
  groupsOf,
  said,
  type Area,
  type By,
  type Glance,
  type GlanceStudent,
} from "@/lib/school/glance";
import type { Slip } from "@/lib/school/teach";
import { removeStudent } from "../actions";
import { Ask } from "./Ask";
import { AssignButton } from "./AssignRoom";
import { MoveStudent } from "./MoveStudent";
import { NudgeButton } from "./Nudge";
import Sheet from "./Sheet";
import { Tray } from "./Tray";
import { Way } from "./Way";
import { QUIET } from "./btn";
import { useCalm } from "./useCalm";
import g from "./classGroups.module.css";
import s from "./school.module.css";

/** A student as their name opens. */
export interface OpenStudent extends GlanceStudent {
  firstName: string;
  /** Questions answered in the last seven days. */
  answered: number;
  /** Their shares right, the week before and this one, when they are slipping (Today names them for it). */
  slip: Slip | null;
  /** The skill they keep missing, when there is one. */
  stuck: { skillId: string; name: string; right: number; total: number } | null;
  ends: { strongest: string; weakest: string } | null;
  /** When they were last nudged, while they cannot be again. */
  nudged: string | null;
}

const BY: { id: By; label: string }[] = [
  { id: "score", label: "Score" },
  { id: "practice", label: "Practice" },
  { id: "homework", label: "Homework" },
  { id: "skills", label: "Skills" },
];

export function ClassGroups({
  classId,
  className,
  glance,
  students,
  openFirst,
  others,
}: {
  classId: string;
  className: string;
  glance: Glance;
  students: readonly OpenStudent[];
  /** The seat a link opens (?student=). */
  openFirst: string | null;
  /** The other classes a student can be moved to. */
  others: { id: string; name: string }[];
}) {
  const still = useCalm();
  const [by, setBy] = useState<By>(glance.average ? "score" : "practice");
  const [seat, setSeat] = useState(openFirst);
  const [areaId, setAreaId] = useState<string | null>(null);
  // a student who left the class while they were open is not here any more
  const student = students.find((x) => x.seatId === seat);
  const area = glance.areas.find((a) => a.id === areaId);
  // closed, the address forgets the student, so a reload does not open them again
  const close = () => {
    setSeat(null);
    const url = new URL(window.location.href);
    if (!url.searchParams.has("student")) return;
    url.searchParams.delete("student");
    window.history.replaceState(window.history.state, "", url);
  };

  const { head, line } = said(glance, by);
  const groups = groupsOf(glance, by);
  return (
    <>
      <Panel label={className} className={g.look}>
        <Tray label="Show" id="class-by" options={BY} value={by} onChange={setBy} />
        <div className={g.said} role="status">
          <h2>{head}</h2>
          <p>{line}</p>
        </div>
        <div className={g.groups} data-by={by}>
          {groups.map((x) => (
            <section key={x.name}>
              <h3 aria-label={`${x.name}, ${count(x.pieces.length)}`}>
                {x.name} <span>{count(x.pieces.length)}</span>
              </h3>
              <ul>
                {x.pieces.map((q) => (
                  <motion.li
                    key={q.id}
                    layoutId={by === "skills" ? undefined : `class-${q.id}`}
                    transition={still ? STILL : SLIDE}
                  >
                    <button
                      type="button"
                      aria-label={q.says ? `${q.name}, ${q.says}` : undefined}
                      onClick={() => (by === "skills" ? setAreaId(q.id) : setSeat(q.id))}
                    >
                      <span>{q.name}</span>
                      {q.says && <b>{q.says}</b>}
                    </button>
                  </motion.li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {by === "homework" && glance.work.length > 0 && (
          <div className={g.does}>
            {glance.work.map((a, i) => {
              const theirs = glance.students.flatMap((x) => x.homework[i] ?? []);
              return (
                <Way key={a.id} href={`/school/homework/${a.id}`} className={`${QUIET} ${g.work}`}>
                  {glance.work.length === 1
                    ? "See the homework"
                    : `${a.title}, ${outOf(theirs.filter(Boolean).length, theirs.length)} done`}
                </Way>
              );
            })}
          </div>
        )}
      </Panel>
      <Sheet open={!!student} title={student?.name ?? ""} onClose={close}>
        {student && (
          <OneStudent
            x={student}
            classId={classId}
            className={className}
            work={glance.work}
            others={others}
            onGone={close}
          />
        )}
      </Sheet>
      <Sheet open={!!area} title={area?.name ?? ""} onClose={() => setAreaId(null)}>
        {area && <OneArea a={area} />}
      </Sheet>
    </>
  );
}

function OneStudent({
  x,
  classId,
  className,
  work,
  others,
  onGone,
}: {
  x: OpenStudent;
  classId: string;
  className: string;
  work: Glance["work"];
  others: { id: string; name: string }[];
  onGone: () => void;
}) {
  const homework = work.flatMap((a, i) =>
    x.homework[i] === null ? [] : `${a.title}, ${x.homework[i] ? "done" : "not done"}`
  );
  const facts: [string, string, ...string[]][] = [
    [
      "Predicted score",
      x.score
        ? `${x.score.now}, ${x.score.change ? `${signed(x.score.change)} since` : "the same as at"} the first exam`
        : x.taken
          ? "1 of 2 exams taken"
          : examsTaken(0),
    ],
    [
      "Last 7 days",
      x.days
        ? `${daysIn(x.days)}, ${x.answered} ${x.answered === 1 ? "question" : "questions"}`
        : "No practice",
    ],
    ...(x.slip
      ? [
          ["Answers right", `${x.slip.to}%, down from ${x.slip.from}% the week before`] as [
            string,
            string,
          ],
        ]
      : []),
    ...(homework.length ? [["Homework", ...homework] as [string, string, ...string[]]] : []),
    ...(x.stuck
      ? [
          [
            "Keeps missing",
            `${x.stuck.name}, ${outOf(x.stuck.total - x.stuck.right, x.stuck.total)} missed`,
          ] as [string, string],
        ]
      : []),
    ...(x.ends
      ? ([
          ["Strongest", x.ends.strongest],
          ["Weakest", x.ends.weakest],
        ] as [string, string][])
      : ([["Skills", STRENGTH.early]] as [string, string][])),
  ];
  return (
    <>
      <dl className={g.facts}>
        {facts.map(([name, ...values]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              {values.map((value, i) => (
                <p key={i}>{value}</p>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <div className={g.does}>
        <AssignButton
          label="Assign practice"
          hears={`Assign practice to ${x.name}`}
          start={{ classId, skillId: x.stuck?.skillId, seatIds: [x.seatId] }}
        />
        {x.days === 0 && (
          <NudgeButton
            classId={classId}
            seatIds={[x.seatId]}
            label="Nudge"
            hears={`Nudge ${x.name}`}
            sent={x.nudged ? `Nudged ${x.nudged}` : undefined}
          />
        )}
        {others.length > 0 && (
          <MoveStudent
            seatId={x.seatId}
            name={x.name}
            from={className}
            to={others}
            after={onGone}
          />
        )}
        <Ask
          title={`Remove ${x.name}?`}
          yes="Remove"
          no={`Keep ${x.firstName}`}
          act={() => removeStudent({ seatId: x.seatId })}
          after={onGone}
          trigger={(ask) => (
            <button
              type="button"
              className={`${s.minor} ${g.last}`}
              data-tone="danger"
              onClick={ask}
            >
              Remove
            </button>
          )}
        >
          {x.name} will be removed from {className} and its homework. Their Pro access ends if they
          are in no other class at your school. Their scores and progress stay in their account. The
          class gets a new code.
        </Ask>
      </div>
    </>
  );
}

function OneArea({ a }: { a: Area }) {
  return (
    <ul className={g.skills}>
      {a.skills.map((k) => (
        <li key={k.id}>
          <span>{k.name}</span>
          <Meter value={k.share / 100} label={`${k.name}: ${k.share}% of the way`} />
          <small>{STRENGTH[k.strength]}</small>
        </li>
      ))}
    </ul>
  );
}
