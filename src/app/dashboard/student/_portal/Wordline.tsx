"use client";

// Word Line (founder's spec, 2026-11-23; built in the portal's own look, 2026-11-29), opened from More
// practice in the same place as Endless mode (endless.ts). One daily puzzle (founder, 2026-12-10): the same
// word for everyone that day, kept on the device so it is played once, then a new word tomorrow. Wordle's
// rules on a word from the bank's vocabulary questions (src/lib/vocabulary/wordline.ts): six guesses, green
// for the right letter in the right place, yellow for a letter elsewhere in the word.
//   Left   the board, the hint and the keyboard. Once two guesses are in, the player may take one hint of
//          their choice: prefix, root or suffix. It fills in those letters and says what the part means.
//          A part the word does not have is off, so the hint is never spent on nothing.
//   Right  the rules while playing; at the end, the word, its meaning, its parts and when the next one
//          comes.
// Guesses are checked against the same word lists as the daily word game (public/vocabulary/).
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  MAX_GUESSES,
  keyboardFeedback,
  parseAcceptedGuesses,
  scoreGuess,
  type LetterResult,
} from "@/lib/vocabulary/daily-word";
import { breakdownOf } from "@/lib/vocabulary/flashcards";
import { findWord, type PartKind, type VocabWord } from "@/lib/vocabulary/word-list";
import {
  dailyAnswer,
  hintOpen,
  loadDay,
  localDay,
  saveDay,
  wordlineHint,
  type WordlineDay,
} from "@/lib/vocabulary/wordline";
import lib from "./library.module.css";
import { ownKey } from "./browserKeys";
import { buzz } from "./buzz";
import { passFocus } from "./keepFocus";
import styles from "./wordline.module.css";

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const KINDS = ["prefix", "root", "suffix"] as const;
const KIND: Record<PartKind, string> = { prefix: "Prefix", root: "Root", suffix: "Suffix" };
const SAY: Record<LetterResult, string> = {
  correct: "right place",
  present: "in the word",
  absent: "not in the word",
};

/** The accepted spellings of one length, or null while loading (and if the list cannot load, every
 *  spelling of that length is let through rather than blocking the game). */
function useWordList(length: number) {
  const [list, setList] = useState<Set<string> | "any" | null>(null);
  useEffect(() => {
    let live = true;
    setList(null);
    if (!length) return;
    fetch(`/vocabulary/guesses-${length}.txt`)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((raw) => live && setList(parseAcceptedGuesses(raw, length)))
      .catch(() => live && setList("any"));
    return () => {
      live = false;
    };
  }, [length]);
  return list;
}

function Tile({
  letter,
  result,
  index,
  given,
}: {
  letter: string;
  result?: LetterResult;
  index: number;
  given?: boolean;
}) {
  return (
    <span
      className={styles.tile}
      data-r={result}
      data-filled={letter && !given ? "" : undefined}
      data-given={given ? "" : undefined}
      style={{ "--i": index } as CSSProperties}
    >
      {letter}
    </span>
  );
}

