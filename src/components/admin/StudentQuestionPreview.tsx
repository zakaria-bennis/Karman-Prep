"use client";

// ============================================================
// StudentQuestionPreview: a window over the page with the question
// drawn by the quiz's own parts (bank/AsStudent.tsx), its right
// answer marked. Read only: nothing is answered or recorded.
//
// Mounted via a "Preview" button on:
//   · /admin/questions/review (Flagged + Bank tabs)
// ============================================================

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { MissingFigure } from "@/app/admin/bank/MissingFigure";
import { holdSheet } from "@/app/admin/_portal/hold";
import op from "@/app/admin/_portal/opens.module.css";
import { toStudentQuizQuestion, toStudentQuizReview } from "@/lib/student-quiz-payload";

// the quiz's own parts are a lot of code, so they come when the window opens (as in bank/QuestionHere.tsx)
const Wait = () => <div className={op.wait} role="status" aria-label="Loading" />;
const AsStudent = dynamic(() => import("@/app/admin/bank/AsStudent"), { loading: Wait });

interface Props {
  question: QuizQuestionWithChoices;
  onClose: () => void;
}

export default function StudentQuestionPreview({ question, onClose }: Props) {
  // Esc to close.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // In the portal's own root, not where it is drawn: the page's glass has a backdrop-filter, and "fixed" inside one
  // is fixed to that glass. It lay over the whole list (25,000 px), its window far below the screen.
  const [root, setRoot] = useState<Element | null>(null);
  useEffect(() => setRoot(document.querySelector("[data-admin-root]") ?? document.body), []);
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => (root && sheet.current ? holdSheet(sheet.current) : undefined), [root]);

  const student = toStudentQuizQuestion(question);

  if (!root) return null;
  return createPortal(
    <div
      ref={sheet}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[color-mix(in_srgb,var(--sunk)_70%,transparent)] p-6 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Student preview"
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[color-mix(in_srgb,var(--ink)_10%,transparent)] bg-[color:var(--card)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header ─────────────────────────────────────── */}
        <div className="flex shrink-0 items-center justify-between border-b border-[color-mix(in_srgb,var(--ink)_10%,transparent)] bg-[color-mix(in_srgb,var(--card)_3%,transparent)] px-6 py-3">
          <div className="flex items-center gap-3 text-xs">
            <span className="font-semibold text-[color:var(--ink)]">Student preview</span>
            <span className="text-[color:var(--mute)]">·</span>
            <span className="text-[color:var(--mute)]">
              {question.subject === "math" ? "Math" : "Reading & Writing"}
            </span>
            {question.skill && (
              <>
                <span className="text-[color:var(--mute)]">·</span>
                <span className="text-[color:var(--mute)]">{question.skill}</span>
              </>
            )}
            <span className="text-[color:var(--mute)]">·</span>
            <span className="text-[color:var(--mute)]">level {question.difficulty_level}</span>
          </div>
          <button
            onClick={onClose}
            className="text-[color:var(--mute)] transition-colors hover:text-[color:var(--ink)] active:text-[color:var(--ink)]"
            aria-label="Close preview"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ── Body ───────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl p-4 sm:p-6">
            <MissingFigure q={student} />
            {/* the quiz's own parts, so a table, a chart or a drawn answer shows here as it does there */}
            <AsStudent
              question={student}
              review={toStudentQuizReview(question, true, question.correct_answer)}
            />
          </div>
        </div>

        {/* ── Footer hint ────────────────────────────────── */}
        <div className="shrink-0 border-t border-[color-mix(in_srgb,var(--ink)_10%,transparent)] bg-[color-mix(in_srgb,var(--card)_2%,transparent)] px-6 py-2 text-[11px] text-[color:var(--mute)]">
          You see the right answer in green. Students do not, until they submit.
        </div>
      </div>
    </div>,
    root
  );
}
