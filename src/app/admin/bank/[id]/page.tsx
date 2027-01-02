// /admin/bank/[id]: one question exactly as a student sees it (the real quiz screen), with its facts,
// its import-team flags and a way to flag it. Read only: nothing here changes the question.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FLAG_REASONS, flagReasonLabel, listQuestionFlags } from "@/lib/admin/bank";
import { adb } from "@/lib/admin/portal/db";
import { reachOf } from "@/lib/admin/reach";
import { adminPage } from "@/lib/admin/portal/guard";
import { loadExamQuestions } from "@/lib/exams/questions";
import { skillNames } from "@/lib/supabase/queries/quiz/question-pages";
import QuestionPreview from "./QuestionPreview";

export const metadata: Metadata = { title: "Question" };
export const dynamic = "force-dynamic";

export default async function QuestionPage({ params }: { params: Promise<{ id: string }> }) {
  await adminPage();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [found, flags, skills, row] = await Promise.all([
    loadExamQuestions([id], { gate: false }).catch(() => new Map()),
    listQuestionFlags(id).catch(() => []),
    skillNames([id]).catch(() => null),
    adb()
      .from("quiz_questions")
      .select("origin, is_live, pool, difficulty_level, archived_at, servable, publish_status")
      .eq("id", id)
      .maybeSingle(),
  ]);
  const f = found.get(id);
  if (!f || !row.data) notFound();
  const { student, answer, review } = f.snapshot;
  const r = row.data as {
    origin: string;
    is_live: boolean;
    pool: string;
    difficulty_level: number | null;
    archived_at: string | null;
    servable: boolean;
    publish_status: string;
  };
  return (
    <QuestionPreview
      question={student}
      review={{
        correct_answer: answer.correctAnswer,
        numeric_tolerance: answer.numericTolerance,
        explanation_text: review.explanation_text,
        explanation_per_choice: review.explanation_per_choice,
        desmos_strategy: review.desmos_strategy,
        isCorrect: true,
        studentAnswer: answer.correctAnswer,
      }}
      facts={[
        skills ? (skills.get(id) ?? "No skill") : "The skill did not load",
        r.difficulty_level ? `Level ${r.difficulty_level}` : "No level",
        r.origin === "generated" ? "Generated" : "Real",
        reachOf(r),
      ]}
      flags={flags
        .filter((fl) => fl.status === "open")
        .map((fl) => ({ id: fl.id, label: flagReasonLabel(fl.reason), note: fl.note }))}
      reasons={FLAG_REASONS}
    />
  );
}
