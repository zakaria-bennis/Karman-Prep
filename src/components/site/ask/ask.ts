"use client";

// What the home page's question bar (AskBar.tsx) and the FAQ page's chat (AskPage.tsx) share: sending a
// question to Karman's assistant, and keeping the light and dark button out of the bar's way.
import { useEffect, type RefObject } from "react";

export interface AskWords {
  label: string;
  box: string;
  send: string;
  typing: string;
  busy: string;
  broke: string;
  /** The same with no connection, which is nobody's fault here. */
  offline: string;
  /** The one line under the bar: leave out personal details. */
  note: string;
}

export interface Msg {
  id: number;
  from: "visitor" | "karman";
  text: string;
}

/** The longest question, the most earlier messages sent along, and the longest of them
 *  (src/lib/site-ask/model.ts). */
export const MAX = 300;
const HISTORY = 6;
const LONGEST = 800;

/** Karman's answer to a question of the visitor's own, or where to find a person when there is none. */
export async function askKarman(
  question: string,
  earlier: readonly Msg[],
  words: AskWords,
  email: string
): Promise<string> {
  const history = earlier
    .slice(-HISTORY)
    .map(({ from, text }) => ({ from, text: text.slice(0, LONGEST) }));
  try {
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question, history }),
    });
    const data = (await res.json().catch(() => ({}))) as { reply?: string };
    if (res.ok && data.reply) return data.reply;
    if (res.status === 429) return `${words.busy} ${email}`;
  } catch {
    /* offline or the request failed: the visitor is pointed to a person */
  }
  return navigator.onLine ? `${words.broke} ${email}` : words.offline;
}

/** The light and dark button stands in the bottom right corner, where a phone's Send button passes. While the bar is
 *  in the lowest part of the screen, or its field has the keyboard, the button steps aside (film.css,
 *  [data-ask-near]). */
export function useClearCorner(box: RefObject<HTMLFormElement>) {
  useEffect(() => {
    const ks = document.getElementById("ks");
    const form = box.current;
    if (!ks || !form) return;
    let near = false;
    let typing = false;
    const paint = () => ks.toggleAttribute("data-ask-near", near || typing);
    const watch = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        paint();
      },
      { rootMargin: "-85% 0px 0px 0px" }
    );
    watch.observe(form);
    const type = (e: FocusEvent) => {
      typing = e.type === "focusin";
      paint();
    };
    form.addEventListener("focusin", type);
    form.addEventListener("focusout", type);
    return () => {
      watch.disconnect();
      form.removeEventListener("focusin", type);
      form.removeEventListener("focusout", type);
      ks.removeAttribute("data-ask-near");
    };
  }, [box]);
}
