"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { Empty, Pill, kit } from "@/components/portal-kit/kit";
import { Avatar, ui } from "../../_portal/ui";
import { Held, useHeld } from "../../_portal/held";
import { saveLate } from "../../_portal/late";
import { OpenList, OpenRow, op, useLeave, usePress } from "../../_portal/opens";
import { resolveFlag } from "../actions";
import QuestionHere from "../QuestionHere";
import type { ReportKind } from "@/lib/admin/portal/reports";
import { dealWithGenerated, dealWithReport } from "./actions";

export interface Report {
  id: string;
  questionId: string;
  title: string;
  who: string | null;
  when: string;
  /** Its own kind, where a list holds more than one: how it is marked as dealt with. */
  kind?: ReportKind;
}

export default function ReportList({ kind, list }: { kind: ReportKind; list: Report[] }) {
  const router = useRouter();
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const left = list.filter((r) => !gone.has(r.id));
  // stays in the page, so what is put in it later is read out
  const said = (
    <p role="status" className={ui.note}>
      {gone.size > 0 && words(gone.size)}
    </p>
  );
  if (!left.length)
    return (
      <>
        <Empty title="Nothing reported" />
        {said}
      </>
    );
  return (
    <>
      <OpenList label="Reported questions">
        {left.map((r, i) => (
          <OpenRow
            key={r.id}
            id={r.id}
            i={i}
            lead={kind === "student" && r.who ? <Avatar name={r.who} /> : undefined}
            title={r.title}
            detail={[r.who, r.when].filter(Boolean).join(", ")}
            end={(r.kind ?? kind) === "generated" ? <Pill>Hidden</Pill> : undefined}
          >
            <Body
              r={r}
              kind={r.kind ?? kind}
              onGone={() => {
                setGone((s) => new Set(s).add(r.id));
                router.refresh();
              }}
            />
          </OpenRow>
        ))}
      </OpenList>
      {said}
    </>
  );
}

const words = (n: number) =>
  n === 1 ? "Dealt with. It is off this list." : `Dealt with. ${n} are off this list.`;

function Body({ r, kind, onGone }: { r: Report; kind: ReportKind; onGone: () => void }) {
  const leave = useLeave();
  const { busy, problem, press } = usePress();
  const save = async () => {
    if (kind === "student") return dealWithReport({ reportId: r.id });
    if (kind === "generated") return dealWithGenerated({ reportId: r.id });
    const done = await resolveFlag({ flagId: r.id, questionId: r.questionId });
    return done.ok ? { ok: true as const } : done;
  };
  const { held, hold, undo } = useHeld<true>((_, left) =>
    left
      ? void saveLate(save(), "A report was not marked as dealt with.")
      : void press("done", save, () => leave(onGone))
  );
  return (
    <>
      <QuestionHere id={r.questionId} />
      {held ? (
        <Held words="Marked as dealt with" onUndo={undo} />
      ) : (
        <div className={op.buttons}>
          <button
            type="button"
            className={kit.go}
            aria-busy={busy !== null || undefined}
            onClick={() => busy === null && hold(true)}
          >
            Dealt with
          </button>
          <Link className={kit.quiet} href={`/admin/bank/${r.questionId}`}>
            Open its page
          </Link>
        </div>
      )}
      {problem && <Say tone="problem">{problem}</Say>}
    </>
  );
}
