// ============================================================
// Karman — Quiz & Lesson System Types
// Mirrors migration 002_lesson_quiz.sql.
// ============================================================

import type { Subject } from "@/data/curriculum";
import type { QuestionTableData } from "@/types/question-table";

export type QuizDifficulty = "foundational" | "intermediate" | "advanced" | "mastery";
/** Numeric 1 (easiest) through 7 (hardest) — new source of truth for adaptive algorithm. */
export type QuizDifficultyLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type QuizAnswerFormat = "multiple_choice" | "numeric_entry";
export type QuizQuestionType =
  | "multiple_choice"
  | "evidence_based"
  | "math_computation"
  | "math_word_problem";
export type ConfidenceBand = "struggling" | "developing" | "proficient" | "mastered";
export type AnswerLetter = "A" | "B" | "C" | "D";
export type OverrideStatus =
  | "locked"
  | "unlocked"
  | "in_progress"
  | "partially_complete"
  | "mastered";

// ── Database row shapes ──────────────────────────────────────

export interface AnswerChoice {
  id: string;
  question_id: string;
  letter: AnswerLetter;
  choice_text: string;
  /** A source-faithful native table belonging to this answer letter only. */
  choice_table_data?: QuestionTableData | null;
  /** answer_choices.choice_figure_spec: this choice's own FigureSpec, or an ordered list of
   *  them, unvalidated as stored (parse with parseFigureSpecs). */
  choice_figure_spec?: unknown;
  is_correct: boolean;
}

export type ImportStatus = "ok" | "needs_review";
export type ImportFlagType = "skip" | "partial_emit";
export type AnswerSource = "extracted" | "inferred" | "hand_corrected";

/** Per-question multi-vote grader output (migration 20260523090000).
 *  Lives in quiz_questions.grader_votes as JSONB. */
export type GraderVerdict =
  | "verified"
  | "verified_pro"
  | "verified_opus"
  | "likely_wrong"
  | "pass1_split"
  | "pass1_disagree"
  | "pass2_disagree"
  | "uncertain_parse"
  | "error";

export interface GraderVotes {
  graded_at: string;
  stored_answer: string | null;
  verdict: GraderVerdict;
  /**
   * Per-voter answers. The key names changed when the v2 typed
   * verifier (verify-answers.mjs, Phase 6) replaced the v1
   * multi-vote-grader.mjs (removed in PR #189):
   *
   *   v1 keys: flash, deepseek, llama
   *   v2 keys: gemini, deepseek, groq
   *
   * Both sets are allowed here so historical rows still type-check
   * and the GraderVotesBadge can read whichever one is populated.
   * The model behind "Flash" is still Gemini 2.5 Flash; "Llama" is
   * still Llama 3.3 70B (now via OpenRouter — PR #186).
   */
  pass1: {
    // v1 keys
    flash?: string | null;
    llama?: string | null;
    // v2 keys (Phase 6)
    gemini?: string | null;
    groq?: string | null;
    // Shared between schemas
    deepseek?: string | null;
    consensus?: "unanimous" | "majority" | "split" | string | null;
    majority?: string | null;
    total_valid?: number;
  };
  pass2_pro?: string;
  pass3_opus?: string;
  /**
   * Phase 6 verdict envelope mirrored from grader_runs. Always
   * present on rows written by verify-answers.mjs; absent on
   * legacy v1 rows.
   */
  phase6?: {
    verifier_status: string;
    dispute_category: string;
    escalation_path: string;
    reason: string;
    suggested_verified_answer: string | null;
  };
  stored_source?: string;
}

export interface QuizQuestion {
  id: string;
  /** Curriculum node this question is tied to. NULL for PDF-imported
   *  questions that live in the bank until an admin routes them via
   *  the Question Review UI. */
  node_id: string | null;
  question_text: string;
  question_type: QuizQuestionType;
  difficulty: QuizDifficulty; // legacy — kept for back-compat display
  difficulty_level: QuizDifficultyLevel; // 1–7 — the new source of truth
  answer_format: QuizAnswerFormat; // 'multiple_choice' or 'numeric_entry'
  correct_answer: string; // letter A/B/C/D (MC) OR numeric string (numeric_entry)
  numeric_tolerance: number | null; // ± range for numeric answers; null = exact match
  /** Server-only, hydrated from source-bound reviewed key evidence; never an input from students. */
  reviewed_numeric_answers?: string[];
  explanation_text: string;
  explanation_per_choice: Partial<Record<AnswerLetter, string>> | null;
  hint: string | null; // shown to students while answering (optional)
  image_url: string | null; // optional graph / table / figure shown above the question
  image_storage_path: string | null; // object key inside the 'question-images' bucket
  image_alt: string | null; // alt text for accessibility
  subject: Subject;
  topic_cluster: string;
  desmos_strategy: string | null;
  display_order: number;
  created_at: string;
  updated_at: string;
  is_flagged: boolean;
  flag_count: number;

