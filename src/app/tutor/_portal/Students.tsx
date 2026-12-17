"use client";

// Students: where every student stands, without a spreadsheet. Each row is the student's predicted
// score, what they answered this week, when they were last on, and whether they are slipping. A
// Karman tutor's classes sit above, each opening its own page. An affiliate tutor sees the code's
// seats here too, since the roster is their home.
import { useEffect, useState } from "react";
import { Meter, Pill } from "@/components/portal-kit/kit";
import { SLIP_WORDS } from "@/lib/tutor-portal/rules";
import type { RosterStudent } from "@/lib/tutor-portal/types";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { Chev, Empty, Head, Seg } from "./Bits";
import { actionDishonestyRoster } from "./dishonesty-actions";
import { Mark } from "./marks";
import type { Go } from "./go";
import { Face, ago, dayWord, useTutor } from "./tutorData";
import t from "./tutor.module.css";

type Filter = "all" | "slipping" | "private" | "cohort";

export function StudentRow({
  s,
  onGo,
  flagged = false,
}: {
  s: RosterStudent;
  onGo: Go;
  /** "Possible academic dishonesty" on the student's page (dishonesty-actions.ts). */
  flagged?: boolean;
}) {
  const mounted = useMounted();
  const sub =
    s.track === "private"
      ? s.nextAt && mounted
        ? `Private, next ${dayWord(s.nextAt)}`
        : "Private"
      : s.track === "cohort"
        ? "Class"
        : "On your code";
  return (
    <li>
      <button
        type="button"
        className={`${t.row} ${t.rosterRow}`}
        onClick={() => onGo({ student: s.clerkId })}
      >
        <span className={t.who}>
          <Face name={s.name} />
          <span className={t.rowText}>
            <b>{s.name}</b>
            <span>{sub}</span>
          </span>
        </span>
        <span className={t.cell} data-label="Predicted">
          {s.predicted ?? "None yet"}
        </span>
        <span className={t.cell} data-label="This week">
          {s.week} {s.week === 1 ? "question" : "questions"}
        </span>
        <span className={t.cell} data-label="Last on">
          {mounted ? ago(s.lastActive) : ""}
        </span>
        <span className={t.cellEnd}>
          {s.flags > 0 && <Pill>{s.flags} flagged</Pill>}
          {/* it outranks how they are doing, which stays on their page */}
          {flagged ? (
            <Pill tone="warn">Possible dishonesty</Pill>
          ) : s.slip ? (
            <Pill tone="warn">{SLIP_WORDS[s.slip]}</Pill>
          ) : (
            <Pill tone="good">On track</Pill>
          )}
          <Chev />
        </span>
      </button>
    </li>
  );
}

export default function Students({ onGo }: { onGo: Go }) {
  const data = useTutor();
  const [filter, setFilter] = useState<Filter>("all");
  // which students' pages show "Possible academic dishonesty detected"; nothing while the switch
  // is off, while it loads, or when it fails
  const [flagged, setFlagged] = useState<ReadonlySet<string>>(new Set());
  const ids = data.students.map((s) => s.clerkId).join(",");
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
  const has = (track: RosterStudent["track"]) => data.students.some((s) => s.track === track);
  const options: { id: Filter; name: string }[] = [
    { id: "all", name: "All" },
    { id: "slipping", name: "Slipping" },
    ...(has("private") && has("cohort")
      ? ([
          { id: "private", name: "Private" },
          { id: "cohort", name: "Class" },
        ] as const)
      : []),
  ];
  const shown = data.students.filter((s) =>
    filter === "all" ? true : filter === "slipping" ? s.slip !== null : s.track === filter
  );
  const seats = data.seats;

  return (
    <div className={t.page}>
      <Head title="Students">
        {data.students.length > 0 && (
          <Seg label="Show" options={options} value={filter} onChange={setFilter} />
        )}
      </Head>

      {seats && (
        <button
          type="button"
          className={`${t.glass} ${t.seatsRow}`}
          onClick={() => onGo({ page: "code" })}
        >
          <span className={t.rowText}>
            <b>{seats.code ?? "No code yet"}</b>
            <span>
              {seats.used} of {seats.limit} seats
            </span>
          </span>
          <span style={{ flex: 1, maxWidth: 220 }}>
            <Meter
              value={seats.limit ? seats.used / seats.limit : 0}
              label={`${seats.used} of ${seats.limit} seats used`}
            />
          </span>
          <Chev />
        </button>
      )}

      {data.classes.length > 0 && filter !== "private" && (
        <section className={t.glass} aria-labelledby="classes">
          <h2 id="classes">Classes</h2>
          <ul className={t.rows}>
            {data.classes.map((c) => (
              <li key={c.id}>
                <button type="button" className={t.row} onClick={() => onGo({ class: c.id })}>
                  <Face name={c.name} />
                  <span className={t.rowText}>
                    <b>{c.name}</b>
                    <span>
                      {c.memberIds.length} {c.memberIds.length === 1 ? "student" : "students"}
                    </span>
                  </span>
                  <Chev />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={t.glass} aria-label="Roster">
        {data.students.length === 0 ? (
          <Empty
            art={<Mark name="students" size={44} />}
            title="No students yet"
            line={
              data.kind === "affiliate"
                ? "Students who type your code land here, with their progress."
                : "Your Private students and classes appear here once you are matched."
            }
          >
            {data.kind === "affiliate" && (
              <button type="button" className={t.go} onClick={() => onGo({ page: "code" })}>
                Share your code
              </button>
            )}
          </Empty>
        ) : shown.length === 0 ? (
          <Empty
            title="Nobody is slipping"
            line="Students who go quiet, fall behind on homework or miss classes show up here."
          />
        ) : (
          <>
            <div className={t.rosterHead} aria-hidden="true">
              <span>Student</span>
              <span>Predicted</span>
              <span>This week</span>
              <span>Last on</span>
              <span />
            </div>
            <ul className={t.rows}>
              {shown.map((s) => (
                <StudentRow key={s.id} s={s} onGo={onGo} flagged={flagged.has(s.clerkId)} />
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
