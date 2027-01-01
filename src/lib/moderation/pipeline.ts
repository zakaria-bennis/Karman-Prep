// ============================================================
// Three-layer moderation pipeline.
//
// Every chat send route MUST run content through moderateMessage()
// before writing to Supabase or posting to Slack. No shortcuts.
//
// Layer 1: keyword + regex blocklist (instant; src/lib/moderation/blocklist.ts).
//          Text-only — images don't have a Layer 1 gate.
// Layer 2: OpenAI Moderation (src/lib/moderation/providers.ts).
//          Categorical safety: sexual/minors, self-harm, violence,
//          hate, harassment. Multimodal — moderates text AND any
//          attached image URLs in a single call. 4-second hard
//          timeout. With no answer from it, a message waits.
// Layer 2.5: Karman's own check, by Karman's AI
//          (src/lib/moderation/karman-classifier.ts). Runs in
//          parallel with Layer 2 on the words and every picture.
//          It knows the room (students of 14 to 18) and says what
//          kind of problem it found. With no answer from it, words
//          go out on Layers 1 and 2 and are checked again; photos wait.
// Layer 3: caller's responsibility (write Supabase + post Slack).
//
// Combination rule:
//   · Layer 1 keyword hit                → reject (held).
//   · Layer 2 flagged + HIGH category    → reject (held).
//   · Layer 2 flagged + score ≥ 0.5      → reject (held).
//                                          For a 14-18 school audience
//                                          we don't let high-confidence
//                                          flags through just because
//                                          the category isn't on the
//                                          always-HIGH list.
//   · Layer 2.5 says "cheating"          → reject, layer "integrity":
//                                          passing answers about. The
//                                          caller counts these.
//   · Layer 2.5 (Karman) flagged         → reject (held). Karman's
//                                          school-audience prompt is
//                                          stricter than OpenAI's
//                                          safety classifier — when
//                                          it says flag, we don't
//                                          second-guess.
//   · Layer 2 flagged (medium, < 0.5)    → approved_with_flag (delivered
//        AND Karman clean                  + queued for review).
//   · Layer 2.5 gives no answer          → clean words are approved,
//                                          marked unchecked. A photo waits
//                                          (founder, 2026-12-31: "Deliver
//                                          words, hold photos").
//   · Layer 2 gives no answer            → waits: held, its sender told,
//                                          and sent by itself once checked
//                                          (recheck.ts).
//   · Either of these, in danger         → not sent; where to turn is said.
//   · Both Layer 2 and 2.5 clean         → approved.
//
// Empty message guard: a message with no text AND no images can't
// reach this function — the chat send/dm routes reject those at
// validation. If we ever see one here, we approve (no content to
// review).
// ============================================================

import { scanForBlocked } from "./blocklist";
import { callKarmanClassifier, type KarmanClassifierResult } from "./karman-classifier";
import { DANGER_STOPPED, soundsInDanger } from "./danger";
import { WAITING } from "./later";
import { callOpenAIModeration, type OpenAIModerationResult } from "./providers";
import { type ModerationInput, type ModerationOutcome } from "./types";

/** Shown to the student in place of their message when Layer 1 fires
 *  (explicit profanity, slurs, sexual terms, self-harm signals, PII). */
const KEYWORD_REJECTION_MESSAGE =
  "This message breaches Karman's terms of use and was not sent. If you believe this is an error, please contact your tutor.";

/** Layer 2 high-severity hold — message is queued for human review. */
const AI_HIGH_REJECTION_MESSAGE =
  "This message breaches Karman's terms of use and is being reviewed by our team. You'll be notified once review is complete.";

/** Layer 2.5 judged the message to be passing answers about, not working a question out. */
const INTEGRITY_REJECTION_MESSAGE =
  "This message was not sent. Chat is for working questions out together, not for passing answers.";

/** For a 14-18 school audience: any OpenAI flag at or above this
 *  category-score threshold rejects, even if the category isn't on
 *  the always-HIGH list. 0.5 is a deliberately permissive bar —
 *  better to make a student rephrase than have a parent see vile
 *  content delivered with a "we're reviewing it" badge. */
const SCHOOL_REJECT_THRESHOLD = 0.5;

/** The words themselves, or what OpenAI's check called them ("OpenAI: self-harm/intent (0.91)"). */
const inDanger = (input: ModerationInput, outcome: ModerationOutcome): boolean =>
  soundsInDanger(input.content ?? "") ||
  (outcome.decision !== "approved" && /^OpenAI: self-harm/.test(outcome.reason));

/** What becomes of a message, and whether its sender may be in danger. A student who is reads where to
 *  turn, never that they broke the terms of use. */
export async function moderateMessage(input: ModerationInput): Promise<ModerationOutcome> {
  const outcome = await decide(input);
  if (!inDanger(input, outcome)) return outcome;
  // held with nobody to read it, it must not look sent: the student reads where to turn
  if (outcome.decision === "approved_with_flag" && outcome.reason === WAITING)
    return {
      decision: "rejected",
      layer: "ai",
      reason: "No check answered",
      danger: true,
      rejection_message: DANGER_STOPPED,
    };
  return outcome.decision === "rejected"
    ? { ...outcome, danger: true, rejection_message: DANGER_STOPPED }
    : { ...outcome, danger: true };
}

