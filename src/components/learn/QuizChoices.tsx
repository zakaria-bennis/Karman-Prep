"use client";

// Hands the quiz pages outside the portal what the student chose in Settings (src/lib/quiz/choices.ts).
import { useState } from "react";
import { keepQuizChoices, type QuizChoices as Choices } from "@/lib/quiz/choices";

export function QuizChoices({ choices }: { choices: Partial<Choices> }) {
  // before the quiz below it is first drawn; the server's own copy is shared by everyone, so never there
  useState(() => typeof window !== "undefined" && keepQuizChoices(choices));
  return null;
}
