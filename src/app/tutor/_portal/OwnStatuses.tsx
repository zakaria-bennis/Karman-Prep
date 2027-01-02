"use client";

// Statuses, an outside tutor's: every session of the last two weeks whose parents have not heard yet, then
// the ones that went out. Pressing one opens it to write or send (CodeStatus.tsx, over the student's own
// page). A letter about no session is listed with the ones that went (OwnLetter.tsx). A Karman tutor's are in Chat (Statuses.tsx).
import { useState, type ReactNode } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { glass } from "@/components/portal-kit/kit";
import { statusLeft } from "@/lib/tutor-portal/rules";
import type { TutorSession } from "@/lib/tutor-portal/types";
import { Chev, Empty, Head, Sheet } from "./Bits";
import { CodeStatus } from "./CodeStatus";
import type { Go } from "./go";
import { Missed } from "./Missed";
import { OwnLetter } from "./OwnLetter";
import { AddSession } from "./OwnSession";
import { PlanOff, planOff } from "./PlanOff";
import { sessionWhen } from "./Statuses";
import { Blank } from "./TeachList";
import { dateLong, Face, useStudentById, useTutor } from "./tutorData";
import { useWhen } from "./useWhen";
import { remembered } from "./statusMemory";
import { useQuietRefresh } from "./useQuietRefresh";
import { useStudentView } from "./useStudentView";
import st from "./statuses.module.css";
import s from "./student.module.css";
import t from "./tutor.module.css";

const DAY = 86_400_000;

/** Ended in the last two weeks, the newest first: the ones still to write, and the ones sent. */
export function ownStatuses(sessions: readonly TutorSession[], now: number) {
  const held = sessions
    .filter(
      (x) => x.kind === "own" && Date.parse(x.end) <= now && Date.parse(x.end) > now - 14 * DAY
    )
    .sort((a, b) => b.end.localeCompare(a.end));
  return {
    write: held.filter((x) => statusLeft(x, now) !== null),
    sent: held.filter((x) => x.noteSent),
  };
}

const wentHow = (x: TutorSession) =>
  x.byHand === "copy" ? "Copied" : x.byHand === "mail" ? "Opened" : "Sent";

function One({ of, onGo }: { of: TutorSession; onGo: Go }) {
  const data = useTutor();
  const student = useStudentById()(of.studentId);
  const [got, again] = useStudentView(student?.clerkId ?? "");
  const refresh = useQuietRefresh();
  const [missing, setMissing] = useState(false);
  const close = () => onGo({ page: "statuses" });
  const back = { label: "Statuses", go: close };
  // sent from this page a moment ago, before the sessions are read again
  const sent = of.noteSent || !!remembered(of.id)?.went;
  const missed = of.status === "no_show";
  return (
    <div className={t.page}>
      <Head title={of.who} back={back}>
        {(missed || !sent) && !data.readOnly && (
          <button
            type="button"
            className={`${kit.quiet} ${t.onSky}`}
            onClick={() => setMissing(true)}
          >
            {missed ? "They did come" : "Didn't come"}
          </button>
        )}
      </Head>
      <Sheet open={missing} title={of.who} onClose={() => setMissing(false)}>
        <Missed
          of={of}
          student={{ clerkId: student?.clerkId ?? "", first: student?.first ?? of.who }}
          // one they came to after all has a status, which the page was read without
          onSaved={again}
          onKeep={() => setMissing(false)}
          onDone={close}
        />
      </Sheet>
      {missed ? (
        <section className={`${glass} ${s.panel}`}>
          <Empty
            title={`${student?.first ?? of.who} didn't come`}
            line={`It is marked as missed, so no status is sent. If ${student?.first ?? of.who} did come, press They did come.`}
          />
        </section>
      ) : got.state === "ready" ? (
        <CodeStatus
          key={got.view.code?.held.some((h) => h.id === of.id) ? "there" : "not"}
          v={got.view}
          session={of.id}
          onKept={() => {
            again();
            // the list behind it moves it to Done
            refresh();
          }}
        />
      ) : got.state === "loading" ? (
        <Blank />
      ) : (
        <section className={`${glass} ${s.panel}`}>
          <Empty title="This status didn't open" line={got.error}>
            <button type="button" className={kit.go} onClick={again}>
              Try again
            </button>
          </Empty>
        </section>
      )}
    </div>
  );
}

