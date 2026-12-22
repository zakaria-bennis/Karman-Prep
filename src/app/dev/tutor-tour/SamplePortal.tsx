"use client";

// The real tutor portal over the made-up students of sample.ts: their pages are given to it instead of
// read from the database (useStudentView.ts).
import { useState } from "react";
import TutorPortal from "@/app/tutor/_portal/Shell";
import { SampleViews } from "@/app/tutor/_portal/useStudentView";
import { FIRST, sampleStudent, sampleTutor } from "./sample";

export default function SamplePortal({ now, after }: { now: number; after: boolean }) {
  const [data] = useState(() => sampleTutor(now, after));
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
      <TutorPortal data={data} />
    </SampleViews.Provider>
  );
}
