"use client";

// The FAQ page's chat (founder, 2026-12-22: "like a chatbot with some preselected questions that have default
// answers, listed out, kind of like how Gemini does it"). The message box sits under the heading, and under
// it the questions people ask most, one topic at a time. Pressing one puts it in the conversation and gives
// its written answer (site-copy.ts, section 71) after a short pause: nothing is sent anywhere, so it costs
// nothing. Only a question of the visitor's own goes to Karman's assistant (/api/ask); one typed word for
// word like a listed one gets the listed answer. Styles: company.css (.fa).
import { useEffect, useRef, useState } from "react";
import { askKarman, type AskWords, type Msg } from "./ask";
import { Bar, Dots } from "./Bar";

export interface Topic {
  name: string;
  /** Each question with its written answer. */
  items: [string, string][];
}

/** How long Karman "types" before a written answer shows. */
const PAUSE = 700;
/** The gap between two words of an answer, and the longest an answer takes to show in all. */
const WORD = 22;
const LONGEST = 1500;

/** How far under the top of the screen a question just asked stops: clear of the header and its fade. */
const CLEAR = 184;

const still = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  !!document.getElementById("ks")?.classList.contains("still-motion");

const plain = (q: string) =>
  q
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "")
    .trim();

/** An answer whose words come in one after another. The bubble has its full size from the start, so nothing
 *  under it moves while it fills. */
function Answer({ text }: { text: string }) {
  const words = text.split(" ");
  const step = Math.min(WORD, LONGEST / words.length);
  return (
    <p className="chat-a fa-answer">
      {words.map((w, i) => (
        <span key={i} style={{ animationDelay: `${Math.round(i * step)}ms` }}>
          {w}{" "}
        </span>
      ))}
    </p>
  );
}

export default function AskPage({
  headline,
  topics,
  words,
  email,
  person,
}: {
  /** The way to a person, under the questions: what it asks, the link's words, where it goes. */
  person: { ask: string; link: string; href: string };
  headline: string;
  topics: Topic[];
  words: AskWords;
  email: string;
}) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [topic, setTopic] = useState(0);
  const [draft, setDraft] = useState("");
  const [waiting, setWaiting] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const newest = useRef<HTMLParagraphElement>(null);
  const next = useRef(1);

  /* the question just asked goes to the top of the screen, so its answer has the room under it */
  const asked = msgs.filter((m) => m.from === "visitor").length;
  useEffect(() => {
    /* measured from the page, not the screen: the bubble is still growing as it pops in */
    let top = -CLEAR;
    for (
      let el: HTMLElement | null = newest.current;
      el;
      el = el.offsetParent as HTMLElement | null
    )
      top += el.offsetTop;
    if (asked) window.scrollTo({ top, behavior: still() ? "auto" : "smooth" });
  }, [asked]);

  const add = (from: Msg["from"], text: string) =>
    setMsgs((was) => [...was, { id: next.current++, from, text }]);

  const ask = async (question: string, typed = false) => {
    if (!question || waiting) return;
    const known = topics.flatMap((t) => t.items).find(([q]) => plain(q) === plain(question));
    add("visitor", known?.[0] ?? question);
    setDraft("");
    setWaiting(true);
    if (known) {
      await new Promise((r) => setTimeout(r, still() ? 0 : PAUSE));
      add("karman", known[1]);
    } else {
      add("karman", await askKarman(question, msgs, words, email));
    }
    // back to the field for the next one: Send was switched off meanwhile, which drops the focus
    if (typed) field.current?.focus();
    setWaiting(false);
  };

  const last = msgs.findLastIndex((m) => m.from === "visitor");
  return (
    <div className="fa">
      <h1>
        {headline.split(/(?<=[,.!?]) /).map((s) => (
          <span key={s}>{s} </span>
        ))}
      </h1>
      <div className="askbar-view fa-log" role="log" aria-live="polite" aria-label={words.label}>
        {msgs.map((m, i) =>
          m.from === "visitor" ? (
            <p key={m.id} className="chat-q" ref={i === last ? newest : undefined}>
              {m.text}
            </p>
          ) : (
            <Answer key={m.id} text={m.text} />
          )
        )}
        {waiting ? <Dots label={words.typing} /> : null}
      </div>
      <div className="askbar">
        <Bar
          words={words}
          draft={draft}
          onDraft={setDraft}
          onSend={() => void ask(draft.trim(), true)}
          waiting={waiting}
          box={box}
          field={field}
        />
        <p className="askbar-note">{words.note}</p>
      </div>
      <div className="fa-topics">
        {topics.map((t, i) => (
          <button key={t.name} type="button" aria-pressed={i === topic} onClick={() => setTopic(i)}>
            {t.name}
          </button>
        ))}
      </div>
      <ul className="fa-list" key={topic}>
        {topics[topic].items.map(([q], i) => (
          <li key={q} style={{ animationDelay: `${i * 35}ms` }}>
            {/* never switched off for real while Karman types: that would drop the keyboard's place */}
            <button type="button" onClick={() => void ask(q)} aria-disabled={waiting || undefined}>
              {q}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
              </svg>
            </button>
          </li>
        ))}
      </ul>
      <p className="fa-person">
        {person.ask} <a href={person.href}>{person.link}</a>
      </p>
      {/* without scripts nothing can be pressed, so every answer is simply there */}
      <noscript>
        <dl className="fa-plain">
          {topics
            .flatMap((t) => t.items)
            .map(([q, a]) => (
              <div key={q}>
                <dt>{q}</dt>
                <dd>{a}</dd>
              </div>
            ))}
        </dl>
      </noscript>
    </div>
  );
}
