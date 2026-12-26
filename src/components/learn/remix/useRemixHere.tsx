"use client";
// The remix inside a quiz: its button goes under a missed question's explanation, and the new question takes
// the quiz's place while it is open. The quiz keeps what it knows, so leaving the new question lands back on
// the same explanation.
import { useState, type ReactNode } from "react";
import { actionOpenRemix } from "@/app/learn/remix-actions";
import type { RemixToPlay } from "@/lib/remix/remix";
import { remixFailed } from "./remix-ask";
import { RemixButton } from "./RemixButton";
import { RemixPlay } from "./RemixPlay";
import { useRemixOn } from "./remix-on";

export function useRemixHere(runId: string): {
  /** The new question, while it is open: shown in place of the quiz. */
  open: ReactNode | null;
  /** What goes under the explanation of a missed question; nothing while the remix is switched off. */
  under(questionId: string): ReactNode | undefined;
} {
  const on = useRemixOn();
  const [remix, setRemix] = useState<RemixToPlay | null>(null);
  return {
    open: remix && (
      <RemixPlay
        question={remix.question}
        review={remix.review}
        seed={remix.seed}
        onClose={() => setRemix(null)}
      />
    ),
    under: (questionId) =>
      on ? (
        <RemixButton
          key={questionId}
          runId={runId}
          questionId={questionId}
          onOpen={(remixId) =>
            void actionOpenRemix(remixId)
              .catch(() => null)
              .then((found) => (found ? setRemix(found) : remixFailed(questionId)))
          }
        />
      ) : undefined,
  };
}
