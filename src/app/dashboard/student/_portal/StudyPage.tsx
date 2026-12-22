"use client";

// The flashcards or Word Line, opened from a section's More practice (study.ts). The word list and the game
// load only when one is opened.
import dynamic from "next/dynamic";
import type { Study } from "./study";

const FlashcardsPage = dynamic(() => import("./Flashcards").then((m) => m.FlashcardsPage), {
  ssr: false,
});
const WordlinePage = dynamic(() => import("./Wordline").then((m) => m.WordlinePage), {
  ssr: false,
});

export function StudyPage({ study }: { study: Study }) {
  return study.mode === "flashcards" ? <FlashcardsPage /> : <WordlinePage />;
}
