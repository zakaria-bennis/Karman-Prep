"use client";

// The flashcards, opened from the Library and from the study plan. One pile on the Library's glass
// (founder, 2026-12-27: "Cards that come back" and "Choose first", and a place on
// every card):
//   Top     one picker of four sets: Prefixes, Roots, Vocabulary, Transitions
//           (src/lib/vocabulary/flashcards.ts), with how many of its cards are back today. A set is cut into
//           packs of twenty, with nothing about packs on screen until one is done (founder, 2026-12-22).
//   Middle  the pile (CardPile.tsx): the cards that are back, then the pack.
//   Bottom  Not yet and Got it, with what is left and Undo between them. The left and right arrows do the same,
//           and so does a swipe; Space turns the card; Backspace is Undo.
// Not yet puts a card back under the pile and brings it back in two days (src/lib/vocabulary/returns.ts, kept by
// cardReturns.ts). An empty pile is the pack's end: the cards that will be back and when, the next pack, a round of
// Choose first (ChooseFirst.tsx), or any other pack by its number.
// Opened from the study plan it is one pile alone: no picker, and the day's next task after it.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { NextStep } from "./play/end-view";
import { addDayKey, dayStart } from "@/lib/dates/calendar-days";
import { useStill } from "@/lib/painting/useStill";
import { roundsOf } from "@/lib/vocabulary/choose";
import { cardById, deckCards } from "@/lib/vocabulary/flashcards";
import {
  BACK_PACK,
  DECKS,
  deckPack,
  packsIn,
  type DeckId,
  type DeckPack,
} from "@/lib/vocabulary/packs";
import {
  answer as answered,
  backOn,
  MOST_BACK,
  nextCard,
  pileOf,
  slipIn,
  type CardState,
  type Pile,
} from "@/lib/vocabulary/returns";
import { ownKey } from "./browserKeys";
import { CardPile, PILE_COPY, type PileHandle } from "./CardPile";
import { useReturns } from "./cardReturns";
import { ChooseFirst } from "./ChooseFirst";
import lib from "./library.module.css";
import end from "./flashcardsEnd.module.css";
import styles from "./flashcards.module.css";

/** Every word on this screen but the cards' own. */
const COPY = {
  decks: "Decks",
  cards: "Cards",
  undo: "Undo",
  over: "You finished the pack",
  overBack: "You finished the cards",
  overRound: "You finished the round",
  none: "No cards are back today",
  nextPack: "Next pack",
  nextRound: "Next round",
  other: "Pick another pack",
  done: "Done",
  pack: (n: number) => `Pack ${n}`,
  back: (n: number) => `${n} back`,
  backOn: (day: string) => `Back on ${day}`,
  more: (n: number) => `and ${n} more`,
  chooseType: "Choose the type",
  chooseMeaning: "Choose the meaning",
  chooseBoth: "Choose the answers",
  failed: "Your cards did not load",
  retry: "Try again",
} as const;
/** The most missed cards named at a pack's end. */
const NAMED = 8;
/** Two answers closer together than this are one double press, in ms. */
const TWICE = 350;

const KEY = "karman:flashcards:place:v3";
interface Place {
  deck: DeckId;
  /** The pack each set is at, by its id. */
  packs: Partial<Record<DeckId, string>>;
  /** What is left of each pack that was started. */
  piles: Record<string, Pile>;
}

function loadPlace(): Place {
  try {
    const v = JSON.parse(localStorage.getItem(ownKey(KEY)) ?? "null") as Partial<Place> | null;
    const piles: Record<string, Pile> = {};
    for (const [id, p] of Object.entries(v?.piles ?? {})) {
      // a card that has left the lists since is dropped
      const known = (ids: readonly string[]) => ids.filter((c) => cardById(c));
      const left = known(p.left);
      if (left.length) piles[id] = { left, missed: known(p.missed), all: known(p.all) };
    }
    return {
      deck: DECKS.find((d) => d.id === v?.deck)?.id ?? "prefixes",
      packs: v?.packs ?? {},
      piles,
    };
  } catch {
    return { deck: "prefixes", packs: {}, piles: {} };
  }
}

function savePlace(place: Place) {
  try {
    localStorage.setItem(ownKey(KEY), JSON.stringify(place));
  } catch {
    // storage blocked or full: the place lasts for this visit only
  }
}

