"use client";
// What the quiz says in the box of a typed answer once it is sent: that it is not a number yet, or, in
// practice, that it is right but not typed the way the SAT takes it. Then nothing was graded, and the
// student types it again (founder, Dec 25, 2026).
import { useCallback, useRef, useState } from "react";
import { closeNote, isCutPiece, unreadyNote, type Typed } from "@/lib/quiz/answer-box";
import type { StudentQuizQuestion } from "@/types/quiz";

type Sent = void | "close";

export function useTypedNote(
  q: Pick<StudentQuizQuestion, "id" | "answer_format"> | undefined,
  answer: string | null
) {
  // `of`: the note holds only while the answer is still this one (null: until the next one is sent)
  const [note, setNote] = useState<{ id: string; of: string | null; text: string } | null>(null);
  const shown =
    note && note.id === q?.id && (note.of === null || note.of === answer) ? note.text : null;

  const last = useRef<Typed | null>(null);
  const heard = useCallback((typed: Typed) => {
    last.current = typed;
  }, []);

  /** Sends the answer, unless it does not read as a number; says so in the box if it comes back. */
  function send(
    id: string,
    picked: string,
    submit: () => void | Promise<Sent>
  ): void | Promise<void> {
    if (q?.answer_format === "numeric_entry") {
      const cut = last.current?.value === picked && isCutPiece(last.current);
      const unready = cut ? last.current!.note : unreadyNote(picked);
      if (unready) return setNote({ id, of: picked, text: unready });
    }
    setNote(null);
    const sent = submit();
    if (!(sent instanceof Promise)) return;
    return sent.then((back) => {
      if (back === "close") setNote({ id, of: null, text: closeNote(picked) });
    });
  }
  return { note: shown, send, heard };
}
