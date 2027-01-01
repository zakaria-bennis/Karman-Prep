"use client";
// The 10-minute break between Reading and Writing and Math. The student may come back early; when the
// break runs out, Math starts on its own (the clock never waits), as on the real test.
import { useEffect, useMemo, useRef, useState } from "react";
import { Karman } from "@/components/portal/karman/Karman";
import { Go } from "@/components/quiz-flows/FlowStage";
import { useClockWatch, useSetBack } from "@/lib/quiz/server-clock";
import { clock } from "./format";
import s from "./exam.module.css";

/** The break is over and Math has not come: how long before it is asked for again. */
const ASK_AGAIN_MS = 5_000;

export function ExamBreak({
  endsAt,
  serverNow,
  notice,
  onResume,
  onOver,
  onClockMoved,
  busy,
}: {
  endsAt: string;
  serverNow: string;
  /** Why the student was led here. */
  notice?: string | null;
  onResume(): void;
  onOver(): void;
  /** This device's clock was set: the server's is to be read again (a new `serverNow`). */
  onClockMoved(): Promise<void>;
  busy: boolean;
}) {
  const ahead = useMemo(() => Date.now() - new Date(serverNow).getTime(), [serverNow]);
  const drift = ahead - useSetBack(serverNow);
  useClockWatch(serverNow, onClockMoved);
  const end = new Date(endsAt).getTime() + drift;
  // from the two moments the server sent, so the first drawing is the same there and here
  const [left, setLeft] = useState(() => Date.parse(endsAt) - Date.parse(serverNow));

  const working = useRef(busy);
  useEffect(() => {
    working.current = busy;
  }, [busy]);

  useEffect(() => {
    let asked = 0;
    const timer = setInterval(() => {
      const remaining = end - Date.now();
      setLeft(remaining);
      // asked again until Math is here: on a dropped connection its clock is running already
      if (remaining > 0 || working.current || Date.now() - asked < ASK_AGAIN_MS) return;
      asked = Date.now();
      onOver();
    }, 250);
    return () => clearInterval(timer);
  }, [end, onOver]);

  return (
    <section className={`${s.pane} ${s.narrow} ${s.center} ${s.rise}`} aria-labelledby="break">
      <Karman feeling="stretch" size={130} narrow={124} />
      <div className={s.head}>
        <h1 id="break" className={s.title}>
          Break
        </h1>
        <p className={s.lead}>
          Stand up, stretch, drink some water. Math starts when the break ends.
        </p>
        {notice && (
          <p className={s.lead} role="status">
            {notice}
          </p>
        )}
      </div>
      <p className={s.clock} role="timer" aria-live="off">
        {clock(left)}
      </p>
      <Go onClick={onResume} busy={busy}>
        Start Math now
      </Go>
    </section>
  );
}
