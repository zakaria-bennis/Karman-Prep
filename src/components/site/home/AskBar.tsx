"use client";

// The home page's question bar (founder, 2026-12-16): one message field across the width of the page.
// A visitor types any question and Karman's automated assistant answers it like a text on a phone:
// their message in blue on the right, Karman's in grey on the left, with the typing dots between.
// The answers come from /api/ask (src/lib/site-ask), which answers only from Karman's own facts.
// It opens on a parent's real question and its answer (site-copy.ts, "opener"), so the bar is plainly
// for asking and never sits empty (founder, 2026-12-16 and 12-17). The conversation grows on the page itself, with no scroll box of its
// own: a scroll box inside the page caught the wheel and the finger, and the page felt stuck.
import { useEffect, useRef, useState } from "react";

interface Words {
  label: string;
  box: string;
  send: string;
  typing: string;
  busy: string;
  broke: string;
  /** The one line under the bar: answers are automated, leave out personal details. */
  note: string;
}

interface Msg {
  id: number;
  from: "visitor" | "karman";
  text: string;
}

/** The longest question and the most earlier messages sent along (src/lib/site-ask/model.ts). */
const MAX = 300;
const HISTORY = 6;

export default function AskBar({
  words,
  email,
  sample,
  more = [],
}: {
  words: Words;
  email: string;
  /** The question and answer the conversation opens on. */
  sample: [string, string];
  /** Further questions and answers already in the conversation, after the first. */
  more?: [string, string][];
}) {
  const [msgs, setMsgs] = useState<Msg[]>(() =>
    [sample, ...more].flatMap(([question, answer], i): Msg[] => [
      { id: -2 * i - 2, from: "visitor", text: question },
      { id: -2 * i - 1, from: "karman", text: answer },
    ])
  );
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

  /* the light and dark switch is pinned to the bottom corner, where it sat on the Send button on a phone
     (coordinator, 2026-12-17): while the bar is on screen, or its field has the keyboard, the switch
     steps aside (home.css, [data-ask-near]) */
  useEffect(() => {
    const ks = document.getElementById("ks");
    const form = box.current;
    if (!ks || !form) return;
    let seen = false;
    let typing = false;
    const paint = () => ks.toggleAttribute("data-ask-near", seen || typing);
    const watch = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      paint();
    });
    watch.observe(form);
    const focus = () => {
      typing = true;
      paint();
    };
    const blur = () => {
      typing = false;
      paint();
    };
    form.addEventListener("focusin", focus);
    form.addEventListener("focusout", blur);
    return () => {
      watch.disconnect();
      form.removeEventListener("focusin", focus);
      form.removeEventListener("focusout", blur);
      ks.removeAttribute("data-ask-near");
    };
  }, []);

  const add = (from: Msg["from"], text: string) =>
    setMsgs((was) => [...was, { id: next.current++, from, text }]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const question = draft.trim();
    if (!question || waiting) return;
    sent.current = true;
    const history = msgs.slice(-HISTORY).map(({ from, text }) => ({ from, text }));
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
      else if (res.status === 429) reply = `${words.busy} ${email}`;
    } catch {
      /* offline or the request failed: the visitor is pointed to a person */
    }
    add("karman", reply);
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
        {waiting ? (
          <p className="chat-a chat-dots" aria-label={words.typing}>
            <i />
            <i />
            <i />
          </p>
        ) : null}
      </div>
      <form className="askbar-box" ref={box} onSubmit={send}>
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
