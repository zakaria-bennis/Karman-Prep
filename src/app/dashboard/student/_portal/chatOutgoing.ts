// The messages sent from this page, kept until they have arrived, so one that didn't send can be sent again as
// it was (chatLive.ts, chatCopies.ts).
import type { SharedQuestion } from "@/lib/chat/shared";
import { UNCHECKED } from "@/lib/moderation/unchecked";
import { follow } from "./chatCopies";
import type { Msg, Remote } from "./chatStore";

type Outgoing = {
  mine: Msg;
  body: Parameters<Remote["send"]>[1];
  copies: ReturnType<typeof follow>;
  /** The same on every try: the server keeps one message for it (lib/chat/idempotency.ts). */
  key: string;
  /** Where its photo is, once uploaded. */
  path?: string;
};
export type { Outgoing };
/** By the message's id on the page. */
export const outgoing = new Map<string, Outgoing>();

/** What a row must have here, from either kind of chat. */
type Row = {
  id: string;
  content: string | null;
  media_urls: string[];
  moderation_status: string;
  rejection_message: string | null;
  question?: SharedQuestion | null;
};
const pathOf = (row: Row) => row.media_urls[0]?.match(/chat-media\/([^?]+)/)?.[1];
const same = (a: Row, b: Row) =>
  (a.content ?? "") === (b.content ?? "") &&
  pathOf(a) === pathOf(b) &&
  a.question?.prompt === b.question?.prompt;

/** A chat's rows, oldest first, as the page shows them. The server also keeps a message its check could not be
 *  reached for. That row is not shown beside the one on the page it came from, nor once the same message has been
 *  sent or tried again; otherwise (the page was opened again) it is shown, and can be sent again. */
export function shownRows<T extends Row>(
  rows: T[],
  show: (row: T) => Msg,
  onPage: Msg[] | undefined
): Msg[] {
  const msgs: Msg[] = [];
  const all = rows.map(show);
  const waiting = (onPage ?? []).flatMap((m) => outgoing.get(m.id) ?? []);
  rows.forEach((row, i) => {
    const msg = all[i]!;
    if (msg.state !== "blocked" || msg.note !== UNCHECKED) return msgs.push(msg);
    // every try leaves a row of its own: the last one stands for the message
    const later = all.filter((m, k) => k > i && m.from === "me" && same(rows[k]!, row));
    const sent = later.some((m) => m.state !== "blocked");
    const here = waiting.find((o) => o.mine.id === row.id);
    // sent from another tab: that one is its copy
    if (sent) return here?.copies.asked();
    const text = row.content ?? "";
    if (
      here ||
      later.length > 0 ||
      waiting.some(
        (o) =>
          (o.body.text ?? "") === text &&
          o.path === pathOf(row) &&
          o.body.question?.prompt === row.question?.prompt
      )
    )
      return;
    outgoing.set(row.id, {
      mine: { ...msg, state: "sending", note: undefined },
      body: { text, question: msg.question, replyTo: msg.replyTo },
      copies: follow(msg, msgs),
      key: row.id,
      path: pathOf(row),
    });
    msgs.push({ ...msg, again: true });
  });
  return msgs;
}
