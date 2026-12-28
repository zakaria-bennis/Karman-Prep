// The two faces of a flashcard, for the pile (CardPile.tsx) and for Choose first (ChooseFirst.tsx).
import type { ReactNode } from "react";
import type { Flashcard } from "@/lib/vocabulary/flashcards";
import styles from "./flashcards.module.css";

const KIND = { prefix: "Prefix", root: "Root", suffix: "Suffix" } as const;
const NO_PREFIX = "None";
const NO_ROOT = "No clear root";

/** The color of a card's face (flashcards.module.css): its set's; a transition turned over takes its class's.
 *  The front never gives the class away. */
export function toneOf(card: Flashcard, back = false): string {
  if (card.deck !== "transition") return card.deck;
  if (!back) return "transition";
  return card.group === "Contrast"
    ? "contrast"
    : card.group === "Continuing"
      ? "continuing"
      : "cause";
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

export function Front({ card, note }: { card: Flashcard; note?: ReactNode }) {
  return (
    <>
      <span
        className={card.deck === "word" || card.deck === "transition" ? styles.word : styles.part}
      >
        {card.front}
      </span>
      {/* the space keeps the two apart when they are read out */}
      {note && (
        <>
          {" "}
          <span className={styles.note}>{note}</span>
        </>
      )}
    </>
  );
}

export function Back({ card }: { card: Flashcard }) {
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
                <span>{line.kind === "root" ? NO_ROOT : NO_PREFIX}</span>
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