export function WordlinePage() {
  /* today's game, read from the device once the page is in the browser */
  const [game, setGame] = useState<WordlineDay | null>(null);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const [shake, setShake] = useState(0);
  const side = useRef<HTMLElement>(null);
  const told = useRef<HTMLParagraphElement>(null);

  /* the puzzle changes at the player's own midnight: a page left open overnight, or a phone woken the
     next morning, turns to the new day's word when it is looked at again */
  useEffect(() => {
    let shown = "";
    const today = () => {
      const day = localDay(new Date());
      if (day === shown) return;
      shown = day;
      setGame(loadDay(day, ownKey));
      setDraft("");
      setNote("");
    };
    today();
    const seen = () => document.visibilityState === "visible" && today();
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("focus", today);
    return () => {
      document.removeEventListener("visibilitychange", seen);
      window.removeEventListener("focus", today);
    };
  }, []);
  const answer: VocabWord | null = useMemo(() => (game ? dailyAnswer(game.day) : null), [game]);
  const guesses = useMemo(() => game?.guesses ?? [], [game]);
  const hint = useMemo(
    () => (answer && game?.hint ? wordlineHint(answer, game.hint) : null),
    [answer, game]
  );
  const update = useCallback((change: Partial<WordlineDay>) => {
    setGame((g) => {
      if (!g) return g;
      const next = { ...g, ...change };
      saveDay(next, ownKey);
      return next;
    });
  }, []);
  const word = answer?.word ?? "";
  const length = word.length || 5;
  const list = useWordList(word.length);

  const won = guesses.includes(word);
  const over = won || guesses.length >= MAX_GUESSES;
  /* on a phone the answer sits under the keyboard: bring it up when the game ends, down to its Next
     line about tomorrow's word, which must clear the bar along the bottom (wordline.module.css, .next) */
  useEffect(() => {
    if (!over || window.innerWidth >= 960) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const to = side.current?.querySelector<HTMLElement>("[data-next]") ?? side.current;
    to?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "nearest" });
  }, [over]);
  const keys = useMemo(
    () => keyboardFeedback(guesses, word || " ".repeat(length)),
    [guesses, word, length]
  );
  const given = useMemo(() => {
    const m = new Map<number, string>();
    if (hint?.letters) hint.positions.forEach((p, i) => m.set(p, hint.letters![i]));
    return m;
  }, [hint]);

  const press = useCallback(
    (key: string) => {
      if (!answer || over) return;
      if (key === "enter") {
        if (draft.length < length) {
          setNote(`The word has ${length} letters`);
          setShake((n) => n + 1);
          buzz();
          return;
        }
        if (list === null) {
          setNote("One moment");
          return;
        }
        if (
          draft !== word &&
          !findWord(draft) &&
          list !== "any" &&
          !list.has(draft.toUpperCase())
        ) {
          setNote("Not in the word list");
          setShake((n) => n + 1);
          buzz();
          return;
        }
        update({ guesses: [...guesses, draft] });
        setDraft("");
        setNote("");
        return;
      }
      if (key === "back") {
        setDraft((d) => d.slice(0, -1));
        setNote("");
        return;
      }
      if (/^[a-z]$/.test(key) && draft.length < length) {
        setDraft((d) => d + key);
        setNote("");
      }
    },
    [answer, over, draft, length, list, word, guesses, update]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (e.key === "Enter") {
        if (t?.tagName === "BUTTON" && !t.dataset.key) return;
        e.preventDefault();
        press("enter");
      } else if (e.key === "Backspace") press("back");
      else if (/^[a-zA-Z]$/.test(e.key)) press(e.key.toLowerCase());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press]);

  const take = (kind: PartKind) => {
    if (!answer || hint || !hintOpen(guesses.length) || over) return;
    if (!wordlineHint(answer, kind)) return;
    update({ hint: kind });
    // the three buttons are gone: what the hint says takes the keyboard, and is read
    passFocus(() => told.current);
  };

  if (!answer) return <div className={`${lib.library} ${styles.page}`} />;

  const rows = Array.from({ length: MAX_GUESSES }, (_, r) => r);
  const open = hintOpen(guesses.length);
  /* one line under the board: what just went wrong, else what the hint asks */
  const any = KINDS.some((k) => wordlineHint(answer, k));
  const ask = !any ? "This word has no hint" : open ? "Take one hint" : "Hint after two guesses";
  const line = note || (hint || over ? "" : ask);

  return (
    <div className={`${lib.library} ${styles.page}`}>
      <section className={`${lib.glass} ${styles.play}`} aria-label="Word Line">
        <header className={styles.top}>
          <p>
            <b>{length}</b> letters
          </p>
          <p>
            <b>{MAX_GUESSES - guesses.length}</b>{" "}
            {MAX_GUESSES - guesses.length === 1 ? "guess" : "guesses"} left
          </p>
        </header>

        <div
          className={styles.board}
          style={{ "--n": length } as CSSProperties}
          role="grid"
          aria-label="Guesses"
        >
          {rows.map((r) => {
            const done = guesses[r];
            const active = r === guesses.length && !over;
            const scored = done ? scoreGuess(done, word) : null;
            return (
              <div
                key={active ? `row ${r} ${shake}` : `row ${r}`}
                className={styles.row}
                role="row"
                data-shake={active && shake ? "" : undefined}
                aria-label={
                  done
                    ? `${done}: ${scored!.map((s, i) => `${done[i]} ${SAY[s]}`).join(", ")}`
                    : active && given.size
                      ? // letters of the hint stand in the row as if they had been typed
                        `Typed: ${draft || "nothing"}. Hint: ${[...given].map(([i, l]) => `${l} in place ${i + 1}`).join(", ")}`
                      : undefined
                }
              >
                {Array.from({ length }, (_, i) => {
                  if (done) return <Tile key={i} index={i} letter={done[i]} result={scored![i]} />;
                  if (active) {
                    const typed = draft[i];
                    return (
                      <Tile
                        key={i}
                        index={i}
                        letter={typed ?? given.get(i) ?? ""}
                        given={!typed && given.has(i)}
                      />
                    );
                  }
                  return <Tile key={i} index={i} letter="" />;
                })}
              </div>
            );
          })}
        </div>

        <p className={styles.note} data-ask={note ? undefined : ""} aria-live="polite">
          {line}
        </p>

        <div className={styles.hint}>
          {hint ? (
            <p ref={told} tabIndex={-1} className={styles.said}>
              <b>{hint.part}</b> {hint.meaning}
              {hint.origin ? <small> {hint.origin}</small> : null}
            </p>
          ) : (
            <div className={styles.picks} role="group" aria-label="Hint">
              {KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  disabled={!open || over || !wordlineHint(answer, k)}
                  onClick={() => take(k)}
                >
                  {KIND[k]}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={styles.keys} aria-label="Keyboard">
          {ROWS.map((row, i) => (
            <div key={row} className={styles.keyRow}>
              {i === 2 && (
                <button
                  type="button"
                  data-key="enter"
                  className={styles.wide}
                  onClick={() => press("enter")}
                >
                  Enter
                </button>
              )}
              {[...row].map((k) => (
                <button
                  key={k}
                  type="button"
                  data-key={k}
                  data-r={keys.get(k)}
                  onClick={() => press(k)}
                  aria-label={keys.get(k) ? `${k}, ${SAY[keys.get(k)!]}` : k}
                >
                  {k}
                </button>
              ))}
              {i === 2 && (
                <button
                  type="button"
                  data-key="back"
                  className={styles.wide}
                  onClick={() => press("back")}
                  aria-label="Delete"
                >
                  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                    <path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7z M12.5 9.5l5 5 M17.5 9.5l-5 5" />
                  </svg>
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      <section ref={side} className={`${lib.glass} ${styles.side}`} aria-live="polite">
        {over ? (
          <>
            <h2 className={styles.answer}>{word}</h2>
            <p className={styles.result}>
              {won ? `Got it in ${guesses.length}` : "Out of guesses"}
            </p>
            <p className={styles.meaning}>{answer.meaning}</p>
            <ul className={styles.parts}>
              {breakdownOf(answer).map((line) => (
                <li
                  key={`${line.kind} ${line.part ?? "none"}`}
                  data-none={line.part ? undefined : ""}
                >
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
            <p className={styles.next} data-next>
              New word tomorrow
            </p>
          </>
        ) : (
          <>
            <h2>Rules</h2>
            <ul className={styles.rules}>
              <li>
                <span className={styles.swatch} data-r="correct" aria-hidden="true">
                  a
                </span>
                <b>Right letter, right place</b>
              </li>
              <li>
                <span className={styles.swatch} data-r="present" aria-hidden="true">
                  a
                </span>
                <b>In the word, other place</b>
              </li>
              <li>
                <span className={styles.swatch} data-r="absent" aria-hidden="true">
                  a
                </span>
                <b>Not in the word</b>
              </li>
            </ul>
            <p className={styles.small}>Every word comes from our SAT vocabulary questions.</p>
          </>
        )}
      </section>
    </div>
  );
}
