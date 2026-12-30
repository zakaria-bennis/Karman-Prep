"use client";
// A practice that is over: its questions by accuracy. Pressing one puts it on the projector.
import { useState } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { Empty } from "@/components/portal-kit/kit";
import type { Order } from "@/lib/school/practice-rules";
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
}: {
  classId: string;
  className: string;
  practiceId: string;
  title: string;
  questions: readonly QuestionRow[];
}) {
  const [order, setOrder] = useState<Order>("accuracy");
  const board = `/school/board/${classId}/practice/${practiceId}`;
  return (
    <div className={s.page}>
      <Head title={title} back={{ href: `/school/classes/${classId}`, label: className }} />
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
    </div>
  );
}
