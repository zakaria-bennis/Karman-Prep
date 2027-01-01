import type { SourceLineage } from "@/lib/source-lineage/types";
import type { QuizQuestionWithChoices } from "@/types/quiz";

export type PreviewQuestionWithLineage = QuizQuestionWithChoices & {
  sourceLineage: SourceLineage | null;
  /** The skill practice goes by, by its name (question_skills72): none yet, null. */
  skill?: string | null;
  /** When it was archived: no student gets it, and every past quiz still shows it. */
  archived_at?: string | null;
};
