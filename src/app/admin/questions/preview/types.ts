import type { SourceLineage } from "@/lib/source-lineage/types";
import type { BankQuestion } from "@/lib/supabase/queries/quiz/question-pages";

export type PreviewQuestionWithLineage = BankQuestion & {
  sourceLineage: SourceLineage | null;
  /** The skill practice goes by, by its name (question_skills72): none yet, null. */
  skill?: string | null;
};
