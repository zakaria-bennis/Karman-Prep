"use client";
/*
 * One question of a practice, for the class to go over: the quiz's own screen, as they had it. Next goes
 * down the questions by accuracy, or in order; the counter opens the list, to go to any of them. The right
 * answer and how many picked each choice wait for "Show answer", so the class thinks first. No name is here.
 */
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { PicksOfClass } from "@/components/learn/quiz-shell/ClassPicks";
import { NavigatorDialog } from "@/components/learn/quiz-shell/Navigator";
import { QuizGuardOff } from "@/components/learn/quiz-shell/guard-off";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { ChevronIcon } from "@/components/learn/quiz-shell/icons";
import { useQuizLayout } from "@/components/learn/quiz-shell/use-quiz-layout";
import { modeFor } from "@/lib/quiz/mode";
import type { PracticeQuestion } from "@/lib/school/practice";
import { ranked, type Order } from "@/lib/school/practice-rules";
import { OrderTray, PracticeRows } from "./PracticeRows";
import b from "./practiceBoard.module.css";

// before the answer is shown the class thinks, as in a quiz: a choice can be pressed or crossed out
const ASKED = { ...modeFor("held", { hasTutor: false }), canBookmark: false };
const ANSWERED = modeFor("preview", { hasTutor: false });

export function PracticeBoard({
  practiceId,
  title,
  back,
  questions,
  first,
  firstOrder,
}: {
  practiceId: string;
  title: string;
  back: string;
  questions: readonly PracticeQuestion[];
  first: string;
  firstOrder: Order;
}) {
  const router = useRouter();
  const compact = useQuizLayout() === "compact";
  const [order, setOrder] = useState<Order>(firstOrder);
  const [at, setAt] = useState(first);
  const [shown, setShown] = useState(false);
  const [list, setList] = useState(false);
  const inOrder = ranked(questions, order);
  const index = Math.max(
    0,
    inOrder.findIndex((q) => q.id === at)
  );
  const here = inOrder[index];
  const go = (id: string) => {
    setAt(id);
    setShown(false);
    setList(false);
  };
  // on a phone the choices are below the passage: the answer comes into view with them
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (shown && compact)
      root.current?.querySelector("[data-ink-choice]")?.scrollIntoView({ block: "center" });
  }, [shown, compact]);
  const leave = () => router.push(back);
  const rows = questions.map((q) => ({ ...q, math: q.question.subject === "math" }));
  return (
    <QuizGuardOff off>
      <div className={b.board} ref={root}>
        <PicksOfClass.Provider
          value={shown && here.question.answer_choices?.length ? here.picks : null}
        >
          <QuizShell
            mode={shown ? ANSWERED : ASKED}
            questions={inOrder.map((q) => q.question)}
            attemptKey={`practice:${practiceId}`}
            index={index}
            number={here.no}
            section={title}
            reviews={shown ? { [here.id]: here.review } : {}}
            // one past the last is the way out: nothing here is handed in
            total={inOrder.length + 1}
            onNavigate={(i) => (inOrder[i] ? go(inOrder[i].id) : leave())}
            onFinish={leave}
            onExit={leave}
            beside={
              <button
                type="button"
                className={b.quiet}
                data-first
                aria-pressed={shown}
                onClick={() => setShown(!shown)}
              >
                {shown ? "Hide answer" : "Show answer"}
              </button>
            }
            progress={
              <button
                type="button"
                className={b.counter}
                aria-haspopup="dialog"
                aria-label={`${index + 1} of ${inOrder.length}. All questions`}
                onClick={() => setList(true)}
              >
                <b>{index + 1}</b> of {inOrder.length}
                <ChevronIcon dir="up" size={16} />
              </button>
            }
            asking={
              list ? (
                <div className={`${lib.library} ${b.list}`}>
                  <NavigatorDialog
                    compact={compact}
                    title="Questions"
                    onClose={() => setList(false)}
                  >
                    <OrderTray id="board-order" value={order} onChange={setOrder} />
                    <PracticeRows questions={rows} order={order} at={here.id} onPick={go} />
                  </NavigatorDialog>
                </div>
              ) : null
            }
          />
        </PicksOfClass.Provider>
      </div>
    </QuizGuardOff>
  );
}
