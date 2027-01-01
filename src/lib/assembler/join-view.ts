/* A view sent after an answer leaves out the questions the screen has (RunView.from): joined back here. Pure,
   and used in the browser. */
import type { RunView } from "./run-types";

export function joinView(had: RunView, now: RunView): RunView {
  const { from, ...view } = now;
  if (!from) return now;
  const known = had.sections[0]?.questions ?? [];
  return {
    ...view,
    sections: view.sections.map((s, i) =>
      i === 0 ? { ...s, questions: [...known.slice(0, from), ...s.questions] } : s
    ),
    reviews: { ...had.reviews, ...now.reviews },
  };
}
