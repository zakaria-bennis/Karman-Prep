/** Said when the check itself could not be reached (pipeline.ts): nothing is wrong with the message, so it can
 *  be sent again as it is. Safe on the client, which knows such a message by these words. */
export const UNCHECKED =
  "We're having a momentary issue checking your message. Please try again in a few seconds.";
