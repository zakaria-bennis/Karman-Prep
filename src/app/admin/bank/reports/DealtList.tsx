"use client";

// The reports dealt with last. One can be brought back to the list it came from, however long ago that was.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { kit } from "@/components/portal-kit/kit";
import type { ReportKind } from "@/lib/admin/portal/reports";
import { OpenList, OpenRow, op, usePress } from "../../_portal/opens";
import QuestionHere from "../QuestionHere";
import { bringReportBack } from "./actions";

export interface DealtRow {
  id: string;
  kind: ReportKind;
  questionId: string;
  title: string;
  when: string;
}

export default function DealtList({ list }: { list: DealtRow[] }) {
  return (
    <OpenList label="Reports dealt with">
      {list.map((d, i) => (
        <OpenRow key={d.id} id={d.id} i={i} title={d.title} detail={d.when}>
          <Body d={d} />
        </OpenRow>
      ))}
    </OpenList>
  );
}

function Body({ d }: { d: DealtRow }) {
  const router = useRouter();
  const { busy, problem, press } = usePress();
  return (
    <>
      <QuestionHere id={d.questionId} />
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          aria-busy={busy !== null || undefined}
          onClick={() =>
            void press(
              "back",
              () => bringReportBack({ kind: d.kind, reportId: d.id }),
              () => router.refresh()
            )
          }
        >
          Bring it back
        </button>
        <Link className={kit.quiet} href={`/admin/bank/${d.questionId}`}>
          Open its page
        </Link>
      </div>
      {problem && <Say tone="problem">{problem}</Say>}
    </>
  );
}
