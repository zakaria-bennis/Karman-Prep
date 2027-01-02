"use client";

// The real tutor portal over the made-up students of sample.ts: their pages are given to it instead of
// read from the database (useStudentView.ts).
import { useState } from "react";
import TutorPortal from "@/app/tutor/_portal/Shell";
import { SampleViews } from "@/app/tutor/_portal/useStudentView";
import type { TutorCalendar } from "@/lib/tutor-portal/types";
import { busyTutor } from "./busy";
import { FIRST, sampleStudent, sampleTutor } from "./sample";

type Own = "off" | NonNullable<TutorCalendar["linked"]>["state"];

export default function SamplePortal({
  now,
  after,
  busy,
  own,
}: {
  now: number;
  after: boolean;
  busy: boolean;
  own?: Own;
}) {
  const [data] = useState(() => ({
    ...(busy ? busyTutor(now) : sampleTutor(now, after)),
    calendar: own ? calendarOf(own) : null,
  }));
  const [views] = useState(() => {
    const first = sampleStudent(now, after);
    // the other students open as the same page under their own names
    return Object.fromEntries(
      data.students.map((x) => [
        x.clerkId,
        x.clerkId === FIRST
          ? first
          : { ...first, id: x.id, clerkId: x.clerkId, name: x.name, first: x.first },
      ])
    );
  });
  return (
    <SampleViews.Provider value={views}>
      <TutorPortal data={data} sample />
    </SampleViews.Provider>
  );
}

const calendarOf = (own: Own): TutorCalendar => ({
  offered: ["google", "microsoft"],
  linked: own === "off" ? null : { provider: "google", account: "priya@example.com", state: own },
});
