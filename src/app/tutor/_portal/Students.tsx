"use client";

// Students: where every student stands, in the groups the tutor teaches them in. Private students
// first, then each class, whose name opens its own page; an affiliate tutor's students are one group,
// under their code's seats. Each has their next session. In each group the ones to look at come first:
// slipping, then a flagged question, then the soonest session. An outside tutor whose plan is off has the names alone.
import { useEffect, useState } from "react";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { Meter, Pill, glass } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import { nameHas, plainName } from "@/lib/tutor-portal/find-name";
import type { RosterStudent } from "@/lib/tutor-portal/types";
import { Mark } from "./Away";
import { Chev, Empty, Head, SEARCH_FROM, Seg } from "./Bits";
import { actionDishonestyRoster } from "./dishonesty-actions";
import type { Go } from "./go";
import { PlanOff, planOff } from "./PlanOff";
import { Face, clock, dayWord, useTutor } from "./tutorData";
import s from "./students.module.css";
import t from "./tutor.module.css";

const byNeed = (a: RosterStudent, b: RosterStudent) =>
  Number(!!b.slip) - Number(!!a.slip) ||
  Number(b.flags > 0) - Number(a.flags > 0) ||
  (a.nextAt ?? "9").localeCompare(b.nextAt ?? "9") ||
  a.name.localeCompare(b.name);

/** The saved SAT date is a calendar day, so it is read at noon: midnight could fall a day early. */
const satDay = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

/** A column's name, which stands over the list and is only seen, said with what is under it. */
const Of = ({ column }: { column: string }) => <span className="sr-only">{column}: </span>;

function Row({
  student,
  next,
  onGo,
  flagged,
}: {
  student: RosterStudent;
  /** Their next session, or their class's (ISO). */
  next: string | null;
  onGo: Go;
  /** "Possible academic dishonesty" on the student's page (dishonesty-actions.ts). */
  flagged: boolean;
}) {
  const mounted = useMounted();
  const { homeworkOpen: open, homeworkLate: late } = student;
  return (
    <button type="button" className={s.row} onClick={() => onGo({ student: student.clerkId })}>
      <Face name={student.name} />
      <span className={s.name}>
        <b>{student.name}</b>
        {/* what the narrower lists have no column for */}
        <small className={s.under}>
          {mounted && (next ? `${dayWord(next)}, ${clock(next)}` : "No session booked")}
          <i>
            {late > 0
              ? `${late} homework late`
              : open > 0
                ? `${open} homework open`
                : "No homework"}
          </i>
        </small>
      </span>
      <span className={s.score}>
        <Of column="Predicted" />
        {student.predicted ?? <span className="sr-only">None yet</span>}
      </span>
      <span className={s.cell} data-wide>
        <Of column="SAT" />
        {student.testDate ? satDay(student.testDate) : "No date"}
      </span>
      <span className={s.cell}>
        <Of column="Homework" />
        {late > 0 ? `${late} late` : open > 0 ? `${open} open` : "None"}
      </span>
      <span className={s.cell}>
        <Of column="This week" />
        {student.week} {student.week === 1 ? "question" : "questions"}
      </span>
      <span className={s.cell} data-wide>
        <Of column="Next session" />
        {!mounted ? "" : next ? `${dayWord(next)}, ${clock(next)}` : "None"}
      </span>
      <span className={s.end}>
        {student.flags > 0 && <Pill>{student.flags} flagged</Pill>}
        {/* it outranks how they are doing, which stays on their page */}
        {flagged ? <Pill tone="warn">Possible dishonesty</Pill> : <Mark of={student} />}
      </span>
      <Chev />
    </button>
  );
}

