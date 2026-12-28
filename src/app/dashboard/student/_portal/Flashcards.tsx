"use client";

// The flashcards (founder's spec, 2026-11-23; simple like Quizlet's, 2026-12-10; four sets in packs of twenty,
// 2026-12-22), opened from More practice in the same place as Endless mode (endless.ts). One column on the
// Library's glass:
//   Top     one picker of four sets: Prefixes, Roots, Vocabulary, Transitions
//           (src/lib/vocabulary/flashcards.ts). A set is cut into packs of twenty, with nothing about
//           packs on screen until one is done (founder, 2026-12-22).
//   Middle  one big card. A tap, a click or Space turns it over (a 3D turn; a soft fade under reduced motion).
//   Bottom  Back and Next, with "4 / 20" between them. The arrow keys do the same, and on a phone a swipe
//           left or right does too. After a pack's last card comes its end: the next pack, the same one again,
//           or any other by its number.
// Opened from the study plan it is one pack alone: no picker, and Done after its last card.
// Nothing to filter and nothing to mark ("students don't need to mark know it or not yet, just they can go
// to next or back"). The set and the place in each set are kept on the device.
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { NextStep } from "./play/end-view";
import { deckCards, type Flashcard } from "@/lib/vocabulary/flashcards";
import { DECKS, packsOf, type DeckId, type DeckPack } from "@/lib/vocabulary/packs";
import { useStill } from "@/lib/painting/useStill";
import lib from "./library.module.css";
import styles from "./flashcards.module.css";

/** Every word on this screen. */
const COPY = {
  decks: "Decks",
  cards: "Cards",
  back: "Back",
  next: "Next",
  finish: "Finish",
  over: "You finished the pack.",
  nextPack: "Next pack",
  again: "Go again",
  other: "Or pick another pack",
  done: "Done",
  pack: (n: number) => `Pack ${n}`,
  turnOver: "Turn over",
  turnBack: "Turn back to the front",
  noPrefix: "None",
  noRoot: "No clear root",
} as const;
const KIND = { prefix: "Prefix", root: "Root", suffix: "Suffix" } as const;

/** How far a finger must travel sideways to change the card. */
const SWIPE = 48;

type Places = Record<DeckId, number>;
const START: Places = { prefixes: 0, roots: 0, words: 0, transitions: 0 };
const KEY = "karman:flashcards:place:v2";

function loadPlace(): { deck: DeckId; at: Places } {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as {
      deck?: unknown;
      at?: Partial<Record<DeckId, unknown>>;
    } | null;
    const deck = DECKS.find((d) => d.id === v?.deck)?.id ?? "prefixes";
    const at = { ...START };
    for (const d of DECKS) {
      const n = v?.at?.[d.id];
      if (typeof n === "number" && Number.isInteger(n) && n >= 0) at[d.id] = n;
    }
    return { deck, at };
  } catch {
    return { deck: "prefixes", at: { ...START } };
  }
}

function savePlace(deck: DeckId, at: Places) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ deck, at }));
  } catch {
    // storage blocked or full: the place lasts for this visit only
  }
}

/** An example word with the part's letters in bold, where they show. */
function Example({ word, part }: { word: string; part: string }) {
  const bare = part.replace(/-/g, "");
  const at = bare.length > 1 ? word.indexOf(bare) : -1;
  if (at < 0) return <span>{word}</span>;
  return (
    <span>
      {word.slice(0, at)}
      <b>{word.slice(at, at + bare.length)}</b>
      {word.slice(at + bare.length)}
    </span>
  );
}

function Front({ card }: { card: Flashcard }) {
  return (
    <p className={card.deck === "word" || card.deck === "transition" ? styles.word : styles.part}>
      {card.front}
    </p>
  );
}

