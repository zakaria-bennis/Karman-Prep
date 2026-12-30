/*
 * The level check's estimate: one number per section and one total, never a range (founder,
 * 2026-11-08). It is our own estimate, not an official score, and the screens must say so. Each answer
 * earns credit weighted by its difficulty (harder questions count more). The full-length exams are
 * scored in src/lib/sat-engine.
 */
export type ScoredAnswer = { difficulty: number; correct: boolean };

const weight = (difficulty: number) => 0.6 + 0.1 * Math.max(1, Math.min(7, difficulty));
const roundTen = (n: number) => Math.round(n / 10) * 10;

export function predictedTotal(sections: { reading: number; math: number }): number {
  return sections.reading + sections.math;
}

/** The diagnostic has one module per section. */
export function diagnosticSectionScore(answers: readonly ScoredAnswer[]): number {
  if (!answers.length) return 200;
  const total = answers.reduce((n, a) => n + weight(a.difficulty), 0);
  const earned = answers.reduce((n, a) => n + (a.correct ? weight(a.difficulty) : 0), 0);
  return Math.max(200, Math.min(800, roundTen(200 + 600 * (earned / total))));
}
