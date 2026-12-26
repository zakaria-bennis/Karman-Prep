"use client";
/*
 * One class at a glance: the answer said in a line, then every student by name, standing in groups, so
 * how many stand where is seen before a number is read. Another question moves the same names into
 * other groups. A name opens that student, an area its skills. The rules are src/lib/school/glance.ts.
 */
import { motion } from "framer-motion";
import { useState, type CSSProperties } from "react";
import { outOf, signed } from "@/components/portal-kit/format";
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
import { removeStudent } from "../actions";
import { Ask } from "./Ask";
import { AssignButton } from "./AssignRoom";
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

/** So many names stand under each other before a group takes another column. */
const TALL = 8;

export function ClassGroups({
  classId,
  className,
  glance,
  students,
  workId,
  openFirst,
}: {
  classId: string;
  className: string;
  glance: Glance;
  students: readonly OpenStudent[];
  /** The homework the page speaks of. */
  workId: string | null;
  /** The seat a link opens (?student=). */
  openFirst: string | null;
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
  // the areas in one group alone stand in two columns, not in bars across the whole page
  const tall = by === "skills" && groups.length === 1 ? TALL / 2 : TALL;
  const wide = (k: number) => Math.max(1, Math.ceil(k / tall));
  const columns = groups.reduce((k, x) => k + wide(x.pieces.length), 0);
  return (
    <>
      <Panel label={className} className={g.look}>
        <Tray label="Show" id="class-by" options={BY} value={by} onChange={setBy} />
        <div className={g.said} role="status">
          <h2>{head}</h2>
          <p>{line}</p>
        </div>
        <div className={g.groups} data-by={by} style={{ "--columns": columns } as CSSProperties}>
          {groups.map((x) => (
            <section
              key={x.name}
              style={
                {
                  "--wide": wide(x.pieces.length),
                  "--tall": Math.ceil(x.pieces.length / wide(x.pieces.length)),
                } as CSSProperties
              }
            >
              <h3>
                {x.name} <span>{x.pieces.length}</span>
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
        {by === "homework" && workId && (
          <Way href={`/school/homework/${workId}`} className={`${QUIET} ${g.work}`}>
            See the homework
          </Way>
        )}
      </Panel>
      <Sheet open={!!student} title={student?.name ?? ""} onClose={close}>
        {student && (
          <OneStudent
            x={student}
            classId={classId}
            className={className}
            work={glance.work}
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
  onGone,
}: {
  x: OpenStudent;
  classId: string;
  className: string;
  work: Glance["work"];
  onGone: () => void;
}) {
  const facts: [string, string][] = [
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
    ...(work && x.homework !== null
      ? [["Homework", `${work.title}, ${x.homework ? "done" : "not done"}`] as [string, string]]
      : []),
    ...(x.stuck
      ? [
          ["Keeps missing", `${x.stuck.name}, ${outOf(x.stuck.right, x.stuck.total)} right`] as [
            string,
            string,
          ],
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
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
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
        <Ask
          title={`Remove ${x.firstName}?`}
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
          {x.firstName} leaves {className} and its homework. Their practice stays theirs.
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
