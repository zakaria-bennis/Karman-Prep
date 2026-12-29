"use client";

// What the home page's question bar (AskBar.tsx) and the FAQ page's chat (AskPage.tsx) share: sending a
// question to Karman's assistant.

export interface AskWords {
  label: string;
  box: string;
  send: string;
  typing: string;
  busy: string;
  broke: string;
  /** The one line under the bar: answers are automated, leave out personal details. */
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
  return `${words.broke} ${email}`;
}
