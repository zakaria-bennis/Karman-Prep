/** Said where a mistake set or a time trial is handed in with questions left empty (founder, 2026-12-31: half of it is
 *  never handed in). Pure. */
export const leftToAnswer = (left: number): string =>
  left === 1
    ? "1 question is left. Answer it to hand this in."
    : `${left} questions are left. Answer them all to hand this in.`;
