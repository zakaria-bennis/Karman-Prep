import type { LessonChecks } from "./types";

// Solved blind by a second reader (2026-12-25), who saw the questions and choices only.
const checks: LessonChecks = {
  quiz: [{ index: 0 }, { index: 2 }, { index: 2 }, { index: 1 }, { index: 0 }],
  tries: [
    [{ index: 0 }, { index: 3 }],
    [{ index: 1 }, { index: 3 }],
    [{ index: 3 }, { index: 0 }],
  ],
};

export default checks;
