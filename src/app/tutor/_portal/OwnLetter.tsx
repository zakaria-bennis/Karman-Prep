"use client";

// A letter to a student's parents about no session, from the Statuses page: the words as they went, and Send again.
import { useState } from "react";
import type { OwnLetter as Letter } from "@/lib/tutor-portal/types";
import { Head } from "./Bits";
import type { Go } from "./go";
import { SendAgain } from "./SendAgain";
import { SentStatus } from "./SentStatus";
import { useStudentById, useTutor } from "./tutorData";
import { zoneHere } from "./useFits";
import { useQuietRefresh } from "./useQuietRefresh";
import { useStudentView } from "./useStudentView";
import t from "./tutor.module.css";

export function OwnLetter({ of, onGo }: { of: Letter; onGo: Go }) {
  const { readOnly } = useTutor();
  const student = useStudentById()(of.studentId);
  const [got] = useStudentView(student?.clerkId ?? "");
  const refresh = useQuietRefresh();
  const [again, setAgain] = useState<{ to: string; at: string } | null>(null);
  const code = got.state === "ready" ? got.view.code : null;
  return (
    <div className={t.page}>
      <Head
        title={student?.name ?? "Student"}
        back={{ label: "Statuses", go: () => onGo({ page: "statuses" }) }}
      />
      <SentStatus
        first={student?.first ?? "Student"}
        // the note doesn't say whether Karman emailed it or the tutor did
        went={{ at: again?.at ?? of.at, text: of.text, how: null }}
        word={again ? "Sent" : "Written"}
        said={again ? `Sent to ${again.to}.` : undefined}
        again={
          student &&
          code?.sends &&
          !readOnly && (
            <SendAgain
              clerkId={student.clerkId}
              text={of.text}
              sentTo={again?.to ?? null}
              saved={code.parentEmail}
              zone={code.zone ?? zoneHere()}
              first={!again}
              onSent={(to, at) => {
                setAgain({ to, at });
                refresh();
              }}
            />
          )
        }
      />
    </div>
  );
}
