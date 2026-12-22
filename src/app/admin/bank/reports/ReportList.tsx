"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { Empty, Pill, kit } from "@/components/portal-kit/kit";
import { Avatar } from "../../_portal/ui";
import { OpenList, OpenRow, op, useLeave, usePress } from "../../_portal/opens";
import { resolveFlag } from "../actions";
import QuestionHere from "../QuestionHere";
import { resolveStudentReport } from "./actions";

export interface Report {
  id: string;
  questionId: string;
  title: string;
  who: string | null;
  when: string;
}
/** A generated question that was reported is hidden by the report itself: there is nothing to settle. */
type Kind = "student" | "import" | "generated";

export default function ReportList({ kind, list }: { kind: Kind; list: Report[] }) {
  const router = useRouter();
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const left = list.filter((r) => !gone.has(r.id));
  if (!left.length) return <Empty title="Nothing reported" />;
  return (
    <OpenList label="Reported questions">
      {left.map((r, i) => (
        <OpenRow
          key={r.id}
          id={r.id}
          i={i}
          lead={kind === "student" && r.who ? <Avatar name={r.who} /> : undefined}
          title={r.title}
          detail={[r.who, r.when].filter(Boolean).join(", ")}
          end={kind === "generated" ? <Pill>Hidden</Pill> : undefined}
        >
          <Body
            r={r}
            kind={kind}
            onGone={() => {
              setGone((s) => new Set(s).add(r.id));
              router.refresh();
            }}
          />
        </OpenRow>
      ))}
    </OpenList>
  );
}

function Body({ r, kind, onGone }: { r: Report; kind: Kind; onGone: () => void }) {
  const leave = useLeave();
  const { busy, problem, press } = usePress();
  return (
    <>
      <QuestionHere id={r.questionId} />
      <div className={op.buttons}>
        {kind !== "generated" && (
          <button
            type="button"
            className={kit.go}
            aria-busy={busy !== null || undefined}
            onClick={() =>
              press(
                "done",
                async () => {
                  if (kind === "student") return resolveStudentReport({ reportId: r.id });
                  const done = await resolveFlag({ flagId: r.id, questionId: r.questionId });
                  return done.ok ? { ok: true } : done;
                },
                () => leave(onGone)
              )
            }
          >
            Dealt with
          </button>
        )}
        <Link className={kit.quiet} href={`/admin/bank/${r.questionId}`}>
          Open its page
        </Link>
      </div>
      {problem && <Say tone="problem">{problem}</Say>}
    </>
  );
}
