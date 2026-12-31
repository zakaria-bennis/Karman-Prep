"use client";

// Day: one day of the student's work, the page the evening email opens (founder, 2026-11-11). The report itself is
// the one a Private student reads too (components/day-report); here it also has the tutor's status written that
// day, and one press to remind the child.
import { DayReport } from "@/components/day-report/DayReport";
import day from "@/components/day-report/day.module.css";
import { kit } from "@/components/portal-kit/kit";
import { Piece } from "./bits";
import { useChild, useParent } from "./context";
import styles from "./styles";
import { useRemind } from "./useRemind";

/** A text to the child, while today still has work waiting (the one press the program page tells of). */
function Remind() {
  const { day, firstName } = useChild();
  const remind = useRemind(firstName, day.minutesLeft);
  if (day.failed || day.rest || day.tasks.every((t) => t.state !== "todo")) return null;
  return (
    <button type="button" className={`${kit.go} ${styles.fill}`} onClick={remind}>
      Remind {firstName}
    </button>
  );
}

/** `coming`: the day just asked for, until the server's answer is here. */
export function Day({ coming, onDay }: { coming: string | null; onDay: (day: string) => void }) {
  const child = useChild();
  const { data, still } = useParent();
  const page = data.day;
  const report = page && page !== "failed" ? page.report : null;
  return (
    <DayReport
      page={page}
      coming={coming}
      now={child.student.today ?? ""}
      nowWork={child.day}
      student={child.student}
      raised={child.raised.filter((x) => x.day === report?.day).map((x) => x.name)}
      name={child.firstName}
      still={still}
      onDay={onDay}
      piece={styles.piece}
      underToday={<Remind />}
    >
      {report?.tutorNote && (
        <Piece title={report.tutorNote.from ?? child.tutor ?? "Tutor"}>
          <p className={day.note}>{report.tutorNote.body}</p>
        </Piece>
      )}
    </DayReport>
  );
}
