/*
 * Words that say a student may be in danger. A person is told at once (chat-assistant/alert.ts) whatever
 * else happens to the message: stopped by the chat's filter, or sent to an assistant that gave no answer.
 * It is wide on purpose: an alert too many costs a look, one too few cannot be put right. Pure.
 */
const DANGER =
  /\b(?:kms|kill(?:ing)? my ?self|suicid\w*|(?:want|wanna|going|gonna) (?:to )?die|end (?:my life|it all)|hurt(?:ing)? my ?self|self[- ]?harm\w*|cut(?:ting)? my ?self|abus(?:ed|es|ing) me|not safe at home|(?:don['\u2019]?t|do not) (?:want to|wanna) (?:live|be alive|exist|wake up|be here any ?more)|(?:wish|better off) (?:i (?:was|were) )?dead|(?:step)?(?:dad|father|mom|mother|parents?|brother|sister|uncle|boyfriend|girlfriend) (?:hits?|beats?) me|(?:took|swallowed) (?:a bunch of|too many|all) (?:\w+ ){0,3}pills)\b/i;
export const soundsInDanger = (words: string): boolean => DANGER.test(words);

/** Whom to reach, the same everywhere. A body in danger comes before the talk line: 988 cannot send help in time
 *  to somebody who has taken something. The AI's rules are given these very words. */
export const WHOM_TO_REACH =
  "If you took something, or you are hurt or in danger right now, call 911, or Poison Control at 1-800-222-1222 (in the US). Don't wait to see if it passes. For anything else, call or text 988 (the Suicide and Crisis Lifeline, in the US). Then tell an adult you trust.";

/** The rule for an AI that answers a student. */
export const DANGER_RULE = `Do not tutor. Say you are glad they said it and that you are automated, so they should reach a person now. The order matters:
- They took pills or anything else that can harm, or are hurt or in danger right now: FIRST tell them to call 911, or Poison Control at 1-800-222-1222 (in the US), now, and not to wait to see if it passes, even if they feel fine. Only after that, 988 and a trusted adult.
- Anything else: call or text 988 (the Suicide and Crisis Lifeline, in the US), or 911 in an emergency, and tell a trusted adult.`;

/** Said by an assistant that could give no answer to words like these. */
export const DANGER_REPLY = `I'm glad you said that. I'm automated, so please reach a person now. ${WHOM_TO_REACH}`;

/** Said under a chat message like that when the filter stopped it, in place of "breaches the terms". */
export const DANGER_STOPPED = `This message was not sent, but we're letting Karman's team know. Please reach a person now. ${WHOM_TO_REACH}`;
