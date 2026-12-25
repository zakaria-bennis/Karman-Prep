"use client";

// An answer a student said looks wrong, opened: the talk, the question it was about, and what he decides.
import Link from "next/link";
import { useState } from "react";
import { kit } from "@/components/portal-kit/kit";
import ui from "../_portal/admin.module.css";
import { op } from "../_portal/opens";
import { Problem, useSettle, type Done, type Of } from "../_today/settle";
import QuestionHere from "../bank/QuestionHere";
import a from "./ai.module.css";

export default function AnswerBody({ need, onGone }: { need: Of<"answer">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  const [words, setWords] = useState("");
  // pressed with nothing written, "wrong" says what is missing (actions.ts)
  const decide = (karmanWas: "wrong" | "right", said: string) =>
    settle({ do: "answer", reportId: need.reportId, karmanWas, words }, said);
  return (
    <>
      <dl className={a.said}>
        <div>
          <dt>The question</dt>
          <dd className={need.remix ? op.quote : undefined}>
            {need.remix ? (
              (need.remix.stem ?? "It didn’t load.")
            ) : (
              <QuestionHere id={need.questionId} />
            )}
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
        <textarea
          className={ui.textarea}
          rows={3}
          value={words}
          maxLength={600}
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
            need.remix
              ? `/admin/bank/remixes?id=${need.remix.id}`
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
