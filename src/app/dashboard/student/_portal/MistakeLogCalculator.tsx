"use client";
// A bookmarked question's calculator, in the Mistake Log (founder, 2026-12-01): work left in the
// calculator on a bookmarked question is kept with the bookmark, in this browser, and a Calculator
// button beside the bookmark opens it again here (CalculatorBeside.tsx). No kept work, no button.
import { useEffect, useState } from "react";
import { makeQuestionKey } from "@/components/calculator/question-key";
import { hasSavedCalculator } from "@/lib/quiz/saved-calculator";
import { CalculatorBeside } from "./CalculatorBeside";

export function SavedCalculator({
  questionId,
  bookmarked,
  slot,
  place,
}: {
  questionId: string | undefined;
  bookmarked: boolean;
  /** Where the button goes: the open question's tools. */
  slot: HTMLElement | null;
  /** The pane a docked calculator sits over: the log's list. */
  place: HTMLElement | null;
}) {
  const [kept, setKept] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
    setKept(!!questionId && bookmarked && hasSavedCalculator(questionId));
  }, [questionId, bookmarked]);
  if (!kept || !questionId || !slot) return null;
  return (
    <CalculatorBeside
      questionKey={makeQuestionKey("mistake-log", questionId)}
      open={open}
      onOpenChange={setOpen}
      remember={bookmarked}
      slot={slot}
      place={place}
    />
  );
}
