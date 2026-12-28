// The questions still to put right. Pure. It follows the review's own rule
// (src/lib/play/server/missed.ts): a question counts while its last answer, in a quiz, a finished exam or the Challenge, was wrong.
type Asked = { questionId?: string; skill: string; right: boolean };
type Sitting = { id: string; asked: readonly Asked[] };

/** A sitting of the old practice sessions ("c:...") is not something a review can bring back. */
export const canReview = (sittingId: string) => !sittingId.startsWith("c:");

/** A full-length exam's sitting ("e:..."), as src/lib/portal/mistakes.ts names it. */
export const isExam = (sittingId: string) => sittingId.startsWith("e:");

/** Every question that was missed, the newest miss first, and whether it has been put right since.
 *  `sittings` newest first. */
export function missedSince(
  sittings: readonly Sitting[]
): Map<string, { skill: string; fixed: boolean }> {
  const last = new Map<string, boolean>();
  const missed = new Map<string, { skill: string; fixed: boolean }>();
  for (const s of sittings) {
    if (!canReview(s.id)) continue;
    for (const q of [...s.asked].reverse()) {
      if (!q.questionId) continue;
      if (!last.has(q.questionId)) last.set(q.questionId, q.right);
      if (!q.right && !missed.has(q.questionId))
        missed.set(q.questionId, { skill: q.skill, fixed: last.get(q.questionId) === true });
    }
  }
  return missed;
}

/** One skill's: how many are left, and how many are fixed. `since`: answered right after `sittings` was read. */
export function stillMissed(
  sittings: readonly Sitting[],
  skill: string,
  since: ReadonlySet<string> = new Set()
): { left: number; fixed: number } {
  const mine = [...missedSince(sittings)].filter(([, m]) => m.skill === skill);
  const fixed = mine.filter(([id, m]) => m.fixed || since.has(id)).length;
  return { left: mine.length - fixed, fixed };
}
