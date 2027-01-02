"use client";
// The answer picked for the open question of a set graded as it goes, kept on the device until it is graded: a
// browser that dies before Submit got through opens again with it in place (wave 1, 2027-01-01).
import { useMemo } from "react";
import { keepAnswerTime, settleAnswers } from "./answer-times";

export function usePickedKept(attemptKey: string, openId: string | undefined) {
  // before the quiz screen reads the tab's memory
  useMemo(() => {
    if (openId && typeof window !== "undefined") settleAnswers(attemptKey, [openId], {});
  }, [attemptKey, openId]);
  return (questionId: string, answer: string | null) => {
    if (questionId === openId)
      keepAnswerTime(attemptKey, questionId, new Date().toISOString(), answer);
  };
}
