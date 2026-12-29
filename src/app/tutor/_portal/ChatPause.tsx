"use client";

// A quiet note that a student's chats with other students are paused, why, and one button to let them back
// in (founder, 2026-12-29). It stands on the student's page and over the tutor's own chat with them. Nothing
// is drawn while it loads, when it fails, or when there is no pause.
import { useEffect, useState } from "react";
import type { Began, PauseCard } from "@/lib/chat/pause";
import { PAUSE_WHY } from "@/lib/chat/standing-words";
import { markId } from "@/lib/tutor-portal/tasks";
import kit from "@/components/portal-kit/kit.module.css";
import { actionEndPause, actionPause } from "./pause-actions";
import { markDone } from "./doneToday";
import { useTutor } from "./tutorData";
import { useQuietRefresh } from "./useQuietRefresh";
import t from "./tutor.module.css";
import p from "./chatPause.module.css";

function Message({ began }: { began: Began }) {
  if (!began) return null;
  if (began === "private")
    return <p>The last one was in a private chat, which only Karman&apos;s team can read.</p>;
  if ("sent" in began) return <p>The last one was a {began.sent} with no words.</p>;
  return (
    <p>
      The last one said: <q>{began.said}</q>
    </p>
  );
}

export function ChatPause({ clerkId, inChat = false }: { clerkId: string; inChat?: boolean }) {
  const { readOnly } = useTutor();
  const refresh = useQuietRefresh();
  const [card, setCard] = useState<PauseCard | null>(null);
  const [state, setState] = useState<"paused" | "saving" | "ended">("paused");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setCard(null);
    setState("paused");
    setError(null);
    actionPause({ clerkId })
      .then((r) => live && setCard(r.ok ? r.value : null))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [clerkId]);
  if (!card) return null;

  const end = async () => {
    setState("saving");
    setError(null);
    const r = await actionEndPause({ clerkId, pausedAt: card.pausedAt }).catch(() => null);
    setState(r?.ok ? "ended" : "paused");
    if (!r?.ok) return setError(r?.error ?? "That didn't save. Try again.");
    // its line leaves Today
    markDone({
      id: markId("paused", clerkId, card.pausedAt),
      kind: "paused",
      name: `${card.first} is back in the chats`,
    });
    refresh();
  };
  const className = inChat ? `${p.note} ${p.inChat}` : `${t.glass} ${p.note}`;

  if (state === "ended")
    return (
      <p className={className} role="status">
        {card.first} can write to other students again.
      </p>
    );
  return (
    <section className={className} aria-label="Chat pause">
      <div className={p.words}>
        <b>{card.first}&apos;s chats with other students are paused</b>
        <p>{PAUSE_WHY[card.reason]}</p>
        <Message began={card.began} />
        {error && (
          <p className={t.err} role="alert">
            {error}
          </p>
        )}
      </div>
      {!readOnly && (
        <button type="button" className={kit.quiet} disabled={state === "saving"} onClick={end}>
          Let {card.first === "This student" ? "them" : card.first} back in
        </button>
      )}
    </section>
  );
}
