"use client";

// One student, as a tutor plans and teaches them. The facts a tutor asks first run across the top
// (StudentFacts.tsx), then three views:
//   Plan      the next lesson, picked from what the student most needs (TeachList.tsx), beside
//             how they work, their homework, their last exam and the tutor's own notes
//   Skills    every one of the skills, at its level
//   Statuses  what their parents were told after each session, and any still owed; an outside tutor
//             writes the next one there (CodeStatus.tsx)
import { LEVEL_NAMES, standOf } from "@/lib/play/mastery";
import { useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { LevelBand } from "@/components/portal-kit/levels";
import { glass } from "@/components/portal-kit/kit";
import { CardMark } from "@/app/dashboard/student/_portal/cards/CardMark";
import { SECTIONS } from "@/app/dashboard/student/_portal/skills72";
import { SKILLS72 } from "@/lib/skills/ids72";
import { toTeach } from "@/lib/tutor-portal/brief";
import type { RosterStudent, StudentView } from "@/lib/tutor-portal/types";
import { ASSIGN_MAX } from "@/lib/tutor-portal/assign-view";
import Assign from "./Assign";
import { Away } from "./Away";
import { CodeStatus } from "./CodeStatus";
import { Chev, Empty, Head, Seg } from "./Bits";
import { ChatPause } from "./ChatPause";
import { Dishonesty } from "./Dishonesty";
import type { Go } from "./go";
import { HomeworkList } from "./HomeworkList";
import { AddSession } from "./OwnSession";
import { PlanOff, planOff } from "./PlanOff";
import { StudentFacts } from "./StudentFacts";
import { LastExam, MyNotes } from "./StudentPanels";
import { Blank, TeachList, type TeachItem } from "./TeachList";
import { dateLong, dayIn, useTutor } from "./tutorData";
import { usePlan } from "./usePlan";
import { useQuietRefresh } from "./useQuietRefresh";
import { useStudentView } from "./useStudentView";
import { useAssignOpen } from "./useAssignOpen";
import s from "./student.module.css";
import t from "./tutor.module.css";

const ID_OF = new Map(SKILLS72.map((k) => [k.name, k.id]));
const ids = (skills: readonly string[]) =>
  skills.map((k) => ID_OF.get(k)).filter((x): x is string => !!x);

type View = "plan" | "skills" | "statuses";
const VIEWS = [
  { id: "plan", name: "Plan" },
  { id: "skills", name: "Skills" },
  { id: "statuses", name: "Statuses" },
] as const;

function Skills({ v }: { v: StudentView }) {
  return (
    <div className={s.domains}>
      {SECTIONS.flatMap((section) =>
        [...new Set(SKILLS72.filter((k) => k.section === section).map((k) => k.domain))].map(
          (domain) => {
            const skills = SKILLS72.filter((k) => k.domain === domain);
            const level = (name: string) => v.skills[name]?.level ?? 0;
            return (
              <section
                key={domain}
                className={`${glass} ${s.panel}`}
                aria-label={`${domain}, ${section}`}
              >
                <header>
                  <h2>{domain}</h2>
                </header>
                <LevelBand
                  counts={LEVEL_NAMES.map(
                    (_, at) => skills.filter((k) => level(k.name) === at).length
                  )}
                  begun={skills.filter((k) => !level(k.name) && v.skills[k.name]?.tried).length}
                />
                <ul className={s.gems}>
                  {skills.map((k) => (
                    <li key={k.id}>
                      <CardMark {...standOf(v.skills[k.name] ?? { level: 0 })} size={26} label />
                      {k.name}
                    </li>
                  ))}
                </ul>
              </section>
            );
          }
        )
      )}
    </div>
  );
}

function Statuses({ v, onGo }: { v: StudentView; onGo: Go }) {
  return (
    <section className={`${glass} ${s.panel}`} aria-labelledby="notes">
      <header>
        <h2 id="notes">Statuses</h2>
      </header>
      {v.notesDue.length > 0 && (
        <ul className={t.rows}>
          {v.notesDue.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                className={t.row}
                onClick={() => onGo({ page: "chat", view: "statuses", status: n.id })}
              >
                <span className={t.rowText}>
                  <b>Write the status for {v.first}&apos;s parents</b>
                  <span>Session {dayIn(n.start)}</span>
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
          line={`What you send ${v.first}'s parents after each session shows here.`}
        />
      ) : (
        <ul className={s.sent}>
          {v.notes.map((n) => (
            <li key={n.at}>
              <b>{dateLong(n.at)}</b>
              <p>{n.body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** What to teach, as Next lesson lists it. */
export const teachItems = (v: Pick<StudentView, "findings">): TeachItem[] =>
  (v.findings?.teach ?? []).map((f) => ({
    name: f.name,
    section: f.section,
    says: f.says,
    todo: f.todo,
    end: `Missed ${f.missed} of ${f.of}`,
  }));

function PlanView({
  v,
  plan: [plan, save, error],
  note,
  onNote,
  onGo,
  onAssign,
  onStatus,
  onChanged,
}: {
  v: StudentView;
  plan: ReturnType<typeof usePlan>;
  note: string;
  onNote: (words: string) => void;
  onGo: Go;
  onAssign: (skillIds: string[]) => void;
  /** Opens the status to the parents: an outside tutor's only. */
  onStatus: () => void;
  onChanged: () => void;
}) {
  const data = useTutor();
  const planned = ids(toTeach(plan).map((p) => p.skill));
  // session mode is for a Private booking; a class student's next session is the class's, which has
  // no booking, so their questions are gone through without one
  const booking = v.track === "private" ? (v.ended ?? v.next?.id) : undefined;
  const questions = v.brief.queue.length > 0;
  return (
    <div className={s.columns}>
      <div>
        <TeachList
          title="Next lesson"
          items={teachItems(v)}
          plan={plan}
          save={save}
          readOnly={data.readOnly}
          error={error}
          promised={v.promised}
          asked={v.next?.asked ? { who: v.first, ...v.next.asked } : null}
          empty={{
            title: "Nothing to teach from yet",
            line: `What ${v.first} misses in practice shows here.`,
          }}
        >
          {(booking || questions) && (
            <button
              type="button"
              className={kit.go}
              onClick={() => onGo({ student: v.clerkId, session: booking ?? "review" })}
            >
              {booking ? "Start session" : "Go through mistakes"}
            </button>
          )}
          {!data.readOnly && planned.length > 0 && (
            <button type="button" className={kit.quiet} onClick={() => onAssign(planned)}>
              Set as homework
            </button>
          )}
          {!data.readOnly && v.track === "code" && (
            <button type="button" className={kit.quiet} onClick={onStatus}>
              Write to parents
            </button>
          )}
        </TeachList>
        <MyNotes key={v.clerkId} v={{ ...v, myNote: note }} onSaved={onNote} />
      </div>
      <div>
        <LastExam exam={v.exam} />
        <section className={`${glass} ${s.panel}`} aria-labelledby="hw">
          <header>
            <h2 id="hw">Homework</h2>
            {!data.readOnly && v.homework.length > 0 && (
              <button type="button" className={kit.quiet} onClick={() => onAssign([])}>
                Assign
              </button>
            )}
          </header>
          {v.homework.length === 0 ? (
            <Empty
              title="None set"
              line={`${v.first} sees it in their portal, and you see here when it's done.`}
            >
              {!data.readOnly && (
                <button type="button" className={kit.quiet} onClick={() => onAssign(planned)}>
                  Assign
                </button>
              )}
            </Empty>
          ) : (
            <HomeworkList rows={v.homework} readOnly={data.readOnly} onChanged={onChanged} />
          )}
        </section>
      </div>
    </div>
  );
}

/** One student's page is not the next one's: what is open in it is theirs. */
export default function StudentPage(props: Parameters<typeof One>[0]) {
  return <One key={props.clerkId} {...props} />;
}

function One({
  clerkId,
  onGo,
  statuses = false,
}: {
  clerkId: string;
  onGo: Go;
  /** Open on Statuses, from the address. */
  statuses?: boolean;
}) {
  const data = useTutor();
  const [got, again] = useStudentView(clerkId);
  const known = data.students.find((x) => x.clerkId === clerkId);
  const assigning = useAssignOpen<string[]>(`student ${clerkId}`, []);
  const back = { label: "Students", go: () => onGo({ page: "students" }) };

  if (got.state === "loading")
    return (
      <div className={t.page}>
        <Head title={known?.name ?? "Student"} back={back}>
          {known && <Actions of={known} onGo={onGo} />}
        </Head>
        <div className={`${glass} ${s.facts}`} data-student aria-hidden="true" />
        <div className={`${t.seg} ${s.choice}`} aria-hidden="true" />
        <Blank />
      </div>
    );
  if (got.state === "error")
    return (
      <div className={t.page}>
        <Head title={known?.name ?? "Student"} back={back} />
        <section className={`${glass} ${s.panel}`}>
          {planOff(data) ? (
            <PlanOff onGo={onGo} />
          ) : (
            <Empty title="This page didn't open" line={got.error}>
              <button type="button" className={kit.go} onClick={again}>
                Try again
              </button>
            </Empty>
          )}
        </section>
      </div>
    );
  return (
    <Open
      v={got.view}
      again={again}
      back={back}
      onGo={onGo}
      statuses={statuses}
      assigning={assigning}
    />
  );
}

/** How they are doing and what can be done about it: known from the list, so it stands while the page is read. */
function Actions({ of, onGo }: { of: RosterStudent; onGo: Go }) {
  const { kind } = useTutor();
  return (
    <>
      <Away of={of} />
      {kind === "staff" && (
        <button
          type="button"
          className={`${kit.quiet} ${t.onSky}`}
          onClick={() => onGo({ page: "chat", chatWith: of.clerkId })}
        >
          Message
        </button>
      )}
    </>
  );
}

/** The page once it is read. What the tutor changes is kept here, since the views and Assign come and go
 *  over a reading made before it. */
function Open({
  v,
  again,
  back,
  onGo,
  statuses,
  assigning,
}: {
  v: StudentView;
  again: () => void;
  back: { label: string; go: () => void };
  onGo: Go;
  statuses: boolean;
  assigning: ReturnType<typeof useAssignOpen<string[]>>;
}) {
  const data = useTutor();
  const refresh = useQuietRefresh();
  const [view, setView] = useState<View>(statuses ? "statuses" : "plan");
  const [add, setAdd] = useState(false);
  const plan = usePlan(v.plan, { studentClerkId: v.clerkId });
  const [note, setNote] = useState(v.myNote);
  const [sat, setSat] = useState(v.sat.chosen);
  const known = data.students.find((x) => x.clerkId === v.clerkId);

  // Assign is a page of its own. A class student opens their class's list with them chosen; a
  // Private or code student opens the tutor's other students of the same kind.
  if (assigning.asked !== null)
    return (
      <Assign
        title="Assign"
        back={{ label: v.name, go: assigning.close }}
        detail={assigning.detail}
        source={
          v.cohortId
            ? { cohortId: v.cohortId }
            : {
                clerkIds: [
                  v.clerkId,
                  ...data.students
                    .filter((x) => x.track !== "cohort" && x.clerkId !== v.clerkId)
                    .map((x) => x.clerkId),
                ].slice(0, ASSIGN_MAX),
              }
        }
        start={v.id}
        picked={assigning.asked}
        onChanged={again}
      />
    );

  return (
    <div className={t.page}>
      <Head title={v.name} back={back}>
        {known && <Actions of={known} onGo={onGo} />}
      </Head>
      <Dishonesty clerkId={v.clerkId} cohortId={v.cohortId} />
      {data.kind === "staff" && <ChatPause clerkId={v.clerkId} />}
      <StudentFacts v={v} sat={sat} onSat={setSat} onGo={onGo} onAdd={() => setAdd(true)} />
      <Seg label="Show" options={VIEWS} value={view} onChange={setView} />
      {view === "plan" ? (
        <PlanView
          v={v}
          plan={plan}
          note={note}
          onNote={setNote}
          onGo={onGo}
          onAssign={(skills) => assigning.open(skills, true)}
          onStatus={() => setView("statuses")}
          onChanged={again}
        />
      ) : view === "skills" ? (
        <Skills v={v} />
      ) : (
        <>
          {v.track === "code" && !data.readOnly && (
            <CodeStatus
              v={v}
              onKept={() => {
                again();
                // and the Statuses page lists it
                refresh();
              }}
            />
          )}
          <Statuses v={v} onGo={onGo} />
        </>
      )}
      {known && v.track === "code" && (
        <AddSession
          open={add}
          students={[known]}
          onGo={onGo}
          onClose={() => setAdd(false)}
          onAdded={again}
        />
      )}
    </div>
  );
}
