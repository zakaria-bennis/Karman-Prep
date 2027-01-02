"use client";

// Somebody's words, opened on Today: a parent's message, answered there, and a chat message that was held back.
import Link from "next/link";
import { kit } from "@/components/portal-kit/kit";
import { SUPPORT } from "@/lib/tutor-parent/model";
import { useDraft } from "../_portal/draft";
import { Held, useHeld } from "../_portal/held";
import { saveLate } from "../_portal/late";
import { LongText } from "../_portal/long";
import op from "../_portal/opens.module.css";
import ui from "../_portal/admin.module.css";
import { markHandled, sendReply } from "../messages/actions";
import { keepOut, letThrough } from "../moderation/actions";
import { Facts } from "./Facts";
import { Problem, useSettle, type Done, type Of } from "./settle";

export function MessageBody({ need, onGone }: { need: Of<"message">; onGone: Done }) {
  const { busy, problem, press, gone } = useSettle(need, onGone);
  const who = { parentId: need.parentId, studentId: need.studentId };
  // the same words as on the conversation's own page
  const {
    words: reply,
    change: setReply,
    empty,
  } = useDraft(`reply:${who.parentId}:${who.studentId}`);
  return (
    <>
      <Facts facts={[["About", need.about]]} />
      <p className={op.quote}>{need.said}</p>
      <label className={ui.field}>
        <span>{need.wroteTo ? `Your reply, in ${SUPPORT}` : "Your reply"}</span>
        <LongText
          className={ui.textarea}
          rows={3}
          value={reply}
          most={4000}
          onChange={(e) => setReply(e.target.value)}
        />
      </label>
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          disabled={!reply.trim()}
          aria-busy={busy === "send" || undefined}
          onClick={() =>
            press(
              "send",
              () => sendReply({ ...who, body: reply }),
              () => {
                empty();
                gone({ said: `Sent to ${need.title}.` });
              }
            )
          }
        >
          Send
        </button>
        <button
          type="button"
          className={kit.quiet}
          aria-busy={busy === "handled" || undefined}
          onClick={() =>
            press(
              "handled",
              () => markHandled(who),
              () => gone({ said: "Marked handled." })
            )
          }
        >
          No reply needed
        </button>
        <Link className={kit.quiet} href={need.page}>
          Whole conversation
        </Link>
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}

/** As on Held messages (moderation/Held.tsx): it reaches the chat, or its sender is told, so it waits a moment with
 *  Undo beside it. */
export function ChatBody({ need, onGone }: { need: Of<"chat">; onGone: Done }) {
  const { busy, problem, press, gone } = useSettle(need, onGone);
  const it = { kind: need.from, id: need.messageId };
  const { held, hold, undo } = useHeld<"let" | "keep">((what, left) => {
    const go = () => (what === "let" ? letThrough(it) : keepOut(it));
    if (left)
      void saveLate(
        go(),
        what === "let" ? "A message was not let through." : "A message was not kept out."
      );
    else
      void press(what, go, (m) =>
        gone({ said: m ?? (what === "let" ? "Delivered." : "Kept out.") })
      );
  });
  return (
    <>
      <p className={op.quote} style={{ whiteSpace: "pre-line" }}>
        {need.said || "No words, only a picture."}
      </p>
      {need.why && <Facts facts={[["Held because", need.why]]} />}
      {held ? (
        <Held words={held === "let" ? "Letting it through" : "Keeping it out"} onUndo={undo} />
      ) : (
        <div className={op.buttons}>
          <button
            type="button"
            className={kit.go}
            disabled={busy !== null}
            onClick={() => hold("let")}
          >
            Let it through
          </button>
          <button
            type="button"
            className={kit.quiet}
            disabled={busy !== null}
            onClick={() => hold("keep")}
          >
            Keep it out
          </button>
          <Link className={kit.quiet} href="/admin/moderation">
            All held messages
          </Link>
        </div>
      )}
      <Problem>{problem}</Problem>
    </>
  );
}
