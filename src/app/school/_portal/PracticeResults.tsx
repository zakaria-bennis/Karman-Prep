"use client";
// A practice that is over: its questions by accuracy, each a way to the projector, and how the class did.
import { useState } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { Empty } from "@/components/portal-kit/kit";
import type { Order } from "@/lib/school/practice-rules";
import { PracticeAfter, type After } from "./PracticeAfter";
import { Tray } from "./Tray";
import { Head } from "./bits";
import { OrderTray, PracticeRows, type QuestionRow } from "./PracticeRows";
import p from "./practice.module.css";
import s from "./school.module.css";

export function PracticeResults({
  classId,
  className,
  practiceId,
  title,
  questions,
  skillId,
  after,
}: {
  classId: string;
  className: string;
  practiceId: string;
  title: string;
  questions: readonly QuestionRow[];
  /** The practice's skill, and what comes after it; null when nobody answered. */
  skillId: string;
  after: After | null;
}) {
  const [order, setOrder] = useState<Order>("accuracy");
  const [view, setView] = useState<"questions" | "class">("questions");
  // the water moves once; seen, it stays where it ended
  const [seen, setSeen] = useState(false);
  const board = `/school/board/${classId}/practice/${practiceId}`;
  return (
    <div className={s.page}>
      <Head
        title={title}
        back={{ href: `/school/classes/${classId}`, label: className }}
        actions={
          after && (
            <Tray
              label="Show"
              id="practice-view"
              options={[
                { id: "questions", label: "Questions" },
                { id: "class", label: "Class" },
              ]}
              value={view}
              onChange={setView}
            />
          )
        }
      />
      {after && view === "class" ? (
        <PracticeAfter
          classId={classId}
          practiceId={practiceId}
          skillId={skillId}
          after={after}
          seen={seen}
          onSeen={() => setSeen(true)}
        />
      ) : (
        <section className={`${lib.glass} ${p.results}`} aria-label="Questions">
          {questions.some((q) => q.asked) ? (
            <>
              <OrderTray id="practice-order" value={order} onChange={setOrder} />
              <PracticeRows
                questions={questions}
                order={order}
                href={(id) => `${board}?q=${id}&order=${order}`}
              />
            </>
          ) : (
            <Empty title="Nobody answered a question" />
          )}
        </section>
      )}
    </div>
  );
}