  // ── Ingestion fields (migration 020) ───────────────────────
  /** Italic source attribution shown above literature passages. */
  passage_intro: string | null;
  /** Single-passage R&W content. */
  passage: string | null;
  /** First passage for cross-text-connection (paired) questions. */
  passage_a: string | null;
  /** Second passage for cross-text-connection (paired) questions. */
  passage_b: string | null;
  /** One of the 8 SAT domain slugs (see lib/question-bank/taxonomy.ts). */
  domain: string | null;
  /** One of the 72 SAT concept slugs (see lib/question-bank/taxonomy.ts). */
  concept_slug: string | null;
  /** Whether the answer was extracted from the key, inferred, or hand-corrected. */
  answer_source: AnswerSource | null;
  /** Filename of the source PDF (e.g., "official-sat-practice-test-1.pdf"). */
  source_pdf: string | null;
  source_page: number | null;
  /** Phase 3 source-lineage cache. Source of truth remains source_assets. */
  question_bbox: Record<string, number> | null;
  question_bbox_confidence: number | null;
  question_bbox_source_asset_id: string | null;
  source_assets_processed_at: string | null;
  source_assets_processed_status: string | null;
  /** SHA-1 of normalized question_text + choices — the dedupe key. */
  content_hash: string | null;
  /** "needs_review" hides the question from students until accepted in /admin/questions/review. */
  import_status: ImportStatus | null;
  import_flag_type: ImportFlagType | null;
  import_flag_reason: string | null;
  /** Latest multi-vote grader verdict + per-LLM answers. Written by
   *  scripts/question-audit/multi-vote-grader.mjs. Shape:
   *  { graded_at, stored_answer, verdict, pass1: { flash, deepseek, llama, ... },
   *    pass2_pro?, pass3_opus? }
   *  See migration 20260523090000_quiz_questions_grader_votes.sql. */
  grader_votes: GraderVotes | null;
  /** Generated column on quiz_questions (see
   *  supabase/migrations/20260518004500_quiz_questions_live_view.sql).
   *  TRUE iff import_status IS NULL OR import_status = 'ok'. */
  is_live: boolean | null;
  /** Where the figure comes from:
   *  - 'image' (raster crop in image_url; legacy + un-classified figures)
   *  - 'table' (structured data in figure_table_data; renders as native HTML) — Phase 4a
   *  - 'chart' (structured data in figure_chart_data; renders as SVG) — Phase 4d
   *  - 'svg'   (reserved for Phase 4c primitive geometry shapes)
   *  - 'graph' | 'geometric' | '3d_shape' | 'other' (Phase 9A — classified
   *    by the figure-structure pass; renders screenshot until 9B-9E ship
   *    their structured renderers)
   *  - null    (no figure) */
  figure_kind:
    | "image"
    | "table"
    | "chart"
    | "svg"
    | "graph"
    | "geometric"
    | "3d_shape"
    | "other"
    | null;
  /** Phase 4a — structured table data when figure_kind='table'.
   *  See src/components/learn/QuestionTable.tsx for the shape. */
  figure_table_data: import("./question-table").QuestionTableData | null;
  /** Phase 4d — structured chart data when figure_kind='chart'.
   *  See src/types/chart.ts ChartFigure for the full shape. */
  figure_chart_data: import("./chart").ChartFigure | null;
  /** Phase 9D — structured 2D-geometry data. Rendered to students
   *  (GeometryFigure) only when figure_kind='geometric', i.e. after the
   *  Stage-6.6 gate confirmed the SVG render matches the screenshot. */
  figure_geometry_data: import("@/lib/figures/geometry-svg").GeometryFigureData | null;
  /** A founder-approved, hand-drawn figure SVG (figure_kind='image', no image_url),
   *  inlined through sanitizeThemedSvg and checked by the importer. Optional so rows and fixtures without it stay valid. */
  figure_svg?: string | null;
  /** quiz_questions.figure_spec: the figure as a FigureSpec (src/lib/figures/engine/spec.ts),
   *  or an ordered list of them when the question prints several figures (drawn stacked),
   *  unvalidated as stored. When set it is drawn instead of every field above. */
  figure_spec?: unknown;
  /** quiz_questions.explanation_figure: the figure shown with the explanation, in figure_spec's
   *  own format (one FigureSpec or an ordered list), unvalidated as stored. A student gets it
   *  only with the review, never before answering. */
  explanation_figure?: unknown;
  /** quiz_questions.explanation_parts: the explanation in parts (src/lib/explanations/schema.ts),
   *  unvalidated as stored. Without it the screen lays out explanation_text by itself. A student
   *  gets it only with the review, never before answering. */
  explanation_parts?: unknown;
}

