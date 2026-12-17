"use client";

// Today (a Karman tutor's home): be ready for the next session. The next session on its painted
// place with the brief one press away, then what needs the tutor (notes owed to parents within the
// 24 hours the Private page promises, questions students flagged, students slipping), then the
// rest of the week.
import { useEffect, useMemo, useState } from "react";
import { Pill, Stat, Stats } from "@/components/portal-kit/kit";
import { SLIP_WORDS, noteDue } from "@/lib/tutor-portal/rules";
import type { TutorSession } from "@/lib/tutor-portal/types";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { Chev, Empty, Head } from "./Bits";
import { Mark } from "./marks";
import { NextCard } from "./NextCard";
import { StartZoom } from "./StartZoom";
import type { Go } from "./go";
import { Face, clock, dayIn, dayWord, until, useStudentById, useTutor } from "./tutorData";
import t from "./tutor.module.css";

/** Ten minutes before, the door opens. */
const DOOR_MS = 10 * 60_000;

function useNow(every = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), every);
    return () => window.clearInterval(id);
  }, [every]);
  return now;
}

export function SessionRow({ s, onGo, now }: { s: TutorSession; onGo: Go; now: number }) {
  const find = useStudentById();
  const clerk = find(s.studentId)?.clerkId;
  // a session of a student no longer on the roster has nowhere to go: it reads, but does not press
  const to =
    s.kind === "class" && s.cohortId ? { class: s.cohortId } : clerk ? { student: clerk } : null;
  return (
    <li>
      <button type="button" className={t.row} disabled={!to} onClick={() => to && onGo(to)}>
        <Face name={s.who} />
        <span className={t.rowText}>
          <b>{s.who}</b>
          <span>
            {dayWord(s.start, now)}, {clock(s.start)}
            {s.kind === "class" ? ", class" : ""}
          </span>
        </span>
        {to && <Chev />}
      </button>
    </li>
  );
}

/** The next seven days, one column each, with how many sessions fall on it. */
function WeekStrip({ now }: { now: number }) {
  const { sessions } = useTutor();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now + i * 86_400_000);
    const key = d.toDateString();
    return {
      key,
      name: d.toLocaleDateString("en-US", { weekday: "short" }),
      date: d.getDate(),
      count: sessions.filter(
        (s) => s.status === "scheduled" && new Date(s.start).toDateString() === key
      ).length,
    };
  });
  return (
    <ol className={t.weekStrip} aria-label="Sessions each day">
      {days.map((d, i) => (
        <li key={d.key} data-today={i === 0 || undefined} data-busy={d.count > 0 || undefined}>
          <span>{d.name}</span>
          <b>{d.date}</b>
          <i aria-label={`${d.count} ${d.count === 1 ? "session" : "sessions"}`}>{d.count || ""}</i>
        </li>
      ))}
    </ol>
  );
}