/** "Mon, Dec 21 · 5 to 6 PM"; on a phone the day alone, which is all the row has room for. */
function When({ of }: { of: TutorSession }) {
  const { own } = useWhen();
  const [day, hours] = sessionWhen(own(of.start), own(of.end)).split(" · ");
  return (
    <span>
      {day}
      <span className={st.hours}> · {hours}</span>
    </span>
  );
}

export default function OwnStatuses({ open, onGo }: { open: string | null; onGo: Go }) {
  const data = useTutor();
  const { sessions, letters = [], students, readOnly } = data;
  const { known, now, own } = useWhen();
  const [add, setAdd] = useState(false);
  // none can be written or read while the plan is off, as on Homework
  if (planOff(data))
    return (
      <div className={t.page}>
        <Head title="Statuses" />
        <section className={t.glass}>
          <PlanOff onGo={onGo} />
        </section>
      </div>
    );
  const chosen = open ? sessions.find((x) => x.id === open) : undefined;
  if (chosen) return <One key={chosen.id} of={chosen} onGo={onGo} />;
  const letter = open ? letters.find((x) => x.id === open) : undefined;
  if (letter) return <OwnLetter key={letter.id} of={letter} onGo={onGo} />;
  const { write, sent } = ownStatuses(sessions, known ? now : 0);
  interface Row {
    id: string;
    who: string;
    when: ReactNode;
    word: string;
    at: string;
  }
  const row = (x: TutorSession, word: string): Row => ({
    ...{ id: x.id, who: x.who, when: <When of={x} />, word, at: x.end },
  });
  const done = [
    ...sent.map((x) => row(x, wentHow(x))),
    ...letters.map(
      (x): Row => ({
        ...{
          id: x.id,
          who: students.find((y) => y.id === x.studentId)?.name ?? "Student",
          at: x.at,
        },
        ...{ when: <span>{dateLong(own(x.at))}</span>, word: "Written" },
      })
    ),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const list = (items: Row[]) => (
    <ul className={t.rows}>
      {items.map((x) => (
        <li key={x.id}>
          <button
            type="button"
            className={`${t.row} ${st.mine}`}
            onClick={() => onGo({ page: "statuses", status: x.id })}
          >
            <Face name={x.who} />
            <span className={t.rowText}>
              <b>{x.who}</b>
              {x.when}
            </span>
            <span className={t.rowEnd}>
              <em>{x.word}</em>
              <Chev />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
  return (
    <div className={t.page}>
      <Head title="Statuses" />
      <section className={`${glass} ${s.panel} ${st.own}`} aria-label="Statuses" aria-busy={!known}>
        {known && write.length === 0 && done.length === 0 ? (
          <Empty
            title="No statuses yet"
            line="After a session on your Schedule, its email to the parents is written here."
          >
            {!readOnly && students.length > 0 && (
              <button type="button" className={kit.go} onClick={() => setAdd(true)}>
                Add a session
              </button>
            )}
          </Empty>
        ) : (
          <>
            {write.length > 0 && (
              <>
                <header>
                  <h2>To send</h2>
                </header>
                {list(write.map((x) => row(x, "Ready to review")))}
              </>
            )}
            {known && done.length > 0 && (
              <>
                <header>
                  <h2>Done</h2>
                </header>
                {list(done)}
              </>
            )}
          </>
        )}
      </section>
      <AddSession open={add} students={students} onGo={onGo} onClose={() => setAdd(false)} />
    </div>
  );
}
