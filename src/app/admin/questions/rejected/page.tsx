// ============================================================
// /admin/questions/rejected — recovery bin for questions the
// admin removed via the preview/validation flow.
//
// Each row in rejected_questions is a JSONB snapshot of the
// quiz_questions row + its answer_choices at the moment of
// rejection. Two per-row actions:
//
//   · Restore  — re-insert into quiz_questions with the
//                original UUID so any external references
//                (analytics, history) still resolve.
//   · Permanent delete — drop the rejected_questions row.
//                Question is already gone from quiz_questions
//                (that happened at reject time), so this is
//                purely a recovery-bin housekeeping action.
//
// Soft-rejection happens elsewhere (the preview page); this
// page is the recovery UI, not the rejection UI.
// ============================================================

import type { Metadata } from "next";
import { WbPage, WbStats } from "@/components/admin/workbench";
import {
  selectRejectedQuestions,
  selectRejectedQuestionCount,
} from "@/lib/supabase/queries/quiz/rejected";
import { CLUSTER_BY_DOMAIN, type SATDomain } from "@/lib/question-bank/taxonomy";
import { archivedRejects } from "@/lib/admin/reject-questions";
import ArchivedList from "./ArchivedList";
import RejectedClient from "./RejectedClient";
import { adminPage } from "@/lib/admin/portal/guard";

export const metadata: Metadata = { title: "Rejected questions" };

export default async function RejectedQuestionsPage() {
  await adminPage();
  const [rows, total, archived] = await Promise.all([
    selectRejectedQuestions(200),
    selectRejectedQuestionCount(),
    archivedRejects().catch((err) => {
      console.error("[admin rejected] archived questions did not load", err);
      return null;
    }),
  ]);

  return (
    <WbPage
      title="Rejected questions"
      summary="Questions you rejected. Put one back in the bank, or delete it for good. One that students answered or reported is archived instead, and listed at the end."
    >
      <WbStats
        items={[
          { label: "Rejected", value: total.toLocaleString("en-US") },
          { label: "Shown, newest first", value: Math.min(rows.length, total) },
          ...(archived
            ? [{ label: "Archived instead", value: archived.length.toLocaleString("en-US") }]
            : []),
        ]}
      />
      {/* the area by its name from here: the list of every skill stays on the server */}
      <RejectedClient
        rows={rows.map((r) => ({
          ...r,
          domain: r.domain && (CLUSTER_BY_DOMAIN[r.domain as SATDomain] ?? r.domain),
        }))}
      />
      <ArchivedList rows={archived} />
    </WbPage>
  );
}
