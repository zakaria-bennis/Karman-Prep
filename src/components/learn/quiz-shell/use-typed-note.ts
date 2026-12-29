"use client";
// What the quiz says in the box of a typed answer once it is sent: that it is not a number yet, or, in
// practice, that it is right but not typed the way the SAT takes it. Then nothing was graded, and the
// student types it again (founder, Dec 25, 2026).
import { useCallback, useRef, useState } from "react";
import {
  ANSWER_BOX_ID,
  answerLimit,
  closeNote,
  isCutPiece,
  unreadyNote,
  type Typed,
} from "@/lib/quiz/answer-box";
import type { StudentQuizQuestion } from "@/types/quiz";

type Sent = void | "close";

/** The cursor goes back to the box (and a phone's keys come up), so the next key types. */
const backToBox = () => document.getElementById(ANSWER_BOX_ID)?.focus();

export function useTypedNote(
  q: Pick<StudentQuizQuestion, "id" | "answer_format"> | undefined,
  answer: string | null
) {
  // The note holds while the answer is still the one it was said of. "Close" stays while the student
  // types again, until the box is full: it asked for no more than that.
  const [note, setNote] = useState<{ id: string; of: string; stays: boolean; text: string } | null>(
    null
  );
  const typing = answer ?? "";
  const holds =
    !!note &&
    note.id === q?.id &&
    (note.of === typing || (note.stays && typing.length < answerLimit(typing)));
  const shown = holds ? note.text : null;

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
      if (unready) {
        setNote({ id, of: picked, stays: false, text: unready });
        return backToBox();
      }
    }
    setNote(null);
    const sent = submit();
    if (!(sent instanceof Promise)) return;
    return sent.then((back) => {
      if (back !== "close") return;
      setNote({ id, of: picked, stays: true, text: closeNote(picked) });
      backToBox();
    });
  }
  return { note: shown, send, heard };
}
