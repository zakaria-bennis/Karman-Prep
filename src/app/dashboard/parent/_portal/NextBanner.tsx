"use client";

// The next session or class, on the full-length exam's own banner (SceneBanner.tsx; founder, 2026-12-30): the
// day, the time, the tutor's first name and a clock. While it runs it
// says Now, with no way in: only the student joins (founder, 2026-12-31). The scenes here have no animal in them:
// animals are the student's.
import { SceneBanner, Clock } from "@/app/dashboard/student/_portal/SceneBanner";
import { SCENES } from "@/app/dashboard/student/_portal/exam-scenes/scenes";
import { useClock } from "@/app/dashboard/student/_portal/homeworkMotion";
import type { SessionView } from "@/lib/parent/view";
import { dayWord, timeOf } from "./bits";

export const SCENE_OF: Record<SessionView["kind"], string> = {
  "1:1": "balloons",
  Class: "northern-lights",
};

export function NextBanner({ session }: { session: SessionView }) {
  const now = useClock();
  const left = Date.parse(session.startsAt) - now;
  const what = `${session.kind === "1:1" ? "Session" : "Class"}${session.with ? ` with ${session.with}` : ""}`;
  return (
    <SceneBanner
      stacked
      label="Next"
      scene={SCENES.find((s) => s.id === SCENE_OF[session.kind]) ?? SCENES[0]}
      left={left}
      words={
        <>
          <p>{what}</p>
          <h2>
            {left > 0 ? `${dayWord(session.startsAt, now)} ${timeOf(session.startsAt)}` : "Now"}
          </h2>
        </>
      }
    >
      {left > 0 && <Clock ms={left} />}
    </SceneBanner>
  );
}
