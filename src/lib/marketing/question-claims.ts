// The question counts the site states (offer.ts QUESTION_BANK) set against live counts, for the
// release check in scripts/bank/check-question-claims.ts. Pure, so it is tested without a database.

export interface QuestionClaimInput {
  claimedMinimum: number;
  practiceCount: number;
  proExtraCount: number;
}
export interface LiveQuestionCounts {
  /** Live original questions in the Practice plan's fixed set. */
  practiceSet: number;
  /** Every live original question in the practice pool (what Pro reaches). */
  allPractice: number;
}
export interface QuestionClaimGap {
  claim: string;
  claimed: number;
  live: number;
  ok: boolean;
}

export function questionClaimGaps(
  bank: QuestionClaimInput,
  live: LiveQuestionCounts
): QuestionClaimGap[] {
  const rows: Array<[string, number, number]> = [
    ["Original practice questions (the 10,000+ line)", bank.claimedMinimum, live.allPractice],
    ["Practice plan set", bank.practiceCount, live.practiceSet],
    ["Pro's extra questions", bank.proExtraCount, live.allPractice - live.practiceSet],
  ];
  return rows.map(([claim, claimed, n]) => ({ claim, claimed, live: n, ok: n >= claimed }));
}