const idsOf = (pack: DeckPack) =>
  deckCards(pack.deck)
    .slice(pack.start, pack.end)
    .map((c) => c.id);
const deckOf = (id: string) => cardById(id)?.deck;

function Icon({ name }: { name: "next" | "undo" | "got" | "not" }) {
  const d = {
    next: "M9 5l7 7-7 7",
    undo: "M9 6 4.5 10.5 9 15M5 10.5h9a5 5 0 0 1 0 10h-2.5",
    got: "M5 12.5l4.6 4.6L19 7.5",
    not: "M4.5 12a7.5 7.5 0 1 0 2.4-5.5M6.6 2.9v4h4",
  }[name];
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function FlashcardsPage({
  only,
  onLast,
  onDone,
  next,
}: {
  /** What the study plan gave, a pack's id or BACK_PACK for the cards that are back: nothing else can be reached from here. */
  only?: string;
  /** Its pile is empty. */
  onLast?: () => void;
  onDone?: () => void;
  /** What follows the pack on the student's day: its last button goes on to it. */
  next?: NextStep | null;
} = {}) {
  const still = useStill();
  const returns = useReturns();
  const { today, states, account } = returns;
  const place = useRef<Place>({ deck: "prefixes", packs: {}, piles: {} });
  const [deck, setDeck] = useState<DeckId>("prefixes");
  const [packId, setPackId] = useState<string>("prefixes-1");
  const [pile, setPile] = useState<Pile | null>(null);
  const [past, setPast] = useState<readonly { pile: Pile; id: string; was: CardState | null }[]>(
    []
  );
  const [returned, setReturned] = useState(0);
  const [lean, setLean] = useState<boolean | null>(null);
  const [rounds, setRounds] = useState<readonly string[][]>([]);
  /* which round is open; its missed cards once it is done */
  const [round, setRound] = useState<{ at: number; missed: string[] | null } | null>(null);
  const pileRef = useRef<PileHandle>(null);
  const title = useRef<HTMLHeadingElement>(null);

  const pack = deckPack(packId);
  const waiting = useMemo(() => backOn(states ?? {}, today), [states, today]);
  /* the cards that were back when they went into the pile: Got it makes one no longer due */
  const [back, setBack] = useState<ReadonlySet<string>>(new Set());
  const backFor = useCallback(
    (id: string) => {
      const from = only ? null : deckPack(id)?.deck;
      return waiting
        .filter((c) => cardById(c) && (!from || deckOf(c) === from))
        .slice(0, MOST_BACK);
    },
    [only, waiting]
  );

  const open = useCallback(
    (id: string, again = false) => {
      const p = deckPack(id);
      const due = backFor(id);
      const kept = again || id === BACK_PACK ? undefined : place.current.piles[id];
      const made = pileOf(due, p ? idsOf(p) : [], kept);
      setPackId(id);
      setPile(made);
      setBack(new Set(due));
      setPast([]);
      setRound(null);
      setLean(null);
      if (p) {
        setDeck(p.deck);
        if (!only) {
          place.current.deck = p.deck;
          place.current.packs[p.deck] = id;
        }
        place.current.piles[id] = made;
        savePlace(place.current);
      }
    },
    [backFor, only]
  );

  // the first pile, as soon as this device's own copy is read; the cards that are back alone wait for the
  // account when the device knows of none
  const opened = useRef(false);
  const alone = only === BACK_PACK;
  useEffect(() => {
    if (opened.current || !states) return;
    if (alone && account !== "read" && !waiting.length) return;
    opened.current = true;
    place.current = loadPlace();
    const at = place.current;
    open(only ?? at.packs[at.deck] ?? `${at.deck}-1`);
  }, [states, account, alone, waiting.length, only, open]);

  // the account knew of more cards that are back: they go in right under the top one
  const slipped = useRef(false);
  useEffect(() => {
    if (account !== "read" || !opened.current || slipped.current || !pile) return;
    slipped.current = true;
    const due = backFor(packId);
    const more = slipIn(pile, due);
    if (more === pile) return;
    setPile(more);
    setBack(new Set([...back, ...due]));
  }, [account, pile, packId, backFor, back]);

  const over = !!pile && !pile.left.length;
  const keepPile = (now: Pile) => {
    setPile(now);
    if (!pack) return;
    const at = place.current;
    if (now.left.length) at.piles[packId] = now;
    else {
      // a pack that is done opens at the one after it next time
      delete at.piles[packId];
      const after = packsIn(pack.deck)[pack.number];
      if (!only && after) at.packs[pack.deck] = after.id;
    }
    if (now.left.length && !only) at.packs[pack.deck] = packId;
    savePlace(at);
  };

  /* a double press was two answers, the second one for a card nobody saw */
  const pressed = useRef({ got: false, at: -Infinity });
  const press = (got: boolean, at: number) => {
    if (got === pressed.current.got && at - pressed.current.at < TWICE) return;
    pressed.current = { got, at };
    pileRef.current?.answer(got);
  };
  const onAnswer = (got: boolean) => {
    const id = pile?.left[0];
    if (!pile || id === undefined) return;
    const was = states?.[id];
    const to = nextCard(was, got, today);
    setPast([...past, { pile, id, was: was ?? null }]);
    if (to !== was) returns.keep(id, to);
    setLean(null);
    keepPile(answered(pile, got));
  };
  const undo = () => {
    const last = past[past.length - 1];
    if (!last || round) return;
    setPast(past.slice(0, -1));
    returns.keep(last.id, last.was);
    // cards that came in from the account since then stay in it
    keepPile(slipIn(last.pile, [...back]));
    setReturned(returned + 1);
  };

  const said = useRef(false);
  useEffect(() => {
    if (!only || !over || said.current) return;
    said.current = true;
    onLast?.();
  }, [only, over, onLast]);
  useEffect(() => {
    // the button that was pressed is gone: a keyboard and a screen reader go on from here
    if (over && (!round || round.missed)) title.current?.focus();
  }, [over, round]);

  useEffect(() => {
    if (!pile || over) return;
    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.tagName === "SELECT" || t.tagName === "INPUT" || t.isContentEditable);
    };
    /* Space always turns the card, even with Got it or Not yet focused: the button's own press (which comes
       on key up) is held back so Space never answers a card */
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
      // the set that is open is no button to press again: Enter there turns the card, too
      const onControl = !!(e.target as HTMLElement | null)?.closest?.(
        "button:not([aria-pressed=true]), a, [role=tab]"
      );
      if (e.key === " " || (e.key === "Enter" && !onControl)) {
        e.preventDefault();
        if (!e.repeat) pileRef.current?.turn();
      } else if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && !e.repeat) {
        e.preventDefault();
        press(e.key === "ArrowRight", e.timeStamp);
      } else if (e.key === "Backspace" && !e.repeat) {
        e.preventDefault();
        undo();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " " && !typing(e)) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
    };
  });

  const choose = (to: DeckId) => {
    if (to !== deck || over) open(place.current.packs[to] ?? `${to}-1`);
  };
  const startRounds = () => {
    if (!pile) return;
    setRounds(roundsOf(pile.all, pile.missed));
    setRound({ at: 0, missed: null });
  };

  const inRound = round && !round.missed;
  const ended = over && !inRound;
  const missed = round?.missed ?? pile?.missed ?? [];
  const after = pack && packsIn(pack.deck)[pack.number];
  const kinds = new Set((pile?.all ?? []).map((id) => deckOf(id) === "transitions"));
  const chooseName =
    kinds.size > 1 ? COPY.chooseBoth : kinds.has(true) ? COPY.chooseType : COPY.chooseMeaning;
  const day = dayStart(addDayKey(today, 2)).toLocaleDateString("en-US", { weekday: "long" });
  const goOn = only
    ? {
        name: next ? `Next: ${next.name}` : COPY.done,
        go: () => {
          onDone?.();
          next?.go();
        },
      }
    : after && { name: COPY.nextPack, go: () => open(after.id) };
  const more = round && rounds[round.at + 1];

  return (
    <div className={`${lib.library} ${styles.page}`}>
      <section
        className={`${lib.glass} ${styles.stage}`}
        data-only={only ? "" : undefined}
        aria-label={alone ? COPY.cards : DECKS.find((d) => d.id === deck)?.label}
      >
        {!only && (
          <div className={styles.decks} role="group" aria-label={COPY.decks}>
            {DECKS.map((d) => {
              const n = Math.min(MOST_BACK, waiting.filter((id) => deckOf(id) === d.id).length);
              return (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={deck === d.id}
                  onClick={() => choose(d.id)}
                >
                  <span>{d.label}</span>
                  {n > 0 && <small>{COPY.back(n)}</small>}
                </button>
              );
            })}
          </div>
        )}

        {!pile &&
          (alone && account === "failed" ? (
            <div className={end.over} role="alert">
              <h2>{COPY.failed}</h2>
              <button
                type="button"
                className={`${styles.step} ${styles.forward}`}
                onClick={returns.read}
              >
                {COPY.retry}
              </button>
            </div>
          ) : (
            <div className={styles.pile} aria-busy="true" />
          ))}

        {inRound && (
          <ChooseFirst
            key={round.at}
            ids={rounds[round.at]}
            still={still}
            onMiss={(id) => returns.keep(id, nextCard(states?.[id], false, today))}
            onOver={(ids) => setRound({ at: round.at, missed: ids })}
            onLeave={() => setRound(null)}
          />
        )}

        {ended && (
          <div className={end.over}>
            <h2 ref={title} tabIndex={-1}>
              {!pile.all.length
                ? COPY.none
                : round
                  ? COPY.overRound
                  : alone
                    ? COPY.overBack
                    : COPY.over}
            </h2>
            {missed.length > 0 && (
              <div className={end.soon}>
                <p>{COPY.backOn(day)}</p>
                <ul>
                  {missed.slice(0, NAMED).map((id) => (
                    <li key={id}>{cardById(id)?.card.front}</li>
                  ))}
                  {missed.length > NAMED && (
                    <li data-more="">{COPY.more(missed.length - NAMED)}</li>
                  )}
                </ul>
              </div>
            )}
            <div className={end.ways}>
              {more ? (
                <button
                  type="button"
                  className={`${styles.step} ${styles.forward}`}
                  onClick={() => setRound({ at: round.at + 1, missed: null })}
                >
                  <span>{COPY.nextRound}</span>
                  <Icon name="next" />
                </button>
              ) : null}
              {goOn && (
                <button
                  type="button"
                  className={`${styles.step} ${more ? "" : styles.forward}`}
                  onClick={goOn.go}
                >
                  <span>{goOn.name}</span>
                  {(!only || next) && <Icon name="next" />}
                </button>
              )}
              {!round && pile.all.length > 0 && (
                <button type="button" className={styles.step} onClick={startRounds}>
                  <span>{chooseName}</span>
                </button>
              )}
              {!round && past.length > 0 && (
                <button type="button" className={styles.step} onClick={undo}>
                  <Icon name="undo" />
                  <span>{COPY.undo}</span>
                </button>
              )}
            </div>
            {!only && pack && pack.of > 1 && (
              <div className={end.others} role="group" aria-label={COPY.other}>
                <p>{COPY.other}</p>
                {packsIn(pack.deck).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-label={COPY.pack(p.number)}
                    aria-current={p.id === packId || undefined}
                    onClick={() => open(p.id, p.id === packId)}
                  >
                    {p.number}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {pile && !over && (
          <>
            <CardPile
              key={packId}
              ref={pileRef}
              left={pile.left}
              back={back}
              still={still}
              returned={returned}
              onAnswer={onAnswer}
              onLean={setLean}
            />
            <nav className={styles.nav} aria-label={COPY.cards}>
              <button
                type="button"
                className={styles.step}
                data-lit={lean === false ? "" : undefined}
                onClick={(e) => press(false, e.timeStamp)}
              >
                <Icon name="not" />
                <span>{PILE_COPY.not}</span>
              </button>
              <div className={styles.mid}>
                <button
                  type="button"
                  className={styles.undo}
                  aria-label={COPY.undo}
                  disabled={!past.length}
                  onClick={undo}
                >
                  <Icon name="undo" />
                </button>
                <p className={styles.count} aria-live="polite">
                  <b>{pile.left.length}</b> left
                </p>
              </div>
              <button
                type="button"
                className={styles.step}
                data-lit={lean === true ? "" : undefined}
                onClick={(e) => press(true, e.timeStamp)}
              >
                <Icon name="got" />
                <span>{PILE_COPY.got}</span>
              </button>
            </nav>
          </>
        )}
      </section>
    </div>
  );
}
