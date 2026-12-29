// Whether a practice or Challenge question can still be asked. One taken out of the bank since it was missed can
// never be put right, so it is not a mistake left: "Mistakes to fix" would wait for it for ever. An exam's
// questions are read past this (lib/exams/questions.ts). Pure.

/** What the practice lane asks of a question's publication. */
export const PUBLISHABLE = ["publish_ready", "publish_ready_with_verified_repair"];

/** Added to what an answer's read asks of its question. */
export const IN_BANK = "is_live, publish_status";
export type BankState = { is_live?: boolean | null; publish_status?: string | null };

/** A question whose state was not read counts as in the bank. */
export const inBank = (q: BankState | null | undefined): boolean =>
  q?.is_live !== false && (!q?.publish_status || PUBLISHABLE.includes(q.publish_status));
