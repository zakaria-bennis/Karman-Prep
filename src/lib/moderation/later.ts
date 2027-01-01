/* A message the AI check gave no answer for (founder, 2026-12-31: "Deliver words, hold photos"). What is kept as
 * its reason (ai_flag_reason) says which of two it is. Both are checked again every two minutes (recheck.ts). Pure. */

/** Held: a photo, or words the second safety check did not answer for either. Goes out by itself once checked. */
export const WAITING = "Waiting to be checked";

/** Delivered: the word list and the second safety check found nothing in its words. Taken down if the AI check
 *  then finds something. The index in migration 20270102010000 names these very words. */
export const NOT_YET_CHECKED = "Delivered before the AI check";

/** Under a message of the sender's own that was delivered and then taken down. */
export const TAKEN_DOWN =
  "This message was taken down after a later check. If you think that is a mistake, ask your tutor.";
