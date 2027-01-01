/** Said when the check itself could not be reached (pipeline.ts): nothing is wrong with the message, so it can
 *  be sent again as it is. Safe on the client, which knows such a message by these words. */
export const UNCHECKED =
  "We're having a momentary issue checking your message. Please try again in a few seconds.";

/** Said of a message that passes answers; a stopped message is known by it (lib/chat/sent-before.ts). */
export const INTEGRITY_REJECTION_MESSAGE =
  "This message was not sent. Chat is for working questions out together, not for passing answers.";
