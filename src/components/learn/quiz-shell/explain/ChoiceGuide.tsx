"use client";
// What an explanation adds to a choice, and nothing that makes it grow (founder, 2026-12-23): the class it
// belongs to at the end of its row, a step back once it is ruled out, and a tap for why it is wrong.
import { onlyMarksDiffer } from "./choice-words";
import { useExplained } from "./explained";
import styles from "./choice-guide.module.css";

/** "now" in the step that rules it out, "before" once it is gone, "marks" when the choices test punctuation. A
 *  step that crosses out words of its own leaves them readable. */
export function useRuledOut(letter: string): "now" | "before" | "marks" | undefined {
  const e = useExplained();
  if (!e?.now.out?.includes(letter)) return undefined;
  const gone = e.stop > 1 && e.guide.steps[e.stop - 2]?.out?.includes(letter);
  const struck = Object.entries(e.now.tint ?? {}).some(([id, tone]) => {
    const part = e.guide.parts[id];
    return tone === "no" && part && "in" in part && part.in === letter;
  });
  if (!gone && struck) return "now";
  return onlyMarksDiffer(e.q.answer_choices.map((c) => c.choice_text)) ? "marks" : "before";
}

export function ChoiceGuide({ letter }: { letter: string }) {
  const e = useExplained();
  if (!e) return null;
  const kind = e.now.kinds?.[letter] ?? e.guide.kinds[letter];
  // red only when the class is the fault: with the class of the right choice, something else rules this one out
  const right = e.now.kinds?.[e.correct] ?? e.guide.kinds[e.correct];
  // beside long words the class would squeeze them into a narrow column, so in the whole question it stands under them
  const under = e.q.answer_choices.some((c) => {
    const length = c.choice_text.length;
    const kind = e.guide.kinds[String(c.letter)]?.length ?? 0;
    return length > 26 || (length > 14 && kind > 14) || length + kind > 28;
  });
  const says = letter === e.correct ? e.guide.steps.length > 0 : !!e.guide.wrong[letter];
  return (
    <>
      {kind && (
        <span
          className={styles.kind}
          data-bad={(e.stop === 0 && e.about === letter && kind !== right) || undefined}
          data-under={under || undefined}
          data-brief={kind.length < 11 || undefined}
          data-choice-kind=""
        >
          {kind}
        </span>
      )}
      {says && (
        <button
          type="button"
          className={styles.tapper}
          aria-label={letter === e.correct ? `Why ${letter} is right` : `Why ${letter} is wrong`}
          onClick={() => e.explain(letter)}
        />
      )}
    </>
  );
}
