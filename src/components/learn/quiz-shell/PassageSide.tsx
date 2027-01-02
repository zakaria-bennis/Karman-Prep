"use client";
// What stands before the question: its passage (with a reading figure), or the left pane of a question split in two
// (LeadPane.tsx). Stacked on one page (a phone, a tablet held upright), the number heads the page, above the
// passage (founder, 2026-12-20).
import type { ReactNode } from "react";
import { figureLeadsText } from "@/lib/figures/figure-order";
import type { StudentQuizQuestion } from "@/types/quiz";
import { FigureSlot } from "./FigureSlot";
import { LeadPane } from "./LeadPane";
import type { PanePlan } from "./pane-plan";
import { PassageBlock } from "./PassageBlock";

export function PassageSide({
  q,
  plan,
  calculator,
  header,
}: {
  q: StudentQuizQuestion;
  plan: Exclude<PanePlan, { kind: "single" }>;
  calculator: boolean;
  /** The question's header, where the two stand on one page. */
  header: ReactNode;
}) {
  if (plan.kind === "lead") return <LeadPane q={q} plan={plan} calculator={calculator} />;
  const figure = <FigureSlot q={q} calculator={false} />;
  const leads = figureLeadsText(q.subject);
  return (
    <>
      {header}
      {leads && figure}
      <PassageBlock q={q} />
      {!leads && figure}
    </>
  );
}
