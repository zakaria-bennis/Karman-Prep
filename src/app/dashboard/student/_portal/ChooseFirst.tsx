"use client";

// "Choose first" (founder, 2026-12-27): a round of seven cards from the pile just finished, the missed ones
// first. The student chooses before the card turns: a transition's class and then its type, any other card's
// meaning (src/lib/vocabulary/choose.ts). A card answered wrong comes round again and will be back in two days,
// as Not yet makes it. Nothing is timed.
import { useEffect, useRef, useState } from "react";
import { CLASSES, meaningsFor, typesFor } from "@/lib/vocabulary/choose";
import { cardById, type Flashcard } from "@/lib/vocabulary/flashcards";
import { Faces } from "./CardPile";
import own from "./chooseFirst.module.css";
import styles from "./flashcards.module.css";

const COPY = {
  back: "Back",
  next: "Next",
  right: "Right",
  answer: (a: string) => `The answer is ${a}`,
  choices: "Choices",
} as const;
/** How long the marked choices stay before the screen goes on, in ms. */
const RIGHT_MS = 420;
const WRONG_MS = 1200;

const Mark = ({ ok }: { ok: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path d={ok ? "M5 12.5l4.6 4.6L19 7.5" : "M6.5 6.5l11 11M17.5 6.5l-11 11"} />
  </svg>
);

/** What is asked of a card, in order. */
function asksOf(card: Flashcard): { choices: readonly string[]; right: string }[] {
  if (card.deck !== "transition") return [{ choices: meaningsFor(card), right: card.meaning }];
  return [
    { choices: CLASSES, right: card.group },
    { choices: typesFor(card), right: card.type },
  ];
}

export function ChooseFirst({
  ids,
  still,
  onMiss,
  onOver,
  onLeave,
}: {
  ids: readonly string[];
  still: boolean;
  onMiss: (id: string) => void;
  /** The round is done; the cards that were missed in it. */
  onOver: (missed: string[]) => void;
  onLeave: () => void;
}) {
  const [queue, setQueue] = useState<readonly string[]>(ids);
  const [turn, setTurn] = useState(0);
  const [ask, setAsk] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const [clean, setClean] = useState(true);
  const [missed, setMissed] = useState<readonly string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const nextEl = useRef<HTMLButtonElement>(null);
  const picksEl = useRef<HTMLDivElement>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const card = cardById(queue[0])?.card;
  const asks = card ? asksOf(card) : [];
  const now = asks[ask];

  const pick = (choice: string) => {
    if (!card || !now || picked !== null) return;
    const ok = choice === now.right;
    setPicked(choice);
    if (!ok) {
      setClean(false);
      if (!missed.includes(card.id)) setMissed([...missed, card.id]);
      onMiss(card.id);
    }
    timer.current = setTimeout(
      () => {
        if (ask + 1 < asks.length) {
          setAsk(ask + 1);
          setPicked(null);
        } else setShown(true);
      },
      ok ? RIGHT_MS : WRONG_MS
    );
  };
  const next = () => {
    const [top, ...others] = queue;
    const rest = clean ? others : [...others, top];
    if (!rest.length) return onOver([...missed]);
    setQueue(rest);
    setTurn(turn + 1);
    setAsk(0);
    setPicked(null);
    setShown(false);
    setClean(true);
  };

  // the choice that was pressed is gone: a keyboard goes on from what comes next
  useEffect(() => {
    if (!shown) return;
    nextEl.current?.focus({ preventScroll: true });
    // on a short phone it is under the menu
    nextEl.current?.scrollIntoView?.({ block: "nearest", behavior: still ? "auto" : "smooth" });
  }, [shown, still]);
  useEffect(() => {
    if (turn + ask) picksEl.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [turn, ask]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const choice = now?.choices[Number(e.key) - 1];
      if (choice) pick(choice);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!card || !now) return null;
  return (
    <>
      <div className={own.ask}>
        <div
          key={turn}
          className={`${styles.card} ${own.asked}`}
          data-flipped={shown ? "" : undefined}
          data-still={still ? "" : undefined}
        >
          <Faces
            card={card}
            flipped={shown}
            note={ask > 0 && card.deck === "transition" ? card.group : null}
          />
        </div>
        <div
          key={`${turn} ${ask}`}
          ref={picksEl}
          className={own.picks}
          data-n={now.choices.length}
          role="group"
          aria-label={COPY.choices}
        >
          {now.choices.map((c) => {
            const is =
              picked === null
                ? undefined
                : c === now.right
                  ? "right"
                  : c === picked
                    ? "wrong"
                    : "off";
            return (
              <button
                key={c}
                type="button"
                className={own.pick}
                data-is={is}
                aria-disabled={picked !== null}
                onClick={() => pick(c)}
              >
                {(is === "right" || is === "wrong") && <Mark ok={is === "right"} />}
                <span>{c}</span>
              </button>
            );
          })}
        </div>
      </div>
      <nav className={styles.nav}>
        <button type="button" className={styles.step} onClick={onLeave}>
          <span>{COPY.back}</span>
        </button>
        <p className={styles.count}>
          <b>{queue.length}</b> left
        </p>
        <button
          ref={nextEl}
          type="button"
          className={`${styles.step} ${styles.forward}`}
          data-hidden={shown ? undefined : ""}
          disabled={!shown}
          onClick={next}
        >
          <span>{COPY.next}</span>
        </button>
      </nav>
      <p className={own.heard} role="status">
        {picked === null ? "" : picked === now.right ? COPY.right : COPY.answer(now.right)}
      </p>
    </>
  );
}
