"use client";

// Session mode, to teach from and to share on screen. The student's mistakes run down the left by domain; a
// domain opens to its skills, each with every place it was missed (src/lib/tutor-portal/steps.ts), what
// they flagged first. The question is at the right as the quiz draws it (TeachQuestion.tsx) with its answer
// hidden and the quiz's tools at the top right (TeachTools.tsx), over a bar like the quiz's: Back, where they are, and one button that carries the whole session:
// Show answer, Next mistake, End session. A planned skill is marked covered once its last mistake is done.
// Ending opens the session's status in Chat's Statuses; with time left it asks first, and Today goes on to the next.
//   ?student=<clerk id>&session=<booking id>   a Private session
//   ?student=<clerk id>&session=review          the same questions with no booking
// What is taught from (SessionTeach.tsx) is fetched on its own: ahead of time once the portal is quiet (preloadSession),
// else beside the student's page when a session opens.
import { glass } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import { LoadingLogo } from "@/components/shared/LoadingLogo";
import { Empty, Head } from "./Bits";
import type { Go } from "./go";
import { PlanOff, planOff } from "./PlanOff";
import { useTutor } from "./tutorData";
import { useSessionTeach } from "./useSessionTeach";
import { useStudentView } from "./useStudentView";
import s from "./session.module.css";
import t from "./tutor.module.css";

export default function SessionMode({
  clerkId,
  bookingId,
  onGo,
}: {
  clerkId: string;
  bookingId: string;
  onGo: Go;
}) {
  const data = useTutor();
  const [got, again] = useStudentView(clerkId);
  const [code, fetchAgain] = useSessionTeach();
  const real = bookingId !== "review";
  const back = {
    label: got.state === "ready" ? got.view.first : "Student",
    go: () => onGo({ student: clerkId }),
  };
  if (got.state === "ready" && code.state === "ready")
    return (
      <code.Teach view={got.view} bookingId={real ? bookingId : null} back={back} onGo={onGo} />
    );
  const problem =
    got.state === "error"
      ? { title: "This session didn't open", line: got.error, again }
      : code.state === "slow"
        ? {
            title: "Still opening",
            line: "This is taking longer than usual.",
            again: fetchAgain,
          }
        : code.state === "error"
          ? {
              title: "This session didn't open",
              line: "Check the connection and try again.",
              again: fetchAgain,
            }
          : null;
  return (
    <div className={t.page}>
      <Head title={real ? "Session" : "Mistakes"} back={back} />
      {!problem ? (
        <LoadingLogo />
      ) : (
        <section className={`${glass} ${s.pane}`}>
          {got.state === "error" && planOff(data) ? (
            <PlanOff onGo={onGo} />
          ) : (
            <Empty title={problem.title} line={problem.line}>
              <button type="button" className={kit.go} onClick={problem.again}>
                Try again
              </button>
            </Empty>
          )}
        </section>
      )}
    </div>
  );
}
