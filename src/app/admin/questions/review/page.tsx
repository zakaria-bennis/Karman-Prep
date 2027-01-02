// ============================================================
// /admin/questions/review — triage page for PDF-imported
// questions. Two tabs:
//
//   · Flagged — import_status = 'needs_review' rows. Admin can
//     Accept (optionally assigning a curriculum node), Reject
//     (DELETE), or open the source PDF location for context.
//
//   · Bank — node_id IS NULL, import_status = 'ok' rows. The
//     PDF-routine-imported questions waiting to be routed into
//     a specific Learn node before they go live for students.
//
// Filters: flag_type · domain · source_pdf  (Flagged tab only).
// ============================================================

import type { Metadata } from "next";
import Link from "next/link";
import { WbPage, WbStats } from "@/components/admin/workbench";
import {
  countBankQuestions,
  countNeedingReview,
  selectQuestionsNeedingReview,
  selectNeedsReviewSourcePdfs,
  selectBankQuestions,
} from "@/lib/supabase/queries/quiz";
import { skillNames } from "@/lib/supabase/queries/quiz/question-pages";
import { selectRejectedQuestionCount } from "@/lib/supabase/queries/quiz/rejected";
import { pageNumber } from "@/lib/admin/question-list";
import { Pager } from "../Pager";
import ReviewClient from "./ReviewClient";
import { adminPage } from "@/lib/admin/portal/guard";

export const metadata: Metadata = { title: "Question review" };

interface PageProps {
  searchParams: Promise<{
    tab?: string;
    flag_type?: string;
    domain?: string;
    source_pdf?: string;
    page?: string;
  }>;
}

export default async function QuestionReviewPage({ searchParams }: PageProps) {
  await adminPage();
  const params = await searchParams;
  const activeTab: "flagged" | "bank" = params.tab === "bank" ? "bank" : "flagged";

  const flag_type =
    params.flag_type === "skip" || params.flag_type === "partial_emit"
      ? params.flag_type
      : undefined;

  const page = pageNumber(params.page);
  const [questions, sourcePdfs, rejected, flagged, bank, skip, partial_emit] = await Promise.all([
    // only the open tab's questions, a page of them
    activeTab === "bank"
      ? selectBankQuestions(page)
      : selectQuestionsNeedingReview(
          {
            flag_type,
            domain: params.domain || undefined,
            source_pdf: params.source_pdf || undefined,
          },
          page
        ),
    selectNeedsReviewSourcePdfs(),
    selectRejectedQuestionCount(),
    countNeedingReview(),
    countBankQuestions(),
    countNeedingReview({ flag_type: "skip" }),
    countNeedingReview({ flag_type: "partial_emit" }),
  ]);
  const skills = await skillNames(questions.rows.map((q) => q.id));
  const counts = { flagged, bank, skip, partial_emit };
  const hrefOf = (to: number) => {
    const q = new URLSearchParams();
    for (const key of ["tab", "flag_type", "domain", "source_pdf"] as const)
      if (params[key]) q.set(key, params[key]);
    q.set("page", String(to));
    return `/admin/questions/review?${q}`;
  };
  const pager = (
    <Pager page={questions.page} pages={questions.pages} total={questions.total} href={hrefOf} />
  );

  return (
    <WbPage
      title="Question review"
      summary="Decide on imported questions. Flagged ones need a yes or no. The rest are in the bank. Students get one in practice once it is published, by its skill, with a lesson or without. No student gets one that is not published yet, such as one from a pasted file. Generated questions are in Review, not here."
      actions={
        <>
          <Link className="wb-btn" href="/admin/questions/rejected">
            Rejected ({rejected.toLocaleString("en-US")})
          </Link>
        </>
      }
    >
      <WbStats
        items={[
          // imported, accepted, and in no lesson of the map, published or not: archived, flagged and lesson questions
          // are not in it, nor the ones held for an exam, nor the generated ones
          { label: "In the bank, in no lesson", value: counts.bank },
          { label: "Flagged", value: counts.flagged },
          // the three kinds of flag, which add up to Flagged: most were held by the import, with no kind given
          {
            label: "Held at import",
            value: counts.flagged - counts.partial_emit - counts.skip,
          },
          { label: "Needs a look", value: counts.partial_emit },
          { label: "No right answer", value: counts.skip },
        ]}
      />

      {pager}
      <ReviewClient
        // another tab, filter or page starts with nothing ticked: a bulk reject deletes, and must never
        // take a question that is not on the screen
        key={hrefOf(questions.page)}
        activeTab={activeTab}
        questions={questions.rows.map((q) => ({ ...q, skill: skills.get(q.id) ?? null }))}
        sourcePdfs={sourcePdfs}
        counts={counts}
        activeFilters={{
          flag_type,
          domain: params.domain || undefined,
          source_pdf: params.source_pdf || undefined,
        }}
      />
      {pager}
    </WbPage>
  );
}
