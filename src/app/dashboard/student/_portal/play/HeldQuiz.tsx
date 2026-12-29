"use client";
// The quiz under an activity's ending. From Finish on it is only a picture of itself (intro/Intro.tsx), so it is not
// drawn again: every change on the page above it had the whole question redrawn in the middle of the transition.
import { memo, type ReactNode } from "react";

export const HeldQuiz = memo(
  function HeldQuiz({ children }: { held: boolean; children: ReactNode }) {
    return children;
  },
  (_, now) => now.held
);
