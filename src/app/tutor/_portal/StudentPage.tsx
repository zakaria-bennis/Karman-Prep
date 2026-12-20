"use client";

// One student, as a tutor plans and teaches them (founder, 2026-11-30: one even grid, readable in
// ten seconds). Three views:
//   Plan      the brief as four equal tiles: the last exam, what they are struggling with,
//             "Teach today" (the tutor's own ordered plan) and homework
//   Skills    every one of the 72, at their level
//   Statuses  what their parents were told after each session, and any still owed
import { useEffect, useState } from "react";
import { SKILLS72 } from "@/lib/skills/ids72";
import { SECTIONS } from "@/app/dashboard/student/_portal/skills72";
import { LevelSquares } from "@/components/portal-kit/levels";
import type { StudentView } from "@/lib/tutor-portal/types";
import { Chev, Empty, Head, Seg } from "./Bits";
import Assign from "./Assign";
import { ExamTile, MissedTile, PlanTile, usePlan } from "./BriefTiles";
import type { Go } from "./go";
import { HomeworkList } from "./HomeworkList";
import { Mark } from "./marks";
import { dateLong, dayIn, useTutor } from "./tutorData";
import { useStudentView } from "./useStudentView";
import { Dishonesty } from "./Dishonesty";
import t from "./tutor.module.css";

const ID_OF = new Map(SKILLS72.map((s) => [s.name, s.id]));
const ids = (skills: readonly string[]) =>
  skills.map((s) => ID_OF.get(s)).filter((x): x is string => !!x);

type View = "plan" | "skills" | "statuses";
const VIEWS = [
  { id: "plan", name: "Plan" },
  { id: "skills", name: "Skills" },
  { id: "statuses", name: "Statuses" },
] as const;

function Skills({ v }: { v: StudentView }) {
  return (
    <section className={t.glass} aria-labelledby="skills">
      <h2 id="skills">Skills</h2>
      <div className={t.domains}>
        {SECTIONS.flatMap((section) => {
          const domains = [
            ...new Set(SKILLS72.filter((s) => s.section === section).map((s) => s.domain)),
          ];
          return domains.map((d) => (
            <div key={d} className={t.domain}>
              <b>{d}</b>
              <LevelSquares
                skills={SKILLS72.filter((s) => s.domain === d).map((s) => ({
                  name: s.name,
                  level: v.skills[s.name]?.level ?? 0,
                }))}
              />
            </div>
          ));
        })}
      </div>
    </section>
  );
}

