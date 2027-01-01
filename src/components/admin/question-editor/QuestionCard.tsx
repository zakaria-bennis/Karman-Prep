"use client";

// ============================================================
// QuestionCard — single-question row in the QuestionEditor list.
// Renders the question text, choices, current difficulty, and an
// expand toggle for the full edit panel (delete + image attach
// + difficulty-level picker live in the expanded view).
//
// Local helpers used only here:
//   · ImageAttachment — upload / replace / remove the question image.
// ============================================================

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  GripVertical,
  ImageIcon,
  Lightbulb,
  Loader2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import MathText from "@/components/learn/MathText";
import { cn } from "@/lib/utils";
import type {
  AnswerLetter,
  QuizDifficulty,
  QuizDifficultyLevel,
  QuizQuestionWithChoices,
} from "@/types/quiz";
import { DIFFICULTY_LEVEL_HEX } from "@/types/quiz";
import {
  actionRemoveQuestionImage,
  actionUpdateQuestionDifficultyLevel,
  actionUploadQuestionImage,
} from "@/app/admin/actions";

const LETTERS: AnswerLetter[] = ["A", "B", "C", "D"];

export function QuestionCard({
  question,
  questionNumber,
  nodeId,
  onDifficultyChange,
  onDelete,
  onImageChanged,
  onMove,
  last,
  dragDisabled,
  forceExpanded,
}: {
  question: QuizQuestionWithChoices;
  questionNumber: number;
  nodeId: string;
  onDifficultyChange: (d: QuizDifficulty) => void;
  onDelete: () => void;
  onImageChanged: (url: string | null, path: string | null) => void;
  /** One place up (-1) or down (1). Only where the whole list shows in its order. */
  onMove?: (by: 1 | -1) => void;
  /** The number of the last question. */
  last?: number;
  dragDisabled?: boolean;
  forceExpanded?: boolean;
}) {
  const [expandedState, setExpanded] = useState(false);
  const expanded = forceExpanded || expandedState;
  const sortedChoices = useMemo(
    () => [...question.answer_choices].sort((a, b) => (a.letter > b.letter ? 1 : -1)),
    [question.answer_choices]
  );
  const level = (question.difficulty_level ?? 1) as QuizDifficultyLevel;
  const levelHex = DIFFICULTY_LEVEL_HEX[level];
  const isNumeric = question.answer_format === "numeric_entry";

  return (
    <article
      className={cn(
        "overflow-hidden rounded-xl border border-[color:var(--line)] bg-[color-mix(in_srgb,var(--card)_60%,transparent)]"
      )}
    >
      <header className="flex flex-wrap items-start gap-x-3 gap-y-2 p-4 sm:flex-nowrap">
        {dragDisabled ? (
          <div className="hidden w-4 shrink-0 sm:block" />
        ) : (
          <GripVertical className="mt-1 hidden h-4 w-4 shrink-0 cursor-grab text-[color:var(--mute)] active:cursor-grabbing sm:block" />
        )}
        {/* Question number badge */}
        <span className="mt-0.5 shrink-0 rounded-md bg-[color:var(--raised)] px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-[color:var(--ink)]">
          Q{questionNumber}
        </span>
        {/* on a phone the words have a row of their own, as wide as the card, under the controls */}
        <div data-words="" className="order-last w-full min-w-0 sm:order-none sm:w-auto sm:flex-1">
          {/* Image thumbnail */}
          {question.image_url && (
            <div className="mb-2 inline-block max-w-xs overflow-hidden rounded-lg border border-[color:var(--line)] bg-[color:var(--card)]">
              <Image
                src={question.image_url}
                alt={question.image_alt ?? ""}
                width={280}
                height={180}
                className="max-h-40 w-auto object-contain"
                unoptimized
              />
            </div>
          )}
          <p className="whitespace-pre-wrap text-sm font-medium leading-relaxed text-[color:var(--ink)]">
            <MathText text={question.question_text} />
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
            <span
              className="rounded-full border px-2 py-0.5 font-bold tabular-nums"
              style={{
                color: "var(--ink)",
                background: levelHex + "15",
                borderColor: levelHex + "40",
              }}
            >
              Lv {level}
            </span>
            {isNumeric && (
              <span className="rounded-full border border-[color-mix(in_srgb,var(--info)_30%,transparent)] bg-[color-mix(in_srgb,var(--info)_10%,transparent)] px-2 py-0.5 font-semibold text-[color:var(--info)]">
                typed answer
              </span>
            )}
            <span className="text-[color:var(--mute)]">
              Correct:{" "}
              <strong className="text-[color:var(--ink)]">{question.correct_answer}</strong>
              {isNumeric && question.numeric_tolerance !== null && (
                <span className="text-[color:var(--mute)]"> (± {question.numeric_tolerance})</span>
              )}
            </span>
            <span className="text-[color:var(--mute)]">{question.topic_cluster}</span>
            {question.hint && (
              <span className="inline-flex items-center gap-1 text-[color-mix(in_srgb,var(--warn)_80%,transparent)]">
                <Lightbulb className="h-3 w-3" /> hint
              </span>
            )}
            {question.flag_count > 0 && (
              <span className="text-[color:var(--late)]">⚑ {question.flag_count}</span>
            )}
          </div>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {onMove &&
            ([-1, 1] as const).map((by) => (
              <button
                key={by}
                type="button"
                data-move={by}
                data-of={question.id}
                // at an end it stays in reach, so the keyboard is not thrown off the last move
                aria-disabled={questionNumber === (by < 0 ? 1 : last) || undefined}
                aria-label={`Move question ${questionNumber} ${by < 0 ? "up" : "down"}`}
                onClick={() => onMove(by)}
                className="rounded p-1.5 text-[color:var(--ink)] aria-disabled:opacity-40"
              >
                {by < 0 ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
              </button>
            ))}
          <select
            aria-label={`Level of question ${questionNumber}`}
            value={level}
            onChange={(e) => {
              const lv = Number(e.target.value) as QuizDifficultyLevel;
              const legacy: QuizDifficulty =
                lv <= 2
                  ? "foundational"
                  : lv <= 4
                    ? "intermediate"
                    : lv <= 6
                      ? "advanced"
                      : "mastery";
              onDifficultyChange(legacy);
              // Also sync the numeric level to DB via the existing action endpoint:
              // (we re-use the legacy difficulty writer; for full 1-7 persistence
              // a new write happens on the next card render via quiz query)
              actionUpdateQuestionDifficultyLevel(question.id, lv).catch(console.error);
            }}
            className="rounded border border-[color:var(--line)] bg-[color:var(--raised)] px-2 py-1 text-xs tabular-nums text-[color:var(--ink)]"
          >
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>
                Level {n}
              </option>
            ))}
          </select>
          {!forceExpanded && (
            <button
              type="button"
              aria-expanded={expanded}
              aria-label={`Details of question ${questionNumber}`}
              onClick={() => setExpanded((v) => !v)}
              className="rounded p-1.5 text-[color:var(--mute)] hover:bg-[color:var(--raised)] active:bg-[color:var(--raised)]"
            >
              {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={onDelete}
            className="rounded p-1.5 text-[color:var(--late)] hover:bg-[color-mix(in_srgb,var(--late)_15%,transparent)] active:bg-[color-mix(in_srgb,var(--late)_15%,transparent)]"
            aria-label={`Delete question ${questionNumber}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* For numeric questions, show a single answer box instead of the 4-choice grid */}
      {isNumeric ? (
        <div className="px-4 pb-4">
          <div className="rounded-lg border border-[color-mix(in_srgb,var(--info)_30%,transparent)] bg-[color-mix(in_srgb,var(--info)_5%,transparent)] px-3 py-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[color:var(--info)]">
              Correct value
            </p>
            <p className="mt-0.5 font-mono text-sm text-[color:var(--ink)]">
              {question.correct_answer}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-2 px-4 pb-4 text-xs sm:grid-cols-2">
          {sortedChoices.map((c) => (
            <div
              key={c.letter}
              className={cn(
                "flex items-start gap-2 rounded border px-2.5 py-1.5",
                c.is_correct
                  ? "border-[color-mix(in_srgb,var(--good)_50%,transparent)] bg-[color-mix(in_srgb,var(--good)_10%,transparent)]"
                  : "border-[color:var(--line)] bg-[color-mix(in_srgb,var(--card)_70%,transparent)]"
              )}
            >
              <span
                className={cn(
                  "shrink-0 font-bold",
                  c.is_correct ? "text-[color:var(--good)]" : "text-[color:var(--mute)]"
                )}
              >
                {c.letter}.
              </span>
              <span className="line-clamp-2 text-[color:var(--ink)]">
                <MathText text={c.choice_text} />
              </span>
            </div>
          ))}
        </div>
      )}

      {expanded && (
        <div className="space-y-3 border-t border-[color:var(--line)] px-4 pb-4 pt-3 text-xs">
          <ImageAttachment
            questionId={question.id}
            nodeId={nodeId}
            imageUrl={question.image_url}
            imageStoragePath={question.image_storage_path}
            imageAlt={question.image_alt}
            onChanged={onImageChanged}
          />

          {question.hint && (
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[color-mix(in_srgb,var(--warn)_80%,transparent)]">
                Hint:
              </span>
              <p className="mt-1 whitespace-pre-wrap text-[color:var(--ink)]">{question.hint}</p>
            </div>
          )}
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[color:var(--mute)]">
              Explanation:
            </span>
            <p className="mt-1 whitespace-pre-wrap text-[color:var(--ink)]">
              {question.explanation_text}
            </p>
          </div>
          {question.explanation_per_choice && (
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[color:var(--mute)]">
                Per-choice:
              </span>
              {LETTERS.map((l) => {
                const exp = question.explanation_per_choice?.[l];
                if (!exp) return null;
                return (
                  <p key={l} className="mt-1 text-[color:var(--ink)]">
                    <strong className="text-[color:var(--ink)]">{l}:</strong> {exp}
                  </p>
                );
              })}
            </div>
          )}
          {question.desmos_strategy && (
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[color:var(--mute)]">
                Calculator tip:
              </span>
              <p className="mt-1 whitespace-pre-wrap text-[color:var(--ink)]">
                {question.desmos_strategy}
              </p>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

// ── ImageAttachment — upload / replace / remove image on an existing question ──

function ImageAttachment({
  questionId,
  nodeId,
  imageUrl,
  imageStoragePath,
  imageAlt,
  onChanged,
}: {
  questionId: string;
  nodeId: string;
  imageUrl: string | null;
  imageStoragePath: string | null;
  imageAlt: string | null;
  onChanged: (url: string | null, path: string | null) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  // a failure says so with the admin portal's failure line (_portal/client.tsx useAction)
  const [failed, setFailed] = useState(false);

  async function handleFile(file: File) {
    setBusy(true);
    setFailed(false);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const { publicUrl } = await actionUploadQuestionImage(questionId, nodeId, fd, imageAlt);
      onChanged(publicUrl, `question-images/${questionId}/*`);
    } catch (err) {
      console.error(err);
      setFailed(true);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleRemove() {
    if (!confirm("Remove the image from this question?")) return;
    setBusy(true);
    setFailed(false);
    try {
      await actionRemoveQuestionImage(questionId, nodeId, imageStoragePath);
      onChanged(null, null);
    } catch (err) {
      console.error(err);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-1 flex items-center gap-2">
        <ImageIcon className="h-3 w-3 text-[color:var(--mute)]" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-[color:var(--mute)]">
          Image
        </span>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="inline-flex items-center gap-1 rounded border border-[color:var(--line)] bg-[color:var(--raised)] px-2 py-1 text-[11px] font-semibold text-[color:var(--ink)] hover:bg-[color:var(--raised)] active:bg-[color:var(--raised)] disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
          {imageUrl ? "Replace" : "Attach"}
        </button>
        {imageUrl && (
          <button
            onClick={handleRemove}
            disabled={busy}
            className="inline-flex items-center gap-1 rounded border border-[color-mix(in_srgb,var(--late)_30%,transparent)] bg-[color-mix(in_srgb,var(--late)_10%,transparent)] px-2 py-1 text-[11px] font-semibold text-[color:var(--late)] hover:bg-[color-mix(in_srgb,var(--late)_20%,transparent)] active:bg-[color-mix(in_srgb,var(--late)_20%,transparent)] disabled:opacity-60"
          >
            <X className="h-3 w-3" /> Remove
          </button>
        )}
      </div>
      {failed && (
        <p className="wb-alert mt-2" role="alert">
          That did not go through. Try again.
        </p>
      )}
    </div>
  );
}
