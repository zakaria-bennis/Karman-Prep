import "server-only";
/*
 * The question behind an answer a student doubted, with its choices in the order that student had, so the "B"
 * they ask about is the "B" the founder reads. Reading only.
 */
import { reviewForDisplay, shuffleQuestion, type LetterMap } from "@/lib/quiz/shuffle";
import { remixReview } from "@/lib/remix/review";
import { remixStore } from "@/lib/remix/store";
import { loadAsStudent, type Shown } from "./as-student";
import { adb } from "./db";

/** Null when the report or its question is gone or could not be read. */
export async function doubtShown(
  reportId: string
): Promise<{ shown: Shown; map: LetterMap | null } | null> {
  const { data, error } = await adb()
    .from("ai_answer_reports")
    .select("question_id, remix_id, seed")
    .eq("id", reportId)
    .maybeSingle();
  if (error || !data) return null;
  const r = data as { question_id: string; remix_id: string | null; seed: string | null };
  const plain = r.remix_id ? await remixShown(r.remix_id) : await loadAsStudent(r.question_id);
  if (!plain) return null;
  const { question, map } = shuffleQuestion(plain.question, r.seed ?? undefined);
  return { shown: { question, review: reviewForDisplay(plain.review, map) }, map };
}

async function remixShown(id: string): Promise<Shown | null> {
  const remix = await remixStore()
    .read(id)
    .catch(() => null);
  return remix && { question: remix.question, review: remixReview(remix, remix.answer, true) };
}
