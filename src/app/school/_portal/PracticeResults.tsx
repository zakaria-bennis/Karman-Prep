"use client";
// A practice that is over: its questions by accuracy, each a way to the projector, and how the class did.
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { Empty } from "@/components/portal-kit/kit";
import type { Order } from "@/lib/school/practice-rules";
import { PracticeAfter, type After } from "./PracticeAfter";
import { Tray } from "./Tray";
import { Head } from "./bits";
import { OrderTray, PracticeRows, type QuestionRow } from "./PracticeRows";
import p from "./practice.module.css";
import s from "./school.module.css";

/** How often the results are read again while the last answers come in. */
const EVERY_MS = 10_000;

/** Reads the page again, quietly, until the last answers are in (`left` ms), and once more then. Answers whether
 *  they may still come: by this page's own clock, so a read that never arrives does not keep the class waiting. */
function useSettling(left: number): boolean {
  const { refresh } = useRouter();
  const [ended, setEnded] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const t = window.setTimeout(() => setEnded(left), left);
    return () => window.clearTimeout(t);
  }, [left]);
  const until = useRef(0);
  const on = left > 0;
  useEffect(() => {
    if (on) until.current = performance.now() + left;
  }, [on, left]);
  useEffect(() => {
    if (!on) return;
    let t = 0;
    const next = () => {
      const more = until.current - performance.now();
      if (more <= -EVERY_MS) return;
      t = window.setTimeout(
        () => {
          if (document.visibilityState === "visible") refresh();
          next();
        },
        more > 0 ? Math.min(EVERY_MS, more + 500) : EVERY_MS
      );
    };
    // back in view after the last of it: what came in meanwhile is read then
    const seen = () => {
      if (document.visibilityState === "visible") refresh();
    };
    next();
    document.addEventListener("visibilitychange", seen);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("visibilitychange", seen);
    };
  }, [on, refresh]);
  return on && ended !== left;
}

export function PracticeResults({
  classId,
  className,
  practiceId,
  title,
  questions,
  skillId,
  after,
  settles = 0,
  going = 0,
}: {
  classId: string;
  className: string;
  practiceId: string;
  title: string;
  questions: readonly QuestionRow[];
  /** The practice's skill, and what comes after it; null when nobody answered. */
  skillId: string;
  after: After | null;
  /** How long the last answers may still come in, in ms. */
  settles?: number;
  /** How many were in the middle of it as it ended. */
  going?: number;
}) {
  const settling = useSettling(settles);
  const [order, setOrder] = useState<Order>("accuracy");
  const [view, setView] = useState<"questions" | "class">("questions");
  // the water moves once; seen, it stays where it ended
  const [seen, setSeen] = useState(false);
  const board = `/school/board/${classId}/practice/${practiceId}`;
  return (
    <div className={s.page}>
      <Head
        under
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
          after={{ ...after, finishing: after.finishing && settling }}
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
            <Empty
              title={
                settling
                  ? `${going} ${going === 1 ? "student is" : "students are"} still finishing`
                  : "Nobody answered a question"
              }
            />
          )}
        </section>
      )}
    </div>
  );
}
