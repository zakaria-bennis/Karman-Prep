/*
 * Words that say a student may be in danger. A person is told at once (chat-assistant/alert.ts) whatever
 * else happens to the message: stopped by the chat's filter, or sent to an assistant that gave no answer.
 * It is wide on purpose: an alert too many costs a look, one too few cannot be put right. Pure.
 */
const DANGER =
  /\b(?:kms|kill(?:ing)? my ?self|suicid\w*|(?:want|wanna|going|gonna) (?:to )?die|end (?:my life|it all)|hurt(?:ing)? my ?self|self[- ]?harm\w*|cut(?:ting)? my ?self|abus(?:ed|es|ing) me|not safe at home|(?:don['\u2019]?t|do not) (?:want to|wanna) (?:live|be alive|exist|wake up|be here any ?more)|(?:wish|better off) (?:i (?:was|were) )?dead|(?:step)?(?:dad|father|mom|mother|parents?|brother|sister|uncle|boyfriend|girlfriend) (?:hits?|beats?) me|(?:took|swallowed) (?:a bunch of|too many|all) (?:\w+ ){0,3}pills)\b/i;
export const soundsInDanger = (words: string): boolean => DANGER.test(words);

/** Said by an assistant that could give no answer to words like these. */
export const DANGER_REPLY =
  "I'm glad you said that. I'm automated, so please reach a person now: call or text 988 (the Suicide and Crisis Lifeline, in the US), or 911 in an emergency, and tell an adult you trust.";

/** Said under a chat message like that when the filter stopped it, in place of "breaches the terms". */
export const DANGER_STOPPED =
  "This message was not sent, but we're letting Karman's team know. Please reach a person now: call or text 988 (the Suicide and Crisis Lifeline, in the US), or 911 in an emergency, and tell an adult you trust.";
