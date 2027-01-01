// Why a message was not sent: under the message, and said at once to one who can't see it.
import { useState } from "react";
import type { Msg } from "./chatStore";

/** Vulgar or sexual words get no explanation at all. */
export const whyNot = (m: Msg) =>
  m.note ??
  (m.why === "contact"
    ? "Not sent. Contact details and social accounts can't be shared here."
    : m.why === "answers"
      ? "Not sent. Chat is for working questions out, not for passing answers."
      : "Not sent.");

/** Whether a message was seen on its way here: when it is refused, that is an alert. One refused before the chat was
 *  opened is not. */
export function useSeenGoing(msgs: readonly Msg[]): (m: Msg) => boolean {
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
  const going = msgs.filter((m) => m.state === "sending" && !seen.has(m.id));
  if (going.length) setSeen(new Set([...seen, ...going.map((m) => m.id)]));
  return (m) => seen.has(m.id);
}
