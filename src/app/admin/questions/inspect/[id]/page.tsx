// ============================================================
// /admin/questions/inspect/[id] — per-question deep view.
//
// Left column: student-style render of the question (mirrors what
// a quiz-taker would see).
// Right column: every finding for this row, grouped by severity,
// with the LLM grader's reasoning when available.
//
// Above: source PDF + page + status + actions (accept-live,
// mark-needs-review, mark-finding-resolved).
//
// Data: selectQuestionForInspection() pulls one quiz_question row
// + answer_choices + all unresolved findings.
// ============================================================

import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Microscope } from "lucide-react";
import { selectQuestionForInspection } from "@/lib/supabase/queries/quiz/findings";
import { selectQuestionHistory } from "@/lib/supabase/queries/quiz/history";
import { skillNames } from "@/lib/supabase/queries/quiz/question-pages";
import { selectSourceLineageForQuestion } from "@/lib/supabase/queries/quiz/source-lineage";
import InspectorDetailClient from "./InspectorDetailClient";
import { adminPage } from "@/lib/admin/portal/guard";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = { title: "Inspector question" };

export default async function InspectorDetailPage({ params }: PageProps) {
  await adminPage();
  const { id } = await params;
  const data = await selectQuestionForInspection(id);
  if (!data) notFound();

  const { question, findings } = data;
  const [history, sourceLineage, skills] = await Promise.all([
    selectQuestionHistory(id, 25),
    selectSourceLineageForQuestion(id),
    skillNames([id]),
  ]);
  return (
    <div className="mx-auto max-w-7xl px-5 py-8">
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-[color:var(--ink)]">
          <Microscope className="h-5 w-5 text-[color:var(--accent-text)]" /> One question
        </h1>
        <p className="mt-1.5 text-sm text-[color:var(--mute)]">
          {question.source_pdf ?? "No file"} · page {question.source_page ?? "?"} ·{" "}
          {question.domain ?? "No topic"} · {skills.get(id) ?? "no skill"} · {findings.length} open
          problem{findings.length === 1 ? "" : "s"} · {history.length} previous edit
          {history.length === 1 ? "" : "s"}
        </p>
      </div>

      <InspectorDetailClient
        question={question}
        findings={findings}
        history={history}
        sourceLineage={sourceLineage}
      />
    </div>
  );
}
