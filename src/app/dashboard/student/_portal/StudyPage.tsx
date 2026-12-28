"use client";

// The flashcards or Word Line, opened from a section's More practice (study.ts). The word list and the game
// load only when one is opened.
import dynamic from "next/dynamic";
import { useEffect } from "react";
import { closeStudy, type Study } from "./study";

const FlashcardsPage = dynamic(() => import("./Flashcards").then((m) => m.FlashcardsPage), {
  ssr: false,
});
const WordlinePage = dynamic(() => import("./Wordline").then((m) => m.WordlinePage), {
  ssr: false,
});

export function StudyPage({ study }: { study: Study }) {
  // Escape leaves the cards or the game, as it leaves every other page opened over the Library
  // (QA list, 2026-12-27). A dialog or menu on top takes its own Escape first.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (document.querySelector('[role="dialog"], [role="menu"]')) return;
      closeStudy();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return study.mode === "flashcards" ? <FlashcardsPage /> : <WordlinePage />;
}
