"use client";

import { useEffect, useState } from "react";
import type { StudentQuizQuestion } from "@/types/quiz";
import CatalogQuestion from "./CatalogQuestion";

/** Browsing the admitted pool never starts a session or reveals an answer key. `questions` are by
 *  position and may have gaps (positions not fetched yet): `total` is the pool's size, and `onNeed`
 *  asks for a position that is shown, or about to be, before it has arrived. `open` is how many may be
 *  browsed when that is not all of them. */
export default function CatalogPoolPreview({
  questions,
  total = questions.length,
  open = total,
  onReload,
  navigation,
  onNeed,
  loadFailed = false,
}: {
  questions: readonly (StudentQuizQuestion | undefined)[];
  total?: number;
  open?: number;
  onReload: () => void;
  navigation?: { index: number; onChange: (index: number) => void };
  onNeed?: (index: number) => void;
  loadFailed?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const last = Math.min(total, open) - 1;
  const current = Math.max(0, Math.min(navigation?.index ?? index, last));
  const shown = questions[current];
  const following = current < last ? questions[current + 1] : null;
  // the shown position, then the next one (so Next shows at once), when either is still missing
  useEffect(() => {
    if (!total || !onNeed || loadFailed) return;
    if (!shown) onNeed(current);
    else if (following === undefined) onNeed(current + 1);
  }, [total, onNeed, loadFailed, shown, following, current]);
  if (!total) {
    return (
      <div className="mt-6 space-y-3 text-sm text-taupe">
        <p>No reviewed questions are available here right now. Try another skill or reload.</p>
        <button type="button" onClick={onReload} className="min-h-11 underline underline-offset-4">
          Reload questions
        </button>
      </div>
    );
  }
  const changeIndex = navigation?.onChange ?? setIndex;
  return (
    <section aria-label="Available questions" className="mt-8 min-w-0 border-t border-bronze pt-6">
      <p className="mb-3 text-sm text-taupe">
        {total} reviewed {total === 1 ? "question" : "questions"} available
      </p>
      <p className="mb-6 text-sm text-taupe">
        Browse a preview below. Choose Start practice to answer questions and save your work.
      </p>
      <div aria-live="polite" className="mb-4 text-sm font-semibold">
        Question preview
      </div>
      {shown ? (
        <CatalogQuestion question={shown} answer="" disabled onAnswer={() => {}} />
      ) : loadFailed ? (
        <div className="space-y-3 text-sm text-taupe">
          <p>This preview could not be loaded.</p>
          <button
            type="button"
            onClick={onReload}
            className="min-h-11 underline underline-offset-4"
          >
            Reload questions
          </button>
        </div>
      ) : (
        <p className="text-sm text-taupe" role="status">
          Loading preview…
        </p>
      )}
      {last > 0 && (
        <nav aria-label="Question previews" className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={current === 0}
            onClick={() => changeIndex(current - 1)}
            className="min-h-11 rounded-xl border border-bronze px-4 py-2 disabled:opacity-40"
          >
            Previous preview
          </button>
          <button
            type="button"
            disabled={current === last}
            onClick={() => changeIndex(current + 1)}
            className="min-h-11 rounded-xl border border-bronze px-4 py-2 disabled:opacity-40"
          >
            Next preview
          </button>
        </nav>
      )}
    </section>
  );
}
