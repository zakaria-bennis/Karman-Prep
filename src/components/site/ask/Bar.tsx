"use client";

// The message field itself: what is typed, and the round Send button. Styles: home.css (.askbar-box).
import type { FormEvent, RefObject } from "react";
import { NEEDS_CODE } from "@/lib/perf/early-forms";
import { MAX, useClearCorner, type AskWords } from "./ask";

export function Bar({
  words,
  draft,
  onDraft,
  onSend,
  waiting,
  box,
  field,
}: {
  words: AskWords;
  draft: string;
  onDraft: (text: string) => void;
  onSend: () => void;
  waiting: boolean;
  box: RefObject<HTMLFormElement>;
  field: RefObject<HTMLInputElement>;
}) {
  useClearCorner(box);
  const send = (e: FormEvent) => {
    e.preventDefault();
    onSend();
  };
  return (
    <form {...NEEDS_CODE} className="askbar-box" ref={box} onSubmit={send}>
      <input
        ref={field}
        type="text"
        value={draft}
        onChange={(e) => onDraft(e.target.value)}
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
  );
}

/** Karman is typing: three dots in a grey bubble. */
export function Dots({ label }: { label: string }) {
  return (
    <p className="chat-a chat-dots">
      <span className="sr">{label}</span>
      <i />
      <i />
      <i />
    </p>
  );
}
