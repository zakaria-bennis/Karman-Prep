"use client";
/*
 * One class at a glance: how the class is doing, and how each student is doing. Three designs of the
 * same page: a line over the weeks (Line), one list (List), and the class standing in groups (Groups).
 * In each, one press opens a student or an area.
 */
import { useState } from "react";
import { signed } from "@/components/portal-kit/format";
import { Meter } from "@/components/portal-kit/kit";
import { AssignButton, AssignRoom } from "@/app/school/_portal/AssignRoom";
import Sheet from "@/app/school/_portal/Sheet";
import { Head } from "@/app/school/_portal/bits";
import { ON_SKY } from "@/app/school/_portal/btn";
import s from "@/app/school/_portal/school.module.css";
import Groups from "./Groups";
import Line from "./Line";
import List from "./List";
import type { Look } from "./looks";
import {
  CLASSES,
  EARLY,
  HOMEWORK,
  STRENGTH,
  daysIn,
  kitOf,
  strength,
  type Area,
  type ClassName,
  type ClassSample,
  type Student,
} from "./sample";
import c from "./class.module.css";

export interface LookProps {
  of: ClassSample;
  openStudent: (x: Student) => void;
  openArea: (a: Area) => void;
}

/** What a score says when there is none yet: a prediction takes two exams. */
export const noScore = (x: Student) => (x.exams.length ? "1 of 2 exams taken" : "No exam yet");

function StudentSheet({ x, areas }: { x: Student; areas: Area[] }) {
  const order = areas.map((a, i) => ({ a, share: x.areas[i] })).sort((p, q) => q.share - p.share);
  return (
    <>
      <dl className={c.facts}>
        <div>
          <dt>Predicted score</dt>
          <dd>{x.now === null ? noScore(x) : `${x.now}, ${signed(x.change!)} since September`}</dd>
        </div>
        <div>
          <dt>Practice this week</dt>
          <dd>{x.days ? `${daysIn(x.days)}, ${x.questions} questions` : "None"}</dd>
        </div>
        <div>
          <dt>Last homework</dt>
          <dd>
            {HOMEWORK}, {x.homework ? "done" : "not done"}
          </dd>
        </div>
        <div>
          <dt>Strongest</dt>
          <dd>{order[0].a.name}</dd>
        </div>
        <div>
          <dt>Weakest</dt>
          <dd>{order[order.length - 1].a.name}</dd>
        </div>
      </dl>
      <AssignButton
        label="Assign practice"
        hears={`Assign practice to ${x.name}`}
        start={{ classId: "p2", seatIds: [x.id] }}
      />
    </>
  );
}

const AreaSheet = ({ a, early }: { a: Area; early: boolean }) => (
  <ul className={c.skills}>
    {a.skills.map((k) => (
      <li key={k.id}>
        <span>{k.name}</span>
        <Meter value={k.share / 100} label={`${k.name}: ${STRENGTH[strength(k.share)]}`} />
        <small>{early ? EARLY : STRENGTH[strength(k.share)]}</small>
      </li>
    ))}
  </ul>
);

export function ClassLook({ look, of }: { look: Look; of: ClassName }) {
  const x: ClassSample = CLASSES[of];
  const [student, setStudent] = useState<Student | null>(null);
  const [area, setArea] = useState<Area | null>(null);
  const View = { line: Line, list: List, groups: Groups }[look];
  return (
    <AssignRoom kit={kitOf(x)}>
      <div className={s.page}>
        <Head
          title={x.name}
          back={{ href: "/school/classes", label: "Classes" }}
          actions={
            <>
              <button type="button" className={ON_SKY}>
                Settings
              </button>
              <AssignButton start={{ classId: "p2" }} />
            </>
          }
        />
        <View of={x} openStudent={setStudent} openArea={setArea} />
      </div>
      <Sheet open={student !== null} title={student?.name ?? ""} onClose={() => setStudent(null)}>
        {student && <StudentSheet x={student} areas={x.areas} />}
      </Sheet>
      <Sheet open={area !== null} title={area?.name ?? ""} onClose={() => setArea(null)}>
        {area && <AreaSheet a={area} early={x.early} />}
      </Sheet>
    </AssignRoom>
  );
}
