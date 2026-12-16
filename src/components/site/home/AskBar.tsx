"use client";

// The home page's question bar (founder, 2026-12-16): one message field across the width of the page.
// A visitor types any question and Karman's automated assistant answers it like a text on a phone:
// their message in blue on the right, Karman's in grey on the left, with the typing dots between.
// The answers come from /api/ask (src/lib/site-ask), which answers only from Karman's own facts.
import { useEffect, useRef, useState } from "react";

interface Words {
  label: string;
  box: string;
  send: string;
  typing: string;
  note: string;
  busy: string;
  broke: string;
}

interface Msg {
  id: number;
  from: "visitor" | "karman";
  text: string;
}

const MAX = 500;

export default function AskBar({ words, email }: { words: Words; email: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [waiting, setWaiting] = useState(false);
  const view = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const next = useRef(1);

  /* keep the newest message in view */
  useEffect(() => {
    const el = view.current;
    if (!el) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: el.scrollHeight, behavior: still ? "auto" : "smooth" });
  }, [msgs, waiting]);

  const add = (from: Msg["from"], text: string) =>
    setMsgs((was) => [...was, { id: next.current++, from, text }]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const question = draft.trim();
    if (!question || waiting) return;
    const history = msgs.slice(-8).map(({ from, text }) => ({ from, text }));
    add("visitor", question);
    setDraft("");
    setWaiting(true);
    let reply = `${words.broke} ${email}`;
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question, history }),
      });
      const data = (await res.json().catch(() => ({}))) as { reply?: string };
      if (res.ok && data.reply) reply = data.reply;
      else if (res.status === 429) reply = words.busy;
    } catch {
      /* offline or the request failed: the visitor is pointed to a person */
    }
    add("karman", reply);
    setWaiting(false);
    field.current?.focus();
  };

  return (
    <div className="askbar">
      {msgs.length > 0 ? (
        <div
          className="askbar-view"
          ref={view}
          role="log"
          aria-live="polite"
          aria-label={words.label}
        >
          {msgs.map((m) => (
            <p key={m.id} className={m.from === "visitor" ? "chat-q" : "chat-a"}>
              {m.text}
            </p>
          ))}
          {waiting ? (
            <p className="chat-a chat-dots" aria-label={words.typing}>
              <i />
              <i />
              <i />
            </p>
          ) : null}
        </div>
      ) : null}
      <form className="askbar-box" onSubmit={send}>
        <input
          ref={field}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={words.box}
          aria-label={words.label}
          maxLength={MAX}
          enterKeyHint="send"
          autoComplete="off"
        />
        <button type="submit" aria-label={words.send} disabled={!draft.trim() || waiting}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
          </svg>
        </button>
      </form>
      <p className="askbar-note">{words.note}</p>
    </div>
  );
}
