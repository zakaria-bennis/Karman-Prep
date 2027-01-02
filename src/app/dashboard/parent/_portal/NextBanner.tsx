"use client";

// The next session or class, on the full-length exam's own banner (SceneBanner.tsx; founder, 2026-12-30): the
// day, the time, the tutor's first name and a clock. In the ten minutes before it and while it runs, Join
// stands in the clock's place. The scenes here have no animal in them: animals are the student's.
import { SceneBanner, Clock } from "@/app/dashboard/student/_portal/SceneBanner";
import scene from "@/app/dashboard/student/_portal/sceneBanner.module.css";
import { SCENES } from "@/app/dashboard/student/_portal/exam-scenes/scenes";
import { useClock } from "@/app/dashboard/student/_portal/homeworkMotion";
import { useOwnClock } from "@/components/portal/FirstDraw";
import { kit } from "@/components/portal-kit/kit";
import { joinOpen } from "@/lib/parent/join-window";
import type { SessionView } from "@/lib/parent/view";
import { dayWord, timeOf } from "./bits";

export const SCENE_OF: Record<SessionView["kind"], string> = {
  "1:1": "balloons",
  Class: "northern-lights",
};

export function NextBanner({ session }: { session: SessionView }) {
  const now = useClock();
  const clock = useOwnClock();
  const left = Date.parse(session.startsAt) - now;
  const what = `${session.kind === "1:1" ? "Session" : "Class"}${session.with ? ` with ${session.with}` : ""}`;
  const join = session.joinUrl && joinOpen(session.startsAt, session.endsAt, new Date(now));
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
            {left > 0
              ? `${dayWord(session.startsAt, now, clock)} ${timeOf(session.startsAt, clock)}`
              : "Now"}
          </h2>
        </>
      }
    >
      {join && session.joinUrl ? (
        <div className={scene.go}>
          <a className={kit.go} href={session.joinUrl} target="_blank" rel="noreferrer">
            Join
          </a>
        </div>
      ) : (
        left > 0 && <Clock ms={left} />
      )}
    </SceneBanner>
  );
}
