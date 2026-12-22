"use client";

// The home page's question bar (founder, 2026-12-16): one message field across the width of the page.
// A visitor types any question and Karman's automated assistant answers it like a text on a phone:
// their message in blue on the right, Karman's in grey on the left, with the typing dots between.
// The answers come from /api/ask (src/lib/site-ask), which answers only from Karman's own facts.
// It opens on a student's real question and its answer (site-copy.ts, "opener"), so the bar is plainly
// for asking and never sits empty (founder, 2026-12-16 and 12-17). The conversation grows on the page
// itself, with no scroll box of its own: a scroll box inside the page caught the wheel and the finger, and
// the page felt stuck.
import { useEffect, useRef, useState } from "react";
import { askKarman, type AskWords, type Msg } from "./ask";
import { Bar, Dots } from "./Bar";

export default function AskBar({
  words,
  email,
  sample,
}: {
  words: AskWords;
  email: string;
  /** The question and answer the conversation opens on. */
  sample: [string, string];
}) {
  const [msgs, setMsgs] = useState<Msg[]>(() => [
    { id: -2, from: "visitor", text: sample[0] },
    { id: -1, from: "karman", text: sample[1] },
  ]);
  const [draft, setDraft] = useState("");
  const [waiting, setWaiting] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const next = useRef(1);

  /* after the visitor sends, keep the newest message and the bar in view; the opening sample moves nothing */
  const sent = useRef(false);
  useEffect(() => {
    if (!sent.current) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.current?.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
  }, [msgs, waiting]);

  const add = (from: Msg["from"], text: string) =>
    setMsgs((was) => [...was, { id: next.current++, from, text }]);

  const send = async () => {
    const question = draft.trim();
    if (!question || waiting) return;
    sent.current = true;
    add("visitor", question);
    setDraft("");
    setWaiting(true);
    add("karman", await askKarman(question, msgs, words, email));
    setWaiting(false);
    field.current?.focus();
  };

  return (
    <div className="askbar">
      <div className="askbar-view" role="log" aria-live="polite" aria-label={words.label}>
        {msgs.map((m) => (
          <p key={m.id} className={m.from === "visitor" ? "chat-q" : "chat-a"}>
            {m.text}
          </p>
        ))}
        {waiting ? <Dots label={words.typing} /> : null}
      </div>
      <Bar
        words={words}
        draft={draft}
        onDraft={setDraft}
        onSend={() => void send()}
        waiting={waiting}
        box={box}
        field={field}
      />
      <p className="askbar-note">{words.note}</p>
    </div>
  );
}
