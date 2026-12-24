/*
 * The question's own texts, as an older explanation can quote them: what is read before the question, the
 * question itself, and the notes its right answer is made of. Pure.
 */
import { layoutStem, unwrapProse } from "@/lib/quiz/stem-layout";
import type { StudentQuizQuestion } from "@/types/quiz";

type Texts = Pick<
  StudentQuizQuestion,
  "question_text" | "passage" | "passage_a" | "passage_b" | "passage_intro"
>;

/** Everything a student reads before the question: what an explanation can quote. A notes list's
 *  opening line ("While researching a topic ...") is the test's, not the notes'. */
export function passageTexts(q: Texts): string[] {
  const own = [q.passage, q.passage_a, q.passage_b, q.passage_intro].filter(
    (t): t is string => typeof t === "string" && t.trim() !== ""
  );
  const blocks = layoutStem(q.question_text).filter((b) => b.kind !== "prompt");
  const notes = blocks.some((b) => b.kind === "notes");
  return [
    ...own,
    ...blocks.flatMap((b) =>
      b.kind === "notes" ? b.items : "text" in b && !(notes && b.kind === "prose") ? [b.text] : []
    ),
  ];
}

/** The question's own sentence or two ("Which choice ..."). */
export function askOf(q: Texts): string {
  const blocks = layoutStem(q.question_text);
  const prompt = blocks.find((b) => b.kind === "prompt");
  return prompt && "text" in prompt ? prompt.text : unwrapProse(q.question_text);
}

const strip = (s: string) => s.replace(/<\/?[ui]>|\[\[\/?[ui]\]\]/g, "");

const SMALL =
  /^(?:the|and|that|with|from|this|were|was|have|has|had|for|its|their|which|they|also|into|than|then|when|who|are|not|but|one|two|can|been|other)$/;
const keywords = (s: string) =>
  new Set(
    (
      strip(s)
        .toLowerCase()
        .match(/[\p{L}\p{N}]{3,}/gu) ?? []
    )
      .filter((w) => !SMALL.test(w))
      .map((w) => w.replace(/(?:ing|ed|es|s)$/, ""))
  );

/** The notes the right answer is made of: those most of whose words it uses. None when it cannot
 *  be told (every note, or no note, fits). */
export function notesUsed(q: Texts, answer: string): string[] {
  const notes = layoutStem(q.question_text).flatMap((b) => (b.kind === "notes" ? b.items : []));
  const said = keywords(answer);
  const used = notes.filter((n) => {
    const words = [...keywords(n)];
    const shared = words.filter((w) => said.has(w)).length;
    return shared >= 3 && shared / words.length >= 0.55;
  });
  return used.length && used.length < notes.length ? used : [];
}