function Back({ card }: { card: Flashcard }) {
  if (card.deck === "transition")
    return (
      <div className={styles.say}>
        <p className={styles.cue}>{card.front}</p>
        <p className={styles.type}>
          <b>{card.group}</b>
          <span>{card.type}</span>
        </p>
        <p className={styles.example}>{card.example}</p>
      </div>
    );
  if (card.deck === "word")
    return (
      <div className={styles.say}>
        <p className={styles.cue}>{card.front}</p>
        <p className={styles.meaning}>{card.meaning}</p>
        <ul className={styles.parts}>
          {card.breakdown.map((line) => (
            <li key={`${line.kind} ${line.part ?? "none"}`} data-none={line.part ? undefined : ""}>
              <small>{KIND[line.kind]}</small>
              {line.part ? (
                <>
                  <b>{line.part}</b>
                  <span>{line.meaning}</span>
                </>
              ) : (
                <span>{line.kind === "root" ? COPY.noRoot : COPY.noPrefix}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
    );
  return (
    <div className={styles.say}>
      <p className={styles.cue}>{card.front}</p>
      <p className={styles.meaning}>{card.meaning}</p>
      <p className={styles.examples}>
        {card.examples.map((e) => (
          <Example key={e} word={e} part={card.front} />
        ))}
      </p>
      {card.origin && <p className={styles.quiet}>{card.origin}</p>}
    </div>
  );
}

function Arrow({ back }: { back?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d={back ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
    </svg>
  );
}

export function FlashcardsPage({
  only,
  onLast,
  onDone,
  next,
}: {
  /** The one pack the study plan gave: nothing else can be reached from here. */
  only?: DeckPack;
  /** Its last card has come up. */
  onLast?: () => void;
  onDone?: () => void;
  /** What follows the pack on the student's day: its last button goes on to it. */
  next?: NextStep | null;
} = {}) {
  const still = useStill();
  const [deck, setDeck] = useState<DeckId>(only?.deck ?? "prefixes");
  const [at, setAt] = useState<Places>(only ? { ...START, [only.deck]: only.start } : START);
  const [flipped, setFlipped] = useState(false);
  /* the pack's last card was passed: its end shows in the card's place */
  const [over, setOver] = useState(false);
  /* which way the last move went, so the new card comes in from that side */
  const [from, setFrom] = useState<"next" | "back" | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  /* when the last swipe ended: a click the browser sends right after a swipe is not a tap */
  const swipedAt = useRef(0);
  /* the card's name is the face that shows, then what a press does: a label alone hid the words */
  const ids = useId();

  useEffect(() => {
    const saved = loadPlace();
    if (!only) {
      setDeck(saved.deck);
      setAt(saved.at);
      return;
    }
    // a pack left half way goes on from there; any other place starts it at its first card
    const was = saved.at[only.deck];
    const on = was >= only.start && was < only.end - 1 ? was : only.start;
    setAt({ ...saved.at, [only.deck]: on });
  }, [only]);

  const cards = useMemo(() => deckCards(deck), [deck]);
  const index = Math.min(at[deck], cards.length - 1);
  const card = cards[index];
  const packs = useMemo(() => packsOf(cards.length), [cards.length]);
  const packAt = packs.findIndex((p) => index < p.end);
  const pack = packs[packAt];
  const last = index >= (only?.end ?? pack.end) - 1;
  const overTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // the Next that was pressed is gone: a keyboard and a screen reader go on from here
    if (over) overTitle.current?.focus();
  }, [over]);
  const said = useRef(false);
  useEffect(() => {
    if (!only || !last || said.current) return;
    said.current = true;
    onLast?.();
  }, [only, last, onLast]);

  const go = useCallback(
    (to: number, way: "next" | "back") => {
      if (to < (only?.start ?? 0) || to >= (only?.end ?? cards.length)) return;
      const next = { ...at, [deck]: to };
      setAt(next);
      savePlace(deck, next);
      setFlipped(false);
      setOver(false);
      setFrom(way);
    },
    [at, deck, cards.length, only]
  );
  const forward = useCallback(() => {
    if (!last) go(index + 1, "next");
    else if (!only) setOver(true);
  }, [go, index, last, only]);
  const backward = useCallback(() => {
    // from a pack's end, back to its last card; never into the pack before it
    if (over) go(index, "back");
    else if (index > pack.start) go(index - 1, "back");
  }, [go, index, over, pack.start]);

  const choose = (next: DeckId) => {
    if (next === deck) return;
    setDeck(next);
    setFlipped(false);
    setOver(false);
    setFrom(null);
    savePlace(next, at);
  };

  useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.tagName === "SELECT" || t.tagName === "INPUT" || t.isContentEditable);
    };
    /* Space always turns the card, as on Quizlet, even with Back or Next focused: the button's own
       press (which comes on key up) is held back so Space never moves to another card */
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
      // Enter turns the card too, unless it is on a button or a link, which it presses
      const onControl = !!(e.target as HTMLElement | null)?.closest?.("button, a, [role=tab]");
      if (e.key === " " || (e.key === "Enter" && !onControl)) {
        // at a pack's end there is no card to turn: Space presses the button it is on
        if (over) return;
        e.preventDefault();
        if (!e.repeat) setFlipped((f) => !f);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        forward();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        backward();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " " && !over && !typing(e)) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [forward, backward, over]);

  return (
    <div className={`${lib.library} ${styles.page}`}>
      <section
        className={`${lib.glass} ${styles.stage}`}
        data-only={only ? "" : undefined}
        aria-label={DECKS.find((d) => d.id === deck)?.label}
      >
        {!only && (
          <div className={styles.decks} role="group" aria-label={COPY.decks}>
            {DECKS.map((d) => (
              <button
                key={d.id}
                type="button"
                aria-pressed={deck === d.id}
                onClick={() => choose(d.id)}
              >
                {d.label}
              </button>
            ))}
          </div>
        )}

        {over && (
          <div className={styles.over}>
            <h2 ref={overTitle} tabIndex={-1}>
              {COPY.over}
            </h2>
            <div className={styles.ways}>
              {packs[packAt + 1] && (
                <button
                  type="button"
                  className={`${styles.step} ${styles.forward}`}
                  onClick={() => go(packs[packAt + 1].start, "next")}
                >
                  <span>{COPY.nextPack}</span>
                  <Arrow />
                </button>
              )}
              <button type="button" className={styles.step} onClick={() => go(pack.start, "back")}>
                <span>{COPY.again}</span>
              </button>
            </div>
            {packs.length > 1 && (
              <div className={styles.others} role="group" aria-label={COPY.other}>
                <p>{COPY.other}</p>
                {packs.map((p, i) => (
                  <button
                    key={p.start}
                    type="button"
                    aria-label={COPY.pack(i + 1)}
                    aria-current={i === packAt || undefined}
                    onClick={() => go(p.start, i < packAt ? "back" : "next")}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {card && !over && (
          <button
            key={`${deck} ${card.id}`}
            type="button"
            className={styles.card}
            data-flipped={flipped ? "" : undefined}
            data-still={still ? "" : undefined}
            data-from={from ?? undefined}
            onClick={() => {
              if (performance.now() - swipedAt.current < 500) return;
              setFlipped((f) => !f);
            }}
            onTouchStart={(e) => {
              const p = e.touches[0];
              touch.current = { x: p.clientX, y: p.clientY };
            }}
            onTouchEnd={(e) => {
              const start = touch.current;
              touch.current = null;
              const p = e.changedTouches[0];
              if (!start || !p) return;
              const dx = p.clientX - start.x;
              const dy = p.clientY - start.y;
              if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
              swipedAt.current = performance.now();
              if (dx < 0) forward();
              else backward();
            }}
            aria-labelledby={`${ids}${flipped ? "back" : "front"} ${ids}do`}
          >
            <span id={`${ids}front`} className={styles.face} aria-hidden={flipped}>
              <Front card={card} />
            </span>
            <span
              id={`${ids}back`}
              className={`${styles.face} ${styles.back}`}
              aria-hidden={!flipped}
            >
              <Back card={card} />
            </span>
            <span id={`${ids}do`} hidden>
              {flipped ? COPY.turnBack : COPY.turnOver}
            </span>
          </button>
        )}

        <nav className={styles.nav} aria-label={COPY.cards}>
          <button
            type="button"
            className={styles.step}
            onClick={backward}
            disabled={!over && index <= pack.start}
          >
            <Arrow back />
            <span>{COPY.back}</span>
          </button>
          <p className={styles.count} aria-live="polite">
            <b>{index - pack.start + 1}</b> / {pack.end - pack.start}
          </p>
          {over ? null : only && last ? (
            <button
              type="button"
              className={`${styles.step} ${styles.again} ${styles.forward}`}
              onClick={() => {
                onDone?.();
                next?.go();
              }}
            >
              <span>{next ? `Next: ${next.name}` : COPY.done}</span>
            </button>
          ) : (
            <button type="button" className={`${styles.step} ${styles.forward}`} onClick={forward}>
              <span>{last ? COPY.finish : COPY.next}</span>
              <Arrow />
            </button>
          )}
        </nav>
      </section>
    </div>
  );
}