async function decide(input: ModerationInput): Promise<ModerationOutcome> {
  // ─── Layer 1 — keyword + regex ─────────────────────────────
  if (input.content && input.content.trim().length > 0) {
    const hit = scanForBlocked(input.content);
    if (hit) {
      console.log(
        `[moderation] keyword reject sender=${input.senderId} match=${hit.matched} (source=${hit.source})`
      );
      return {
        decision: "rejected",
        layer: "keyword",
        reason: `Blocked: ${hit.matched}`,
        rejection_message: KEYWORD_REJECTION_MESSAGE,
      };
    }
  }

  // Empty message guard: text + image counts both zero means there's
  // nothing to moderate. The send routes filter this case out upstream,
  // but defending here keeps the function pure-functional and easier
  // to reason about.
  const hasContent = !!input.content && input.content.trim().length > 0;
  const hasImages = input.mediaUrls.length > 0;
  if (!hasContent && !hasImages) {
    return { decision: "approved" };
  }

  // Every message and every image goes through Layer 2 and 2.5, every time. (There used to be a
  // five-minute pass for a sender who had just been approved; it let an image or a message through
  // unchecked, so it is gone. Students here are minors: nothing is waved through.)

  // ─── Layer 2 + 2.5 — run in parallel ──────────────────────
  // Both look at the words and at every picture.
  const [openaiResult, karmanResult] = await Promise.allSettled([
    callOpenAIModeration(input.content ?? "", input.mediaUrls),
    callKarmanClassifier(input.content ?? "", input.mediaUrls),
  ]);

  const noAnswer = (who: string, why: unknown) =>
    console.error(
      `[moderation] ${who} error sender=${input.senderId}:`,
      why instanceof Error ? why.message : String(why)
    );
  if (openaiResult.status === "rejected") noAnswer("openai", openaiResult.reason);
  if (karmanResult.status === "rejected") noAnswer("karman check", karmanResult.reason);
  // one that gave no answer found nothing, and what the other found still counts
  const result: OpenAIModerationResult =
    openaiResult.status === "fulfilled"
      ? openaiResult.value
      : { flagged: false, worstCategory: null, worstScore: 0, isHighSeverity: false };
  const karman: KarmanClassifierResult =
    karmanResult.status === "fulfilled"
      ? karmanResult.value
      : { flagged: false, reason: "no answer" };

  // Layer 2.5 (Karman) flag → reject. Karman's school-audience
  // prompt is stricter than OpenAI's safety categories — if it says
  // a parent would be uncomfortable, we don't second-guess.
  // Academic dishonesty is reported apart from other conduct, so the caller can count it.
  const studentRule = karman.category === "cheating" || karman.category === "contact";
  const karmanFlagged = karman.flagged && !(studentRule && (await input.staff) === true);
  if (karmanFlagged && karman.category === "cheating") {
    return {
      decision: "rejected",
      layer: "integrity",
      reason: `Karman: ${karman.reason}`,
      rejection_message: INTEGRITY_REJECTION_MESSAGE,
    };
  }

  if (karmanFlagged) {
    return {
      decision: "rejected",
      layer: "karman",
      // the kind leads the reason ("Karman: sexual: ..."), which standing.ts reads
      reason: `Karman: ${karman.category ?? "conduct"}: ${karman.reason}`,
      rejection_message: AI_HIGH_REJECTION_MESSAGE,
    };
  }

  // Layer 2 (OpenAI) HIGH-category OR score ≥ 0.5 → reject. For a
  // school audience we don't let high-confidence flags through just
  // because the category isn't on the always-HIGH list. The 0.93-
  // score `sexual` flag we saw in prod is exactly the kind of case
  // this catches.
  if (result.flagged && (result.isHighSeverity || result.worstScore >= SCHOOL_REJECT_THRESHOLD)) {
    return {
      decision: "rejected",
      layer: "ai",
      reason: `OpenAI: ${result.worstCategory ?? "unknown"} (${result.worstScore.toFixed(2)})`,
      rejection_message: AI_HIGH_REJECTION_MESSAGE,
    };
  }

  // Somebody gave no answer, and nothing was found. Words go out on the word list and Layer 2 alone, to be
  // checked again later; a photo, and words Layer 2 did not answer for or doubts, wait (later.ts, recheck.ts).
  if (openaiResult.status === "rejected" || karmanResult.status === "rejected") {
    const wordsAreClean = openaiResult.status === "fulfilled" && !result.flagged && !hasImages;
    return wordsAreClean
      ? { decision: "approved", unchecked: true }
      : { decision: "approved_with_flag", reason: WAITING };
  }

  // Layer 2 medium-severity (score < 0.5) and Karman clean → deliver
  // + queue for review.
  if (result.flagged) {
    return {
      decision: "approved_with_flag",
      reason: `OpenAI: ${result.worstCategory ?? "unknown"} (${result.worstScore.toFixed(2)})`,
    };
  }

  // Clean.
  return { decision: "approved" };
}
