"use client";

// The way into session mode (SessionMode.tsx). It brings the quiz's own parts, the math typesetter among them: with
// every page of the portal they were a third of its code, and no tap was answered until they had come. So they come
// at a calm moment after the first screen, and a session opened before then waits for them while its student is read.
import { useEffect, useState } from "react";
import { glass } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import { LoadingLogo } from "@/components/shared/LoadingLogo";
import { whenCalm } from "@/lib/perf/calm";
import { Empty, Head } from "./Bits";
import type { Go } from "./go";
import { PlanOff, planOff } from "./PlanOff";
import type Mode from "./SessionMode";
import { useTutor } from "./tutorData";
import { useStudentView } from "./useStudentView";
import "./sessionLooks";
// 2 KB kept with the page for the same reason: it shares an icon with a notice on every portal's page
import "@/components/calculator/CalculatorWindow";
import s from "./session.module.css";
import t from "./tutor.module.css";

/** Session mode, once it has come. */
let here: typeof Mode | null = null;
export const fetchSession = () =>
  import("./SessionMode").then((m) => {
    here = m.default;
    return here;
  });

export const useSessionAhead = () => useEffect(() => whenCalm([fetchSession]), []);

/** Session mode, null while it is on its way, "failed" when it did not come. */
function useSession(): [typeof Mode | null | "failed", () => void] {
  const [mode, setMode] = useState<{ now: typeof Mode | null | "failed" }>(() => ({ now: here }));
  const missing = mode.now === null;
  useEffect(() => {
    if (!missing) return;
    let live = true;
    fetchSession().then(
      (now) => live && setMode({ now }),
      () => live && setMode({ now: "failed" })
    );
    return () => {
      live = false;
    };
  }, [missing]);
  return [mode.now, () => setMode({ now: here })];
}

export default function SessionLater({
  clerkId,
  bookingId,
  onGo,
}: {
  clerkId: string;
  bookingId: string;
  onGo: Go;
}) {
  const data = useTutor();
  const [got, again] = useStudentView(clerkId, true);
  const [Session, fetchAgain] = useSession();
  const real = bookingId !== "review";
  const title = real ? "Session" : "Mistakes";
  const back = {
    label: got.state === "ready" ? got.view.first : "Student",
    go: () => onGo({ student: clerkId }),
  };
  if (got.state === "error" || Session === "failed")
    return (
      <div className={t.page}>
        <Head title={title} back={back} />
        <section className={`${glass} ${s.pane}`}>
          {planOff(data) ? (
            <PlanOff onGo={onGo} />
          ) : (
            <Empty
              title="This session didn't open"
              line={
                got.state === "error"
                  ? got.error
                  : "This page didn't load. Check the connection and try again."
              }
            >
              <button
                type="button"
                className={kit.go}
                onClick={() => {
                  if (got.state === "error") again();
                  if (Session === "failed") fetchAgain();
                }}
              >
                Try again
              </button>
            </Empty>
          )}
        </section>
      </div>
    );
  if (got.state === "loading" || !Session)
    return (
      <div className={t.page}>
        <Head title={title} back={back} />
        <LoadingLogo />
      </div>
    );
  return <Session view={got.view} bookingId={real ? bookingId : null} back={back} onGo={onGo} />;
}
