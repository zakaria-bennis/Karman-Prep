"use client";

// The flashcards on /learn/daily, in the look this card already had: the same four sets as the portal's
// (src/lib/vocabulary/flashcards.ts): prefixes, roots, vocabulary and transitions, with nothing to filter
// (founder, 2026-12-10: "It should be very simple"). Flip a card, then Previous or Next.
import { useMemo, useState } from "react";
import { deckCards, type Flashcard } from "@/lib/vocabulary/flashcards";
import { DECKS, type DeckId } from "@/lib/vocabulary/packs";

const PART_LABEL = { prefix: "prefix", root: "root", suffix: "suffix" } as const;

function Back({ card }: { card: Flashcard }) {
  if (card.deck === "word")
    return (
      <span className="flex flex-col gap-3">
        <span className="font-atkinson text-xl leading-relaxed text-ivory sm:text-2xl">
          {card.meaning}
        </span>
        <span className="flex flex-col gap-1 text-sm text-taupe">
          {card.breakdown.map((line) => (
            <span key={`${line.kind}-${line.part ?? "none"}`}>{line.text}</span>
          ))}
        </span>
      </span>
    );
  if (card.deck === "transition")
    return (
      <span className="flex flex-col gap-3">
        <span className="font-atkinson text-xl leading-relaxed text-ivory sm:text-2xl">
          {card.meaning}
        </span>
        <span className="text-sm text-taupe">
          {card.type ? `${card.group}: ${card.type}` : card.group}
        </span>
        <span className="text-sm text-taupe">{card.example}</span>
      </span>
    );
  return (
    <span className="flex flex-col gap-3">
      <span className="font-atkinson text-xl leading-relaxed text-ivory sm:text-2xl">
        {card.meaning}
      </span>
      <span className="text-sm text-taupe">{card.examples.join(", ")}</span>
    </span>
  );
}

export default function Flashcards() {
  const [deck, setDeck] = useState<DeckId>("prefixes");
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const cards: Flashcard[] = useMemo(() => deckCards(deck), [deck]);
  const card: Flashcard | undefined = cards[Math.min(index, cards.length - 1)];

  function chooseDeck(next: DeckId) {
    setDeck(next);
    setIndex(0);
    setFlipped(false);
  }

  function move(offset: number) {
    setIndex((current) => Math.min(Math.max(current + offset, 0), cards.length - 1));
    setFlipped(false);
  }

  const label = DECKS.find((item) => item.id === deck)?.label;
  const frontLabel = {
    prefixes: "Prefix",
    roots: "Root",
    words: "Word",
    transitions: "Transition",
  }[deck];

  return (
    <section
      className="card-surface min-w-0 max-w-2xl self-start p-4 text-ivory sm:p-7"
      aria-labelledby="flashcards-heading"
    >
      <h2 id="flashcards-heading" className="type-h2">
        Flashcards
      </h2>
      <p className="mt-2 max-w-prose text-sm leading-relaxed text-taupe">
        Flip a card to learn what it means.
      </p>
      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Choose a deck">
        {DECKS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => chooseDeck(item.id)}
            aria-pressed={deck === item.id}
            className={`min-h-11 rounded-lg border px-4 py-2 text-sm font-medium transition-colors duration-fast ${deck === item.id ? "border-gold bg-gold/15 text-ivory" : "border-bronze bg-night text-taupe hover:text-ivory active:text-ivory"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <p className="mt-6 text-sm text-taupe" aria-live="polite">
        {label}, {cards.length === 0 ? "none" : `${index + 1} of ${cards.length}`}
      </p>
      {card && (
        <>
          <button
            type="button"
            onClick={() => setFlipped((value) => !value)}
            aria-label={
              flipped
                ? `Back of the card. Flip to see ${card.front}`
                : `${frontLabel} ${card.front}. Flip to see the meaning`
            }
            className="mt-3 flex min-h-56 w-full flex-col items-center justify-center rounded-2xl border border-bronze bg-night p-6 text-center transition-colors duration-fast hover:border-gold focus-visible:border-gold active:border-gold sm:min-h-64"
          >
            {flipped ? (
              <Back card={card} />
            ) : (
              <span className="font-plex-serif text-4xl text-ivory sm:text-5xl">{card.front}</span>
            )}
          </button>
          <p className="mt-3 text-xs text-taupe">
            {flipped ? "Flip to see the front" : "Flip to see the meaning"}
          </p>
          {flipped && card.deck !== "word" && card.deck !== "transition" && (
            <details className="mt-4 rounded-lg border border-bronze bg-night p-4 text-sm text-taupe">
              <summary className="cursor-pointer text-ivory">Notes and sources</summary>
              {card.origin && <p className="mt-3">From {card.origin}.</p>}
              <p className="mt-3">
                {card.count > 0
                  ? `${card.count} ${card.count === 1 ? "word" : "words"} on the list use this ${PART_LABEL[card.deck]}.`
                  : `No word on the list uses this ${PART_LABEL[card.deck]} yet.`}
              </p>
              {card.sourceUrl && (
                <a
                  href={card.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-block text-gold underline underline-offset-2"
                >
                  Source
                </a>
              )}
            </details>
          )}
        </>
      )}
      <div className="mt-6 flex justify-between gap-3">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => move(-1)}
          className="btn-secondary min-h-11 px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={index >= cards.length - 1}
          onClick={() => move(1)}
          className="btn-primary min-h-11 px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </section>
  );
}
