"use client";

// One question in the student's own quiz screen, with a small card for its facts and its flags.
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { modeFor } from "@/lib/quiz/mode";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import ui from "../../_portal/admin.module.css";
import rv from "../review/review.module.css";
import { useRoom } from "../review/useRoom";
import { Toast, useAction } from "../../_portal/client";
import { useFormDraft } from "../../_portal/draft";
import { holdPage } from "../../_portal/hold";
import { flagQuestion, resolveFlag } from "../actions";
import { hasEarlierPage } from "@/lib/navigation/earlier-page";
import { LongText } from "../../_portal/long";

export default function QuestionPreview({
  question,
  review,
  facts,
  flags,
  reasons,
}: {
  question: StudentQuizQuestion;
  review: StudentQuizReview;
  facts: string[];
  flags: Array<{ id: string; label: string; note: string | null }>;
  reasons: ReadonlyArray<{ value: string; label: string }>;
}) {
  const router = useRouter();
  const mode = useMemo(() => modeFor("skill", { hasTutor: false }), []);
  const [shown, setShown] = useState<Record<string, StudentQuizReview>>({});
  const [flagging, setFlagging] = useState(false);
  // what he typed is there when he comes back to this question, and nowhere else
  const { form, put, reset } = useFormDraft(`flag:${question.id}`, { reason: "", note: "" });
  const { reason, note } = form;
  const { run, pending, said } = useAction();
  const [room, card] = useRoom();
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-quiz-up", "");
    return () => root.removeAttribute("data-quiz-up");
  }, []);
  const leave = () => (hasEarlierPage() ? router.back() : router.push("/admin/bank"));
  const all = useRef<HTMLDivElement>(null);
  useEffect(() => holdPage(all.current!), []);
  // the button that was pressed leaves the card, so the keyboard goes to what took its place
  const flag = useRef<HTMLButtonElement>(null);
  const what = useRef<HTMLSelectElement>(null);
  const turned = useRef(false);
  useEffect(() => {
    if (!turned.current) return;
    turned.current = false;
    (flagging ? what : flag).current?.focus({ preventScroll: true });
  }, [flagging, shown]);
  const setForm = (open: boolean) => {
    turned.current = true;
    setFlagging(open);
  };
  return (
    <div ref={all} className={rv.under} style={room}>
      <QuizShell
        mode={mode}
        questions={[question]}
        total={1}
        attemptKey={`admin-question-${question.id}`}
        index={0}
        section={question.subject === "math" ? "Math" : "Reading and Writing"}
        topic=""
        reviews={shown}
        hasCalculator={question.subject === "math"}
        onNavigate={() => {}}
        onSubmit={(id, answer) =>
          setShown({
            [id]: {
              ...review,
              studentAnswer: answer,
              isCorrect: answer.trim() === (review.correct_answer ?? "").trim(),
            },
          })
        }
        onExit={leave}
        onFinish={leave}
      />
      <aside
        ref={card}
        className={rv.card}
        aria-label="About this question"
        style={{ cursor: "default" }}
      >
        {/* the form lies over the explanation one is writing about: while it is open it has the card alone */}
        {!flagging && (
          <div className={rv.where}>
            <b>{facts[0]}</b>
            <small>{facts.slice(1).join(", ")}</small>
          </div>
        )}
        {!flagging &&
          flags.map((f) => (
            <div key={f.id} className={rv.top}>
              <div className={rv.where}>
                <b>{f.label}</b>
                {f.note && <small>{f.note}</small>}
              </div>
              <button
                type="button"
                className={ui.btn}
                data-kind="small"
                disabled={pending}
                onClick={() =>
                  run(async () => {
                    const r = await resolveFlag({ flagId: f.id, questionId: question.id });
                    return r.ok ? { ok: true, message: "Flag closed." } : r;
                  })
                }
              >
                Done
              </button>
            </div>
          ))}
        {flagging ? (
          <form
            className={rv.flag}
            onKeyDown={(e) => e.key === "Escape" && setForm(false)}
            onSubmit={(e) => {
              e.preventDefault();
              run(
                async () => {
                  const r = await flagQuestion({ questionId: question.id, reason, note });
                  return r.ok ? { ok: true, message: "Flagged." } : r;
                },
                (r) => {
                  if (r.ok) {
                    setForm(false);
                    reset();
                  }
                }
              );
            }}
          >
            <select
              ref={what}
              className={ui.select}
              value={reason}
              onChange={(e) => put({ reason: e.target.value })}
              aria-label="What is wrong"
              required
            >
              <option value="" disabled>
                What is wrong
              </option>
              {reasons.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
            <LongText
              className={ui.textarea}
              rows={1}
              value={note}
              onChange={(e) => put({ note: e.target.value })}
              placeholder="Where, and what"
              aria-label="Note"
              most={2000}
            />
            <span className={ui.actions}>
              <button className={ui.btn} data-kind="main" disabled={pending || !reason}>
                Flag it
              </button>
              <button
                type="button"
                className={ui.btn}
                data-kind="small"
                onClick={() => setForm(false)}
              >
                Cancel
              </button>
            </span>
          </form>
        ) : (
          <div className={rv.small}>
            {!shown[question.id] && (
              <button
                type="button"
                onClick={() => {
                  turned.current = true;
                  setShown({ [question.id]: review });
                }}
              >
                Show answer
              </button>
            )}
            <button ref={flag} type="button" onClick={() => setForm(true)}>
              Flag for fixing
            </button>
          </div>
        )}
        <Toast said={said} />
      </aside>
    </div>
  );
}
