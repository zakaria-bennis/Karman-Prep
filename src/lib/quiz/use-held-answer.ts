"use client";
// An answer that was sent and not heard of again. Karman may have it, and may have graded it: so it stays the
// answer on the screen, which cannot be changed until Karman says what became of it. Once a student chose
// another meanwhile, and was told the new one was wrong by the grade of the old (wave 1, 2027-01-01). It is
// sent again by itself every few seconds, and the moment the connection is back.
import { useCallback, useEffect, useRef, useState } from "react";
import { SEND_AGAIN_MS } from "./hand-in";

type Held = { id: string; answer: string };

export function useHeldAnswer() {
  const held = useRef<Held | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [other, setOther] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const again = useRef<(() => void) | null>(null);

  const go = useCallback(() => {
    clearTimeout(timer.current);
    const send = again.current;
    again.current = null;
    send?.();
  }, []);
  useEffect(() => {
    window.addEventListener("online", go);
    return () => {
      window.removeEventListener("online", go);
      clearTimeout(timer.current);
      again.current = null;
    };
  }, [go]);

  return {
    /** The question whose answer is not heard of yet. */
    id,
    /** What is sent for a question: the answer already on its way, else the one picked. */
    answerFor: (question: string, picked: string) =>
      held.current?.id === question ? held.current.answer : picked,
    /** Not heard of: kept, and `send` is called again after a while. */
    missed(question: string, answer: string, send: () => void) {
      held.current = { id: question, answer };
      setId(question);
      again.current = send;
      clearTimeout(timer.current);
      timer.current = setTimeout(go, SEND_AGAIN_MS);
    },
    /** The question had another answer before this one came, given on another page or device. */
    answeredElsewhere: (question: string | undefined) => !!question && other === question,
    /** Karman has said what became of it: `kept` is the answer it graded. */
    heard(question: string, sent: string, kept?: string) {
      if (kept !== undefined && kept.trim() !== sent.trim()) setOther(question);
      held.current = null;
      again.current = null;
      clearTimeout(timer.current);
      setId(null);
    },
  };
}
