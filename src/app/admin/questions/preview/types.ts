import type { SourceLineage } from "@/lib/source-lineage/types";
import type { QuizQuestionWithChoices } from "@/types/quiz";

export type PreviewQuestionWithLineage = QuizQuestionWithChoices & {
  sourceLineage: SourceLineage | null;
  /** When it was archived: no student gets it, and every past quiz still shows it. */
  archived_at?: string | null;
};
