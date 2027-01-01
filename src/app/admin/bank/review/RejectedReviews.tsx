"use client";

// The generated questions he rejected, the last first. Bringing one back takes his decision away, so it waits to be
// read again, as Undo does right after the press.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import MathText from "@/components/learn/MathText";
import { Empty, kit } from "@/components/portal-kit/kit";
import { stemLine } from "@/lib/admin/math-line";
import type { RejectedReview } from "@/lib/admin/portal/bank";
import { listHref } from "@/lib/admin/question-list";
import { OpenList, OpenRow, op, useLeave, usePress } from "../../_portal/opens";
import { ui } from "../../_portal/ui";
import t from "../bank.module.css";
import QuestionHere from "../QuestionHere";
import { undoDecision } from "./actions";

type Rejected = Omit<RejectedReview, "at"> & { when: string };

export default function RejectedReviews({ list }: { list: Rejected[] }) {
  const router = useRouter();
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const left = list.filter((r) => !gone.has(r.questionId));
  return (
    <>
      {left.length === 0 ? (
        <Empty title="Nothing rejected" />
      ) : (
        <OpenList label="Rejected questions">
          {left.map((r, i) => (
            <OpenRow
              key={r.questionId}
              id={r.questionId}
              i={i}
              title={
                r.text ? (
                  <span className={t.stem}>
                    <MathText text={stemLine(r.text)} />
                  </span>
                ) : (
                  "No text"
                )
              }
              detail={[r.skill, r.when].filter(Boolean).join(", ")}
            >
              <Body
                r={r}
                onGone={() => {
                  setGone((s) => new Set(s).add(r.questionId));
                  router.refresh();
                }}
              />
            </OpenRow>
          ))}
        </OpenList>
      )}
      {/* stays in the page, so what is put in it later is read out */}
      <p role="status" className={ui.note}>
        {gone.size > 0 &&
          (gone.size === 1
            ? "Brought back. It waits to be read again."
            : `${gone.size} brought back. They wait to be read again.`)}
      </p>
    </>
  );
}

function Body({ r, onGone }: { r: Rejected; onGone: () => void }) {
  const leave = useLeave();
  const { busy, problem, press } = usePress();
  return (
    <>
      {r.note && <p className={ui.note}>Your note: {r.note}</p>}
      <QuestionHere id={r.questionId} />
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          aria-busy={busy !== null || undefined}
          onClick={() =>
            void press(
              "back",
              () => undoDecision({ questionId: r.questionId }),
              () => leave(onGone)
            )
          }
        >
          Bring it back
        </button>
        <Link
          className={kit.quiet}
          href={listHref("/admin/questions/preview", { id: r.questionId })}
        >
          Open its page
        </Link>
      </div>
      {problem && <Say tone="problem">{problem}</Say>}
    </>
  );
}
