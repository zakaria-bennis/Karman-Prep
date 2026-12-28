// What went wrong while a quiz was sent, said the same way by every quiz: under the question, and under
// the squares of "Check your work", where a section is submitted.

export const NOT_SENT = "We could not reach Karman. Check your connection and try again.";

export function QuizAlert({ text }: { text: string | null }) {
  return text ? (
    <p role="alert" className="mt-4 rounded-xl border border-error p-4 text-sm leading-relaxed">
      {text}
    </p>
  ) : null;
}
