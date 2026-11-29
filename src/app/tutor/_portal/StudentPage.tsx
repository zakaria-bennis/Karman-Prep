"use client";

// One student, everything a tutor needs before, during and after a session, on one page:
//   Brief     what they did since last time, what was promised, three things to teach today
//   Missed    the questions they got wrong since last time, flagged ones first
//   Score     the predicted score and the last exam
//   Homework  what was set and whether it is done (it checks itself), with Assign one press away
//   Skills    every one of the 72, at their level
//   Notes     what their parents were told
import { useState } from "react";
import { SKILLS72 } from "@/lib/skills/ids72";
import { SECTIONS } from "@/app/dashboard/student/_portal/skills72";
import type { StudentView } from "@/lib/tutor-portal/types";
import { Chev, Empty, Head } from "./Bits";
import { AssignSheet } from "./AssignSheet";
import { actionAssign } from "./actions";
import type { Go } from "./go";
import { HomeworkList } from "./HomeworkList";
import { Mark } from "./marks";
import { dateLong, dayIn, useTutor } from "./tutorData";
import { useStudentView } from "./useStudentView";
import t from "./tutor.module.css";

const ID_OF = new Map(SKILLS72.map((s) => [s.name, s.id]));

function Brief({ v, onGo, onAssign }: { v: StudentView; onGo: Go; onAssign: () => void }) {
  const { brief } = v;
  const pct = brief.answered ? Math.round((brief.right / brief.answered) * 100) : null;
  return (
    <section className={t.glass} aria-labelledby="brief">
      <h2 id="brief">
        Brief
        <small>{v.last ? `Since ${dayIn(v.last.at)}` : "Last two weeks"}</small>
      </h2>
      {v.promised && (
        <p className={t.promise}>
          <b>You said you&apos;d cover</b>
          {v.promised}
        </p>
      )}
      <div className={t.facts}>
        <div className={t.fact}>
          <b>{brief.answered}</b>
          <span>answered</span>
        </div>
        <div className={t.fact}>
          <b>{pct === null ? "None" : `${pct}%`}</b>
          <span>right</span>
        </div>
        <div className={t.fact}>
          <b>{brief.days}</b>
          <span>{brief.days === 1 ? "day on" : "days on"}</span>
        </div>
      </div>
      {brief.focus.length > 0 ? (
        <>
          <h3 className={t.mute} style={{ padding: "4px 4px 0" }}>
            Teach today
          </h3>
          <ol className={t.focus}>
            {brief.focus.map((f, i) => (
              <li key={f.skill}>
                <i>{i + 1}</i>
                <div>
                  <b>{f.skill}</b>
                  <span>{f.why}</span>
                </div>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className={t.mute} style={{ padding: "0 4px" }}>
          {brief.answered === 0
            ? `Nothing answered since last time. The plan fills in as ${v.first} practices.`
            : "Nothing missed since last time."}
        </p>
      )}
      <div className={t.actions}>
        {v.track !== "code" && v.next && (
          <button
            type="button"
            className={t.go}
            onClick={() => onGo({ student: v.clerkId, session: v.next!.id })}
          >
            Start session
          </button>
        )}
        {brief.queue.length > 0 && (v.track === "code" || !v.next) && (
          <button
            type="button"
            className={t.go}
            onClick={() => onGo({ student: v.clerkId, session: "review" })}
          >
            Go through misses
          </button>
        )}
        {brief.focus.length > 0 && (
          <button type="button" className={t.soft} onClick={onAssign}>
            Assign these
          </button>
        )}
      </div>
    </section>
  );
}

function Score({ v }: { v: StudentView }) {
  const now = v.student.now;
  const exam = v.lastExam;
  return (
    <section className={t.glass} aria-labelledby="score">
      <h2 id="score">Score</h2>
      <div className={t.facts} style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
        <div className={t.fact}>
          <b>{now > 0 ? now : "None yet"}</b>
          <span>predicted</span>
        </div>
        <div className={t.fact}>
          <b>
            {exam ? exam.total : "None"}
            {exam?.change ? (
              <small
                style={{
                  fontSize: 14,
                  marginLeft: 6,
                  color: exam.change > 0 ? "var(--go)" : "var(--warn)",
                }}
              >
                {exam.change > 0 ? `+${exam.change}` : exam.change}
              </small>
            ) : null}
          </b>
          <span>last exam</span>
        </div>
      </div>
      {v.student.testIn !== null && v.student.testIn >= 0 && (
        <p className={t.mute} style={{ padding: "0 4px" }}>
          SAT in {v.student.testIn} {v.student.testIn === 1 ? "day" : "days"}
        </p>
      )}
    </section>
  );
}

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
              <div className={t.squares}>
                {SKILLS72.filter((s) => s.domain === d).map((s) => {
                  const level = v.skills[s.name]?.level ?? 0;
                  return (
                    <i
                      key={s.id}
                      data-level={level}
                      title={`${s.name}: ${["Not started", "Learning", "Understanding", "Proficient"][level]}`}
                    />
                  );
                })}
              </div>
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
      <h2 id="notes">Notes</h2>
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
                  <b>Note for {v.first}&apos;s parents</b>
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
          title="No notes yet"
          line={`What you tell ${v.first}'s parents after each session shows here.`}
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

export default function StudentPage({ clerkId, onGo }: { clerkId: string; onGo: Go }) {
  const data = useTutor();
  const [got, again] = useStudentView(clerkId);
  const [assign, setAssign] = useState<string[] | null>(null);
  const back = { label: "Students", go: () => onGo({ page: "students" }) };

  if (got.state === "loading")
    return (
      <div className={t.page}>
        <Head title="Student" back={back} />
        <div className={t.split}>
          <div>
            <div className={t.skeleton} style={{ height: 260 }} />
          </div>
          <div>
            <div className={t.skeleton} />
          </div>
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
  const focusIds = v.brief.focus.map((f) => ID_OF.get(f.skill)).filter((x): x is string => !!x);

  return (
    <div className={t.page}>
      <Head title={v.name} back={back}>
        {!data.readOnly && (
          <button type="button" className={t.soft} onClick={() => setAssign(focusIds)}>
            Assign
          </button>
        )}
        {data.kind === "staff" && (
          <button type="button" className={t.soft} onClick={() => onGo({ page: "chat" })}>
            Message
          </button>
        )}
      </Head>
      <div className={t.split}>
        <div>
          <Brief v={v} onGo={onGo} onAssign={() => setAssign(focusIds)} />
          <section className={t.glass} aria-labelledby="hw">
            <h2 id="hw">Homework</h2>
            {v.homework.length === 0 ? (
              <Empty
                art={<Mark name="today" size={36} />}
                title="No homework yet"
                line={`Assign a skill and it lands in ${v.first}'s Homework, then ticks itself off when done.`}
              >
                {!data.readOnly && (
                  <button type="button" className={t.go} onClick={() => setAssign(focusIds)}>
                    Assign
                  </button>
                )}
              </Empty>
            ) : (
              <HomeworkList rows={v.homework} readOnly={data.readOnly} onChanged={again} />
            )}
          </section>
          <Skills v={v} />
        </div>
        <div>
          <Score v={v} />
          <Notes v={v} onGo={onGo} />
        </div>
      </div>
      <AssignSheet
        open={assign !== null}
        student={{
          first: v.first,
          whose: `${v.first}'s`,
          skills: v.skills,
          next: v.next,
          submit: (skillIds, dueOn) => actionAssign({ studentClerkId: v.clerkId, skillIds, dueOn }),
        }}
        picked={assign ?? []}
        onClose={() => setAssign(null)}
        onDone={again}
      />
    </div>
  );
}
