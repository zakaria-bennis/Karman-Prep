"use client";

// One class, in three views: Plan (the class's brief and "Teach today", ClassBrief.tsx), Attendance
// (one press per student for each class held; the guarantee counts it, CLASSES_MAY_MISS in offer.ts,
// so a student near the limit shows as slipping everywhere in the portal) and Students (who
// practiced this week).
import { useCallback, useEffect, useState } from "react";
import type { ClassView } from "@/lib/tutor-portal/class";
import { Pill } from "@/components/portal-kit/kit";
import { CLASSES_MAY_MISS } from "@/lib/marketing/offer";
import { SLIP_WORDS } from "@/lib/tutor-portal/rules";
import { Chev, Empty, Head, Seg } from "./Bits";
import { actionAssignClass, actionClassView, actionMarkAttendance } from "./actions";
import { AssignSheet } from "./AssignSheet";
import { ClassPlanView } from "./ClassBrief";
import type { Go } from "./go";
import { Face, clock, dayIn, dayWord, useTutor } from "./tutorData";
import t from "./tutor.module.css";

type View = "plan" | "attend" | "students";
const VIEWS = [
  { id: "plan", name: "Plan" },
  { id: "attend", name: "Attendance" },
  { id: "students", name: "Students" },
] as const;

export default function ClassPage({ cohortId, onGo }: { cohortId: string; onGo: Go }) {
  const { readOnly } = useTutor();
  const [view, setView] = useState<ClassView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [assign, setAssign] = useState<string[] | null>(null);
  const [tab, setTab] = useState<View>("plan");
  const load = useCallback(() => {
    actionClassView({ cohortId })
      .then((r) => (r.ok ? setView(r.value) : setError(r.error)))
      .catch(() => setError("This page didn't load. Check the connection and try again."));
  }, [cohortId]);
  useEffect(load, [load]);
  const back = { label: "Students", go: () => onGo({ page: "students" }) };

  if (error)
    return (
      <div className={t.page}>
        <Head title="Class" back={back} />
        <section className={t.glass}>
          <Empty title="This class didn't open" line={error}>
            <button
              type="button"
              className={t.soft}
              onClick={() => {
                setError(null);
                load();
              }}
            >
              Try again
            </button>
          </Empty>
        </section>
      </div>
    );
  if (!view)
    return (
      <div className={t.page}>
        <Head title="Class" back={back} />
        <div className={t.skeleton} style={{ height: 300 }} />
      </div>
    );

  const now = Date.now();
  const held = view.sessions
    .filter((s) => Date.parse(s.start) <= now)
    .slice(-4)
    .reverse();
  const nextClass = view.sessions.find((s) => Date.parse(s.start) > now);
  const chosen = held.find((s) => s.id === pick) ?? held[0];

  const mark = async (studentUserId: string, present: boolean) => {
    if (!chosen) return;
    setSaveError(null);
    // shown at once; put back if the server says no
    const before = view;
    setView({
      ...view,
      sessions: view.sessions.map((s) =>
        s.id === chosen.id ? { ...s, marks: { ...s.marks, [studentUserId]: present } } : s
      ),
    });
    const res = await actionMarkAttendance({ sessionId: chosen.id, studentUserId, present });
    if (!res.ok) {
      setView(before);
      setSaveError(res.error);
    } else load();
  };

  return (
    <div className={t.page}>
      <Head title={view.name} back={back}>
        {!readOnly && view.members.length > 0 && (
          <button type="button" className={t.soft} onClick={() => setAssign([])}>
            Assign
          </button>
        )}
      </Head>
      <Seg label="Show" options={VIEWS} value={tab} onChange={setTab} />
      {tab === "plan" && <ClassPlanView view={view} onAssign={setAssign} />}
      {tab === "attend" && (
        <section className={t.glass} aria-labelledby="attend">
          <h2 id="attend">Attendance</h2>
          {chosen && view.members.length === 0 ? (
            // a class held with nobody in it yet: the Students tab's own words
            <Empty title="Nobody in this class yet" line="Students appear here as they join." />
          ) : chosen ? (
            <>
              {held.length > 1 && (
                <Seg
                  label="Class"
                  value={chosen.id}
                  onChange={setPick}
                  options={held.map((s) => ({ id: s.id, name: dayWord(s.start) }))}
                />
              )}
              <ul className={t.rows}>
                {view.members.map((m) => {
                  const v = chosen.marks[m.id];
                  return (
                    <li key={m.id} className={t.row}>
                      <Face name={m.name} />
                      <span className={t.rowText}>
                        <b>{m.name}</b>
                        <span>
                          {m.absent === 0
                            ? "No classes missed"
                            : `Missed ${m.absent} of ${m.absent + m.present}`}
                        </span>
                      </span>
                      <span
                        className={t.attend}
                        role="group"
                        aria-label={`${m.first} at this class`}
                      >
                        <button
                          type="button"
                          data-v="in"
                          aria-pressed={v === true}
                          disabled={readOnly}
                          onClick={() => mark(m.id, true)}
                        >
                          Here
                        </button>
                        <button
                          type="button"
                          data-v="out"
                          aria-pressed={v === false}
                          disabled={readOnly}
                          onClick={() => mark(m.id, false)}
                        >
                          Missed
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ul>
              {saveError && (
                <p className={t.error} role="alert">
                  {saveError}
                </p>
              )}
              <p className={t.mute} style={{ padding: "0 4px" }}>
                The guarantee allows {CLASSES_MAY_MISS} missed classes.
              </p>
            </>
          ) : (
            <Empty
              title="No classes held yet"
              line={
                nextClass
                  ? `The first class is ${dayIn(nextClass.start)} at ${clock(nextClass.start)}.`
                  : "Each class you teach shows up here to take attendance."
              }
            />
          )}
        </section>
      )}
      {tab === "students" && (
        <section className={t.glass} aria-labelledby="practice">
          <h2 id="practice">Practice</h2>
          {view.members.length === 0 ? (
            <Empty title="Nobody in this class yet" line="Students appear here as they join." />
          ) : (
            <ul className={t.rows}>
              {view.members.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    className={t.row}
                    onClick={() => onGo({ student: m.clerkId })}
                  >
                    <span className={t.rowText}>
                      <b>{m.name}</b>
                      <span>
                        {m.week} {m.week === 1 ? "question" : "questions"} this week
                        {m.homeworkLate > 0
                          ? `, ${m.homeworkLate} late`
                          : m.homeworkOpen > 0
                            ? `, ${m.homeworkOpen} open`
                            : ""}
                      </span>
                    </span>
                    <span className={t.rowEnd}>
                      {m.slip && <Pill tone="warn">{SLIP_WORDS[m.slip]}</Pill>}
                      <Chev />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <AssignSheet
        open={assign !== null}
        student={{
          first: "the class",
          whose: "every student's",
          next: nextClass ? { at: nextClass.start } : null,
          submit: (skillIds, dueOn) => actionAssignClass({ cohortId, skillIds, dueOn }),
        }}
        picked={assign ?? []}
        onClose={() => setAssign(null)}
        onDone={load}
      />
    </div>
  );
}
