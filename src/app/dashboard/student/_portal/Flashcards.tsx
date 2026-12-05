"use client";

// The flashcards (founder's spec, 2026-11-23; built in the portal's own look, 2026-11-29), opened from
// More practice in the same place as Endless mode (endless.ts). The decks are the bank's vocabulary list
// (src/lib/vocabulary/flashcards.ts): prefixes, roots, suffixes, whole words and the grammar rules,
// filterable by a prefix or a root.
//   Left   the card. A tap (or Space) turns it over; three marks below it: Still learning (it comes back
//          this session), Later (tomorrow) and Know it (back in 1, 3, 7, 14, then 30 days;
//          card-review.ts). Keys 1, 2 and 3 do the same.
//   Right  the decks, each with its size, and the filter.
// Progress is kept on the device.
import kit from "@/components/portal-kit/kit.module.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DECKS,
  deckCards,
  filterOptions,
  type DeckId,
  type Flashcard,
  type PartFilter,
} from "@/lib/vocabulary/flashcards";
import { loadGrammarDeck, ruleCards } from "@/lib/vocabulary/grammar-deck";
import {
  loadReview,
  mark,
  saveReview,
  studyOrder,
  tally,
  type Mark,
  type ReviewState,
} from "@/lib/vocabulary/card-review";
import { useStill } from "@/lib/painting/useStill";
import go from "./play/go.module.css";
import lib from "./library.module.css";
import { ping, rustle, tick } from "./sound";
import styles from "./flashcards.module.css";

const KIND = { prefix: "Prefix", root: "Root", suffix: "Suffix" } as const;

function parseFilter(value: string): PartFilter | undefined {
  const [kind, ...rest] = value.split(":");
  return kind === "prefix" || kind === "root" ? { kind, id: rest.join(":") } : undefined;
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
  if (card.deck === "grammar")
    return card.kind === "fix" ? (
      <div className={styles.say}>
        <p className={styles.sentence}>{card.front}</p>
        <p className={styles.quiet}>Fix it</p>
      </div>
    ) : (
      <p className={styles.name}>{card.front}</p>
    );
  return <p className={card.deck === "word" ? styles.word : styles.part}>{card.front}</p>;
}

