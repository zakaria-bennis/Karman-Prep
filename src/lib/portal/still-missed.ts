// The questions of a skill still to put right. Pure. It follows the review's own rule
// (src/lib/play/server/missed.ts): a question counts while its last answer in a quiz was wrong.
type Asked = { questionId?: string; skill: string; right: boolean };

/** `sittings` newest first. A sitting of the old practice sessions ("c:...") is not something a review
 *  can bring back, so it is not counted. */
export function stillMissed(
  sittings: readonly { id: string; asked: readonly Asked[] }[],
  skill: string
): { left: number; fixed: number } {
  const last = new Map<string, boolean>();
  const missed = new Set<string>();
  for (const s of sittings) {
    if (s.id.startsWith("c:")) continue;
    for (const q of [...s.asked].reverse()) {
      if (q.skill !== skill || !q.questionId) continue;
      if (!last.has(q.questionId)) last.set(q.questionId, q.right);
      if (!q.right) missed.add(q.questionId);
    }
  }
  const left = [...missed].filter((id) => last.get(id) === false).length;
  return { left, fixed: missed.size - left };
}
