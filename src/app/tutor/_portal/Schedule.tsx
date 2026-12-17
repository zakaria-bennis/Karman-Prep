"use client";

// Schedule: the tutor's week, Sunday to Saturday, Private sessions and classes together. A session
// opens its student (or its class). Students book the times open on the tutor's booking calendar,
// and move or cancel within the Schedule's own rules, so there is no back-and-forth here.
import { useState } from "react";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { Head, Seg } from "./Bits";
import type { Go } from "./go";
import { clock, useStudentById, useTutor } from "./tutorData";
import t from "./tutor.module.css";

const DAY = 86_400_000;

export default function Schedule({ onGo }: { onGo: Go }) {
  const data = useTutor();
  const find = useStudentById();
  const mounted = useMounted();
  const [week, setWeek] = useState<"this" | "next">("this");
  if (!mounted)
    return (
      <div className={t.page}>
        <Head title="Schedule" />
        <div className={t.skeleton} />
      </div>
    );
  const now = Date.now();
  const sunday = new Date(now);
  sunday.setHours(0, 0, 0, 0);
  sunday.setDate(sunday.getDate() - sunday.getDay() + (week === "next" ? 7 : 0));
  const days = Array.from({ length: 7 }, (_, i) => new Date(sunday.getTime() + i * DAY));
  const todayKey = new Date(now).toDateString();
  const inWeek = data.sessions.filter((s) => {
    const at = Date.parse(s.start);
    return at >= sunday.getTime() && at < sunday.getTime() + 7 * DAY;
  });
  const hours = inWeek.reduce((n, s) => n + s.minutes, 0) / 60;

  return (
    <div className={t.page}>
      <Head title="Schedule">
        <Seg
          label="Week"
          value={week}
          onChange={setWeek}
          options={[
            { id: "this", name: "This week" },
            { id: "next", name: "Next week" },
          ]}
        />
      </Head>
      <p className={`${t.mute} ${t.loose}`}>
        {inWeek.length === 0
          ? week === "next"
            ? "Nothing booked next week."
            : "Nothing booked this week."
          : `${inWeek.length} ${inWeek.length === 1 ? "session" : "sessions"}, ${Math.round(hours * 10) / 10} hours`}
      </p>
      <div className={t.week}>
        {days.map((d) => {
          const mine = inWeek.filter((s) => new Date(s.start).toDateString() === d.toDateString());
          return (
            <section
              key={d.toISOString()}
              className={t.day}
              data-today={d.toDateString() === todayKey || undefined}
              aria-label={d.toDateString()}
            >
              <b>
                {d.toLocaleDateString("en-US", { weekday: "short" })}
                <span>{d.getDate()}</span>
              </b>
              {mine.map((s) => {
                const student = find(s.studentId);
                // a student no longer on the roster has no page to open
                const to =
                  s.kind === "class" && s.cohortId
                    ? { class: s.cohortId }
                    : student
                      ? { student: student.clerkId }
                      : null;
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={t.slot}
                    data-kind={s.kind}
                    data-past={Date.parse(s.end) < now || undefined}
                    disabled={!to}
                    onClick={() => to && onGo(to)}
                  >
                    {clock(s.start)}
                    <span>{s.kind === "class" ? s.who : (student?.first ?? s.who)}</span>
                  </button>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}