/** Admin-supplied overrides for a node's textbook + video.
 *  When present, overrides the defaults defined in curriculum.ts.
 *  Sourced from the generated DB schema. */
export type NodeContent =
  import("@/types/supabase").Database["public"]["Tables"]["node_content"]["Row"];

export interface QuizQuestionWithChoices extends QuizQuestion {
  answer_choices: AnswerChoice[];
}

/** Explicit student payload: answer keys and explanations arrive after a saved response. */
export type StudentQuizQuestion = Pick<
  QuizQuestion,
  | "id"
  | "node_id"
  | "question_text"
  | "question_type"
  | "difficulty"
  | "difficulty_level"
  | "answer_format"
  | "hint"
  | "image_url"
  | "image_alt"
  | "subject"
  | "topic_cluster"
  | "display_order"
  | "passage_intro"
  | "passage"
  | "passage_a"
  | "passage_b"
  | "figure_kind"
  | "figure_table_data"
  | "figure_chart_data"
  | "figure_geometry_data"
  | "figure_svg"
  | "figure_spec"
> & {
  reviewed_passage?: import("@/lib/question-bank/reviewed-passage").ReviewedPassageDisplay;
  answer_choices: Pick<
    AnswerChoice,
    "id" | "question_id" | "letter" | "choice_text" | "choice_table_data" | "choice_figure_spec"
  >[];
};

export type StudentQuizReview = Pick<
  QuizQuestion,
  | "correct_answer"
  | "numeric_tolerance"
  | "explanation_text"
  | "explanation_per_choice"
  | "desmos_strategy"
  | "explanation_figure"
  | "explanation_parts"
> & {
  isCorrect: boolean;
  studentAnswer: string;
  /** Points the server awarded for this answer (instant modes only; 0 when none or repeated). */
  points?: 0 | 10 | 15;
};

export interface AdaptiveStep {
  question_id: string;
  difficulty: QuizDifficulty;
  was_correct: boolean;
}

export interface QuizAttempt {
  id: string;
  student_id: string;
  node_id: string;
  attempt_number: number;
  score: number | null;
  questions_answered: number;
  questions_correct: number;
  confidence_band: ConfidenceBand | null;
  started_at: string;
  completed_at: string | null;
  adaptive_path: AdaptiveStep[];
}

export interface QuestionResponse {
  id: string;
  attempt_id: string;
  question_id: string;
  student_answer: string;
  is_correct: boolean;
  difficulty_at_time: QuizDifficulty;
  response_time_seconds: number;
  flagged: boolean;
  flag_note: string | null;
  answered_at: string;
}

export interface FlaggedQuestion {
  id: string;
  question_id: string;
  student_id: string;
  node_id: string;
  flag_note: string | null;
  created_at: string;
  resolved: boolean;
  resolved_by: string | null;
  resolved_at: string | null;
}