function Notes({ v, onGo }: { v: StudentView; onGo: Go }) {
  return (
    <section className={t.glass} aria-labelledby="notes">
      <h2 id="notes">Statuses</h2>
      {v.notesDue.length > 0 && (
        <ul className={t.rows}>
          {v.notesDue.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                className={t.row}
                onClick={() => onGo({ student: v.clerkId, session: n.id, note: true })}
              >
                <span className={t.rowText}>
                  <b>Status for {v.first}&apos;s parents</b>
                  <span>Session {dayIn(n.end)}</span>
                </span>
                <Chev />
              </button>
            </li>
          ))}
        </ul>
      )}
      {v.notes.length === 0 && v.notesDue.length === 0 ? (
        <Empty
          title="No statuses yet"
          line={`The status you send ${v.first}'s parents after each session shows here.`}
        />
      ) : (
        <ul className={t.rows}>
          {v.notes.map((n) => (
            <li key={n.at} className={t.noteItem}>
              <span className={t.mute}>{dateLong(n.at)}</span>
              <p>{n.body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PlanView({
  v,
  onGo,
  onAssign,
  onChanged,
  onPlan,
}: {
  v: StudentView;
  onGo: Go;
  onAssign: (skillIds: string[]) => void;
  onChanged: () => void;
  /** The plan as edited here, so the header's Assign preselects it. */
  onPlan: (skills: string[]) => void;
}) {
  const data = useTutor();
  const [plan, save, error] = usePlan(v.plan, { studentClerkId: v.clerkId });
  const skills = plan.map((p) => p.skill).join("\n");
  useEffect(() => onPlan(skills ? skills.split("\n") : []), [skills, onPlan]);
  const planned = ids(plan.map((p) => p.skill));
  // session mode is for a Private booking; a class student's next session is the class's, which
  // has no booking (Start on Zoom and the status would refuse it)
  const privateNext = v.track === "private" ? v.next : null;
  return (
    <div className={t.split}>
      <ExamTile exam={v.exam} predicted={v.student.now} />
      <MissedTile
        missed={v.missed}
        since={v.last?.at ?? null}
        first={v.first}
        plan={plan}
        onAdd={
          data.readOnly
            ? null
            : (m) =>
                save([
                  ...plan,
                  { skill: m.skill, why: `Missed ${m.missed} of ${m.all}`, covered: false },
                ])
        }
        onReview={
          v.brief.queue.length > 0
            ? () => onGo({ student: v.clerkId, session: privateNext?.id ?? "review" })
            : null
        }
      />
      <PlanTile plan={plan} promised={v.promised} readOnly={data.readOnly} save={save}>
        {privateNext && (
          <button
            type="button"
            className={t.go}
            onClick={() => onGo({ student: v.clerkId, session: privateNext.id })}
          >
            Start session
          </button>
        )}
        {!data.readOnly && planned.length > 0 && (
          <button type="button" className={t.soft} onClick={() => onAssign(planned)}>
            Assign these
          </button>
        )}
        {error && <span className={t.err}>{error}</span>}
      </PlanTile>
      <section className={t.glass} aria-labelledby="hw">
        <h2 id="hw">Homework</h2>
        {v.homework.length === 0 ? (
          <Empty
            art={<Mark name="today" size={36} />}
            title="No homework yet"
            line={`Assign a skill and it lands in ${v.first}'s Homework, then ticks itself off when done.`}
          >
            {!data.readOnly && (
              <button type="button" className={t.go} onClick={() => onAssign(planned)}>
                Assign
              </button>
            )}
          </Empty>
        ) : (
          <HomeworkList rows={v.homework} readOnly={data.readOnly} onChanged={onChanged} />
        )}
      </section>
    </div>
  );
}

export default function StudentPage({ clerkId, onGo }: { clerkId: string; onGo: Go }) {
  const data = useTutor();
  const [got, again] = useStudentView(clerkId);
  const [assign, setAssign] = useState<string[] | null>(null);
  const [view, setView] = useState<View>("plan");
  // the plan as last edited on this page (null until the plan view reports it)
  const [edited, setEdited] = useState<string[] | null>(null);
  const back = { label: "Students", go: () => onGo({ page: "students" }) };

  if (got.state === "loading")
    return (
      <div className={t.page}>
        <Head title="Student" back={back} />
        <div className={t.split}>
          <div className={t.skeleton} />
          <div className={t.skeleton} />
        </div>
      </div>
    );
  if (got.state === "error")
    return (
      <div className={t.page}>
        <Head title="Student" back={back} />
        <section className={t.glass}>
          <Empty title="This page didn't open" line={got.error}>
            <button type="button" className={t.soft} onClick={again}>
              Try again
            </button>
          </Empty>
        </section>
      </div>
    );
  const v = got.view;

  // Assign is a page of its own. A class student opens their class's list with them chosen; a
  // Private or code student opens the tutor's other students of the same kind.
  if (assign !== null)
    return (
      <Assign
        title="Assign"
        back={{ label: v.name, go: () => setAssign(null) }}
        source={
          v.cohortId
            ? { cohortId: v.cohortId }
            : {
                clerkIds: [
                  v.clerkId,
                  ...data.students
                    .filter((s) => !s.cohortId && s.clerkId !== v.clerkId)
                    .map((s) => s.clerkId),
                ].slice(0, 30),
              }
        }
        start={v.id}
        picked={assign}
        onChanged={again}
      />
    );

  return (
    <div className={t.page}>
      <Head title={v.name} back={back}>
        {!data.readOnly && (
          <button
            type="button"
            className={t.soft}
            onClick={() => setAssign(ids(edited ?? v.plan.map((p) => p.skill)))}
          >
            Assign
          </button>
        )}
        {data.kind === "staff" && (
          <button
            type="button"
            className={t.soft}
            onClick={() => onGo({ page: "chat", chatWith: v.clerkId })}
          >
            Message
          </button>
        )}
      </Head>
      <Dishonesty clerkId={v.clerkId} cohortId={v.cohortId} />
      <Seg label="Show" options={VIEWS} value={view} onChange={setView} />
      {view === "plan" ? (
        <PlanView v={v} onGo={onGo} onAssign={setAssign} onChanged={again} onPlan={setEdited} />
      ) : view === "skills" ? (
        <Skills v={v} />
      ) : (
        <Notes v={v} onGo={onGo} />
      )}
    </div>
  );
}