export default function Today({ onGo }: { onGo: Go }) {
  const data = useTutor();
  const mounted = useMounted();
  const now = useNow();
  const find = useStudentById();

  const next = useMemo(
    () => data.sessions.find((s) => s.status === "scheduled" && Date.parse(s.end) > now) ?? null,
    [data.sessions, now]
  );
  const coming = data.sessions.filter(
    (s) =>
      s !== next &&
      s.status === "scheduled" &&
      Date.parse(s.start) > now &&
      Date.parse(s.start) < now + 7 * 86_400_000
  );
  const owed = data.sessions
    .filter((s) => s.kind === "private" && s.status !== "no_show")
    .map((s) => ({ s, left: noteDue(s.end, s.noteSent, now) }))
    .filter(
      (x): x is { s: TutorSession; left: number } => x.left !== null && x.left > -7 * 86_400_000
    )
    .sort((a, b) => a.left - b.left);
  const slipping = data.students.filter((s) => s.slip);
  // only flags from students on the roster are listed, so only those are counted
  const flags = data.flags.filter((f) => find(f.studentId));
  const needs = owed.length + flags.length + slipping.length;

  if (!mounted)
    return (
      <div className={t.page}>
        <Head title="Today" />
        <div className={t.skeleton} />
      </div>
    );

  const nextStudent = next?.studentId ? find(next.studentId) : undefined;
  const open = next ? Date.parse(next.start) - now < DOOR_MS : false;

  const onTrack = data.students.length - slipping.length;
  const late = data.students.reduce((n, s) => n + s.homeworkLate, 0);

  return (
    <div className={t.page}>
      <Head title="Today" />
      {/* one even grid: the next session beside the week, what needs you beside the students */}
      <div className={t.split} data-today>
        {next ? (
          <NextCard
            at={Date.parse(next.start)}
            title={next.who}
            when={`${dayWord(next.start, now)}, ${clock(next.start)} to ${clock(next.end)}${
              Date.parse(next.start) - now < 12 * 3_600_000 ? `. ${until(next.start, now)}` : ""
            }`}
          >
            {next.kind === "private" && nextStudent ? (
              <>
                <button
                  type="button"
                  className={t.go}
                  onClick={() => onGo({ student: nextStudent.clerkId })}
                >
                  Open brief
                </button>
                <button
                  type="button"
                  className={t.soft}
                  onClick={() => onGo({ student: nextStudent.clerkId, session: next.id })}
                >
                  Start session
                </button>
              </>
            ) : next.cohortId ? (
              <button
                type="button"
                className={t.go}
                onClick={() => onGo({ class: next.cohortId! })}
              >
                Open class
              </button>
            ) : null}
            {next.kind === "private" ? (
              <StartZoom bookingId={next.id} />
            ) : (
              next.joinUrl && (
                <a
                  className={`${t.go} ${t.join}`}
                  href={next.joinUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {open ? "Start on Zoom" : "Zoom link"}
                </a>
              )
            )}
          </NextCard>
        ) : (
          <NextCard
            at={now}
            title="Nothing booked"
            when="Sessions appear here as students book them."
          />
        )}

        <section className={t.glass} aria-labelledby="week">
          <h2 id="week">This week</h2>
          <WeekStrip now={now} />
          {coming.length === 0 ? (
            <Empty
              title="A quiet week"
              line="Sessions and classes for the next seven days show up here."
            />
          ) : (
            <ul className={t.rows}>
              {coming.slice(0, 8).map((s) => (
                <SessionRow key={s.id} s={s} onGo={onGo} now={now} />
              ))}
            </ul>
          )}
          {coming.length > 0 && (
            <button type="button" className={t.plain} onClick={() => onGo({ page: "schedule" })}>
              Whole week
            </button>
          )}
        </section>
        <section className={t.glass} aria-labelledby="needs">
          <h2 id="needs">Needs you {needs > 0 && <span className={t.count}>{needs}</span>}</h2>
          {needs === 0 ? (
            <Empty
              art={<Mark name="today" size={40} />}
              title="All caught up"
              line="Notes owed to parents, flagged questions and students who slip show up here."
            />
          ) : (
            <ul className={t.rows}>
              {owed.map(({ s, left }) => (
                <li key={`n${s.id}`}>
                  <button
                    type="button"
                    className={t.row}
                    onClick={() =>
                      onGo({ student: find(s.studentId)?.clerkId, session: s.id, note: true })
                    }
                  >
                    <Face name={s.who} />
                    <span className={t.rowText}>
                      <b>Note for {s.who.split(" ")[0]}&apos;s parents</b>
                      <span>Session {dayIn(s.start, now)}</span>
                    </span>
                    <span className={t.rowEnd}>
                      <Pill tone={left < 0 ? "bad" : left < 6 * 3_600_000 ? "warn" : "calm"}>
                        {left < 0 ? "Late" : `${Math.max(1, Math.round(left / 3_600_000))}h left`}
                      </Pill>
                      <Chev />
                    </span>
                  </button>
                </li>
              ))}
              {flags.map((f) => {
                const st = find(f.studentId);
                return st ? (
                  <li key={`f${f.id}`}>
                    <button
                      type="button"
                      className={t.row}
                      onClick={() => onGo({ student: st.clerkId })}
                    >
                      <Face name={st.name} />
                      <span className={t.rowText}>
                        <b>{st.first} flagged a question</b>
                        <span>{f.note || dayWord(f.at, now)}</span>
                      </span>
                      <Chev />
                    </button>
                  </li>
                ) : null;
              })}
              {slipping.map((st) => (
                <li key={`s${st.id}`}>
                  <button
                    type="button"
                    className={t.row}
                    onClick={() => onGo({ student: st.clerkId })}
                  >
                    <Face name={st.name} />
                    <span className={t.rowText}>
                      <b>{st.name}</b>
                      <span>{st.track === "cohort" ? "Class" : "Private"}</span>
                    </span>
                    <span className={t.rowEnd}>
                      <Pill tone="warn">{SLIP_WORDS[st.slip!]}</Pill>
                      <Chev />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className={t.glass} aria-labelledby="glance">
          <h2 id="glance">
            Students
            <small>{data.students.length}</small>
          </h2>
          {data.students.length === 0 ? (
            // a new tutor: the Students page's own empty state, not three zeros and an empty list
            <Empty
              art={<Mark name="students" size={40} />}
              title="No students yet"
              line="Your Private students and classes appear here once you are matched."
            />
          ) : (
            <>
              <Stats n={3}>
                <Stat value={onTrack} label="on track" tone="good" />
                <Stat
                  value={slipping.length}
                  label="slipping"
                  tone={slipping.length ? "warn" : undefined}
                />
                <Stat value={late} label="homework late" tone={late ? "bad" : undefined} />
              </Stats>
              <ul className={t.rows}>
                {[...data.students]
                  .sort((a, b) => b.week - a.week || (b.predicted ?? 0) - (a.predicted ?? 0))
                  .slice(0, 4)
                  .map((st) => (
                    <li key={st.id}>
                      <button
                        type="button"
                        className={t.row}
                        onClick={() => onGo({ student: st.clerkId })}
                      >
                        <Face name={st.name} />
                        <span className={t.rowText}>
                          <b>{st.name}</b>
                          <span>
                            {st.predicted ? `${st.predicted} predicted, ` : ""}
                            {st.week} answered this week
                          </span>
                        </span>
                        <span className={t.rowEnd}>
                          <Pill tone={st.slip ? "warn" : "good"}>
                            {st.slip ? SLIP_WORDS[st.slip] : "On track"}
                          </Pill>
                          <Chev />
                        </span>
                      </button>
                    </li>
                  ))}
              </ul>
              <button type="button" className={t.plain} onClick={() => onGo({ page: "students" })}>
                All students
              </button>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