export interface TutorNodeOverride {
  id: string;
  tutor_id: string;
  student_id: string;
  node_id: string;
  override_status: OverrideStatus;
  locked_pathway: boolean;
  reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface TutorCheckpointAssignment {
  id: string;
  tutor_id: string;
  student_id: string;
  checkpoint_id: string; // e.g. "reading:1"
  assigned_at: string;
  reason: string | null;
  cooldown_override: boolean;
}

// ── Runtime helpers ─────────────────────────────────────────

export const DIFFICULTY_ORDER: QuizDifficulty[] = [
  "foundational",
  "intermediate",
  "advanced",
  "mastery",
];

export const DIFFICULTY_COLORS: Record<
  QuizDifficulty,
  { bg: string; text: string; border: string; hex: string }
> = {
  foundational: {
    bg: "bg-success/10 dark:bg-success/30",
    text: "text-success dark:text-success-bright",
    border: "border-success/40 dark:border-success/40",
    hex: "#8BA86A",
  },
  intermediate: {
    bg: "bg-warning/10 dark:bg-warning/30",
    text: "text-warning dark:text-warning-bright",
    border: "border-warning/40 dark:border-warning/40",
    hex: "#E0A24A",
  },
  advanced: {
    bg: "bg-warning/10 dark:bg-warning/30",
    text: "text-warning dark:text-warning-bright",
    border: "border-warning/40 dark:border-warning/40",
    hex: "#E0A24A",
  },
  mastery: {
    bg: "bg-error/10 dark:bg-error/30",
    text: "text-error dark:text-error-bright",
    border: "border-error/40 dark:border-error/40",
    hex: "#B83A5C",
  },
};

export const CONFIDENCE_COLORS: Record<
  ConfidenceBand,
  { bg: string; text: string; hex: string; label: string }
> = {
  struggling: {
    bg: "bg-error/10 dark:bg-error/30",
    text: "text-error dark:text-error-bright",
    hex: "#D84F73",
    label: "Struggling",
  },
  developing: {
    bg: "bg-warning/10 dark:bg-warning/30",
    text: "text-warning dark:text-warning-bright",
    hex: "#C8AB6A",
    label: "Developing",
  },
  proficient: {
    bg: "bg-success/10 dark:bg-success/30",
    text: "text-success dark:text-success-bright",
    hex: "#8BA86A",
    label: "Proficient",
  },
  mastered: {
    bg: "bg-success/10 dark:bg-success/30",
    text: "text-success dark:text-success-bright",
    hex: "#2FA8FF",
    label: "Mastered",
  },
};

/** Given a 0-100 score, return the confidence band classification. */
export function getConfidenceBand(score: number): ConfidenceBand {
  if (score < 40) return "struggling";
  if (score < 65) return "developing";
  if (score < 80) return "proficient";
  return "mastered";
}

/** Given current difficulty and whether the last answer was correct, return the next difficulty. */
export function stepDifficulty(current: QuizDifficulty, wasCorrect: boolean): QuizDifficulty {
  const idx = DIFFICULTY_ORDER.indexOf(current);
  if (wasCorrect) return DIFFICULTY_ORDER[Math.min(idx + 1, DIFFICULTY_ORDER.length - 1)];
  return DIFFICULTY_ORDER[Math.max(idx - 1, 0)];
}

// ── 1–7 difficulty system ────────────────────────────────────

export const DIFFICULTY_LEVEL_LABELS: Record<QuizDifficultyLevel, string> = {
  1: "Very easy",
  2: "Easy",
  3: "Medium-easy",
  4: "Medium",
  5: "Medium-hard",
  6: "Hard",
  7: "Very hard",
};

/** Color for each 1-7 level — gradient from green (easy) to deep rose (hard). */
export const DIFFICULTY_LEVEL_HEX: Record<QuizDifficultyLevel, string> = {
  1: "#8BA86A", // emerald
  2: "#8BA86A", // green
  3: "#8BA86A", // lime
  4: "#C8AB6A", // yellow
  5: "#E0A24A", // orange
  6: "#D84F73", // red
  7: "#B83A5C", // rose-700
};

export function stepDifficultyLevel(
  current: QuizDifficultyLevel,
  wasCorrect: boolean
): QuizDifficultyLevel {
  const next = wasCorrect ? current + 1 : current - 1;
  return Math.max(1, Math.min(7, next)) as QuizDifficultyLevel;
}

/** Map the legacy 4-level enum to a 1-7 integer. */
export function legacyDifficultyToLevel(d: QuizDifficulty): QuizDifficultyLevel {
  switch (d) {
    case "foundational":
      return 2;
    case "intermediate":
      return 4;
    case "advanced":
      return 5;
    case "mastery":
      return 6;
  }
}

/** Inverse mapping so legacy code paths still read the old enum. */
export function levelToLegacyDifficulty(level: QuizDifficultyLevel): QuizDifficulty {
  if (level <= 2) return "foundational";
  if (level <= 4) return "intermediate";
  if (level <= 6) return "advanced";
  return "mastery";
}