export default function Students({ onGo }: { onGo: Go }) {
  const data = useTutor();
  const [only, setOnly] = useState<"all" | "slipping">("all");
  const [find, setFind] = useState("");
  // which students' pages show "Possible academic dishonesty detected"; nothing while the switch
  // is off, while it loads, or when it fails
  const [flagged, setFlagged] = useState<ReadonlySet<string>>(new Set());
  const off = planOff(data);
  const ids = off ? "" : data.students.map((x) => x.clerkId).join(",");
  useEffect(() => {
    if (!ids) return;
    let live = true;
    actionDishonestyRoster({ clerkIds: ids.split(",").slice(0, 60) })
      .then((r) => live && r.ok && setFlagged(new Set(r.value)))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [ids]);

  const { seats } = data;
  /** Each class's next session. */
  const soon = new Map<string, string>();
  for (const x of data.sessions)
    if (x.cohortId && !soon.has(x.cohortId) && Date.parse(x.end) > Date.parse(data.now))
      soon.set(x.cohortId, x.start);
  const slipping = data.students.filter((x) => x.slip).length;
  const words = plainName(find);
  const show = (list: RosterStudent[]) =>
    list
      .filter((x) => only === "all" || x.slip !== null)
      .filter((x) => nameHas(x.name, words))
      .sort(byNeed);
  const groups = [
    {
      id: "private",
      name: "Private",
      open: null as string | null,
      students: show(data.students.filter((x) => x.track === "private")),
    },
    ...data.classes.map((c) => ({
      id: c.id,
      name: c.name,
      open: c.id as string | null,
      students: show(data.students.filter((x) => c.memberIds.includes(x.id))),
    })),
    {
      id: "code",
      name: "On your code",
      open: null,
      students: show(data.students.filter((x) => x.track === "code")),
    },
  ].filter((g) => g.students.length > 0 || (g.open && only === "all" && !words));

  return (
    <div className={t.page}>
      <Head title="Students">
        {slipping > 0 && (
          <Seg
            label="Show"
            options={[
              { id: "all", name: "All" },
              { id: "slipping", name: "Slipping" },
            ]}
            value={only}
            onChange={setOnly}
          />
        )}
      </Head>

      {data.students.length >= SEARCH_FROM && (
        <input
          type="search"
          className={`${glass} ${s.search}`}
          value={find}
          placeholder="Find a student"
          aria-label="Find a student"
          autoComplete="off"
          onChange={(e) => setFind(e.target.value)}
        />
      )}

      {seats && !words && (
        <button
          type="button"
          className={`${glass} ${s.seats}`}
          onClick={() => onGo({ page: "code" })}
        >
          <b>{seats.code ?? "No code yet"}</b>
          <Meter
            value={seats.limit ? seats.used / seats.limit : 0}
            label={`${seats.used} of ${seats.limit} seats used`}
          />
          <span>
            {seats.used} of {seats.limit} seats
          </span>
          <Chev />
        </button>
      )}

      {off && (
        <section className={`${glass} ${s.group}`} aria-label="Your plan">
          <PlanOff onGo={onGo} />
        </section>
      )}

      {!off && data.students.length === 0 && data.classes.length === 0 && (
        <section className={`${glass} ${s.group}`} aria-label="Roster">
          <Empty
            title="No students yet"
            line={
              data.kind === "affiliate"
                ? "Students who type your code land here, with their progress."
                : "Your Private students and classes appear here once you are matched."
            }
          >
            {data.kind === "affiliate" && (
              <button type="button" className={kit.go} onClick={() => onGo({ page: "code" })}>
                Share your code
              </button>
            )}
          </Empty>
        </section>
      )}

      {words && groups.length === 0 && (
        <section className={`${glass} ${s.group}`} aria-label="Roster">
          <p className={s.none} role="status">
            No student by that name{only === "slipping" ? " is slipping" : ""}.
          </p>
        </section>
      )}

      {groups.map((g) => (
        <section key={g.id} className={`${glass} ${s.group}`} aria-labelledby={`g-${g.id}`}>
          <header>
            <h2 id={`g-${g.id}`}>{g.name}</h2>
            {g.open && (
              <button type="button" className={kit.quiet} onClick={() => onGo({ class: g.open! })}>
                Open class
              </button>
            )}
          </header>
          {g.students.length === 0 ? (
            <p className={s.none}>Nobody has joined this class yet.</p>
          ) : off ? (
            <ul>
              {g.students.map((x) => (
                <li key={x.id}>
                  <button
                    type="button"
                    className={s.row}
                    data-bare
                    onClick={() => onGo({ student: x.clerkId })}
                  >
                    <Face name={x.name} />
                    <span className={s.name}>
                      <b>{x.name}</b>
                    </span>
                    <Chev />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <div className={s.names} aria-hidden="true">
                <span />
                <span />
                <span>Predicted</span>
                <span data-wide>SAT</span>
                <span>Homework</span>
                <span>This week</span>
                <span data-wide>Next session</span>
              </div>
              <ul>
                {g.students.map((x, i) => (
                  <li key={x.id} style={{ animationDelay: `${Math.min(i, 8) * 0.03}s` }}>
                    <Row
                      student={x}
                      next={x.nextAt ?? (x.cohortId ? (soon.get(x.cohortId) ?? null) : null)}
                      onGo={onGo}
                      flagged={flagged.has(x.clerkId)}
                    />
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      ))}
    </div>
  );
}