function Back({ card }: { card: Flashcard }) {
  if (card.deck === "grammar")
    return (
      <div className={styles.say}>
        {card.kind === "rule" && <p className={styles.cue}>{card.front}</p>}
        <p className={styles.meaning}>{card.rule}</p>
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
                <span>{line.kind === "root" ? "No clear root" : "None"}</span>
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

export function FlashcardsPage() {
  const still = useStill();
  const [deck, setDeck] = useState<DeckId>("prefix");
  const [filterValue, setFilterValue] = useState("");
  const [grammar, setGrammar] = useState(ruleCards);
  const [review, setReview] = useState<ReviewState>({});
  const [queue, setQueue] = useState<string[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [all, setAll] = useState(false);
  const cardRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setReview(loadReview()), []);
  useEffect(() => {
    let live = true;
    loadGrammarDeck()
      .then((cards) => live && setGrammar(cards))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const cards: Flashcard[] = useMemo(
    () => (deck === "grammar" ? grammar : deckCards(deck, parseFilter(filterValue))),
    [deck, filterValue, grammar]
  );
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const sizes = useMemo(() => {
    const f = parseFilter(filterValue);
    return Object.fromEntries(
      DECKS.map((d) => [d.id, d.id === "grammar" ? grammar.length : deckCards(d.id, f).length])
    ) as Record<DeckId, number>;
  }, [filterValue, grammar]);
  const prefixes = useMemo(() => filterOptions("prefix"), []);
  const roots = useMemo(() => filterOptions("root"), []);

  /* a new deck, filter or "all" lays out a fresh order; marking only moves through it */
  useEffect(() => {
    const now = Date.now();
    setQueue((all ? cards : studyOrder(cards, review, now)).map((c) => c.id));
    setFlipped(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- review changes as cards are marked
  }, [cards, all]);

  const card = queue.length ? byId.get(queue[0]) : undefined;
  const counts = tally(cards, review);

  const flip = useCallback(() => {
    if (!card) return;
    rustle();
    setFlipped((f) => !f);
  }, [card]);

  const decide = useCallback(
    (how: Mark) => {
      if (!card) return;
      const next = mark(review, card.id, how, Date.now());
      setReview(next);
      saveReview(next);
      if (how === "know") ping();
      else tick();
      setQueue((q) => (how === "learning" ? [...q.slice(1), q[0]] : q.slice(1)));
      setFlipped(false);
      cardRef.current?.focus({ preventScroll: true });
    },
    [card, review]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "SELECT" || t.tagName === "INPUT" || t.isContentEditable)) return;
      if (e.key === " " && t?.tagName !== "BUTTON") {
        e.preventDefault();
        flip();
      } else if (e.key === "1") decide("learning");
      else if (e.key === "2") decide("later");
      else if (e.key === "3") decide("know");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flip, decide]);

  const choose = (next: DeckId) => {
    tick();
    setDeck(next);
    setAll(false);
  };

  const known = cards.length ? counts.known / cards.length : 0;

  return (
    <div className={`${lib.library} ${styles.page}`}>
      <section className={`${lib.glass} ${styles.stage}`} aria-label="Card">
        <header className={styles.top}>
          <p>
            <b>{queue.length.toLocaleString("en-US")}</b> to go
          </p>
          <p>
            <b>{counts.known.toLocaleString("en-US")}</b> of {cards.length.toLocaleString("en-US")}{" "}
            known
          </p>
        </header>
        <div className={styles.bar} aria-hidden="true">
          <i style={{ transform: `scaleX(${known})` }} />
        </div>

        {card ? (
          <>
            <button
              ref={cardRef}
              type="button"
              className={styles.card}
              data-flipped={flipped ? "" : undefined}
              data-still={still ? "" : undefined}
              onClick={flip}
              aria-label={flipped ? "Turn back to the front" : "Turn over"}
            >
              <span className={styles.face} aria-hidden={flipped}>
                <Front card={card} />
              </span>
              <span className={`${styles.face} ${styles.back}`} aria-hidden={!flipped}>
                <Back card={card} />
              </span>
            </button>
            <div className={styles.marks}>
              <button
                type="button"
                className={`${styles.mark} ${styles.learning}`}
                onClick={() => decide("learning")}
              >
                Still learning
              </button>
              <button type="button" className={styles.mark} onClick={() => decide("later")}>
                Later
              </button>
              <button
                type="button"
                className={`${go.go} ${styles.know}`}
                onClick={() => decide("know")}
              >
                Know it
              </button>
            </div>
          </>
        ) : (
          <div className={styles.done}>
            <h2>All done for now</h2>
            <p>Cards you know come back when they are due.</p>
            <button
              type="button"
              className={kit.go}
              onClick={() => {
                tick();
                setAll(true);
              }}
            >
              Go through all {cards.length.toLocaleString("en-US")}
            </button>
          </div>
        )}
      </section>

      <section className={`${lib.glass} ${styles.decks}`} aria-label="Decks">
        <h2>Decks</h2>
        <ul>
          {DECKS.map((d) => (
            <li key={d.id}>
              <button
                type="button"
                aria-pressed={deck === d.id}
                onClick={() => choose(d.id)}
                disabled={sizes[d.id] === 0}
              >
                <span>{d.label}</span>
                <b>{sizes[d.id].toLocaleString("en-US")}</b>
              </button>
            </li>
          ))}
        </ul>
        <label className={styles.filter}>
          <span>Filter</span>
          <select
            value={filterValue}
            onChange={(e) => {
              tick();
              setFilterValue(e.target.value);
              setAll(false);
              if (deck === "grammar") setDeck("word");
            }}
          >
            <option value="">Everything</option>
            <optgroup label="Prefixes">
              {prefixes.map((p) => (
                <option key={p.id} value={`prefix:${p.id}`}>
                  {p.part} ({p.meaning})
                </option>
              ))}
            </optgroup>
            <optgroup label="Roots">
              {roots.map((p) => (
                <option key={p.id} value={`root:${p.id}`}>
                  {p.part} ({p.meaning})
                </option>
              ))}
            </optgroup>
          </select>
        </label>
      </section>
    </div>
  );
}
