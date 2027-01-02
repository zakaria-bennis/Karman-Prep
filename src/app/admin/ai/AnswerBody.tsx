"use client";

// An answer a student said looks wrong, opened: the talk, the question it was about, and what he decides.
import Link from "next/link";
import { kit } from "@/components/portal-kit/kit";
import ui from "../_portal/admin.module.css";
import op from "../_portal/opens.module.css";
import { Problem, useSettle, type Done, type Of } from "../_today/settle";
import QuestionHere from "../bank/QuestionHere";
import { doubtedQuestion } from "./actions";
import a from "./ai.module.css";
import { LongText } from "../_portal/long";
import { useDraft } from "../_portal/draft";

/** The question with its choices in the order that student had. */
const theirs = (reportId: string) => doubtedQuestion({ reportId });

export default function AnswerBody({ need, onGone }: { need: Of<"answer">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  const { words, change: setWords, letGo } = useDraft(`answer:${need.reportId}`);
  // pressed with nothing written, "wrong" says what is missing (actions.ts)
  const decide = (karmanWas: "wrong" | "right", said: string) =>
    settle({ do: "answer", reportId: need.reportId, karmanWas, words }, said, false, letGo);
  return (
    <>
      <dl className={a.said}>
        <div>
          <dt>The question</dt>
          <dd>
            <QuestionHere id={need.reportId} read={theirs} />
          </dd>
        </div>
        <div>
          <dt>The student asked</dt>
          <dd className={op.quote}>{need.asked}</dd>
        </div>
        <div>
          <dt>Karman answered</dt>
          <dd className={op.quote}>{need.reply}</dd>
        </div>
      </dl>
      <label className={ui.field}>
        <span>What is right</span>
        <LongText
          className={ui.textarea}
          rows={3}
          value={words}
          most={600}
          onChange={(e) => setWords(e.target.value)}
        />
      </label>
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          disabled={busy !== null}
          onClick={() => decide("wrong", "The student and the tutor will be told what is right.")}
        >
          Karman was wrong
        </button>
        <button
          type="button"
          className={kit.quiet}
          disabled={busy !== null}
          onClick={() => decide("right", "The student will be told it was checked.")}
        >
          Karman was right
        </button>
        <Link
          className={kit.quiet}
          href={
            need.remixId
              ? `/admin/bank/remixes?id=${need.remixId}`
              : `/admin/bank/${need.questionId}`
          }
        >
          Open its page
        </Link>
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}
