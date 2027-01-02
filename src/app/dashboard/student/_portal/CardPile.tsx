"use client";

// The pile of flashcards: the top card turns over on a tap, follows the finger, and is let go to the right
// (Got it) or to the left (Not yet, and in under the others). Under 90 px and without a flick it springs back.
// What an answer means is the page's (Flashcards.tsx); this only shows it and asks for it.
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { cardById, type Flashcard } from "@/lib/vocabulary/flashcards";
import { Back, Front } from "./CardFaces";
import { passFocus } from "./keepFocus";
import styles from "./flashcards.module.css";

export const PILE_COPY = {
  got: "Got it",
  not: "Not yet",
  turnOver: "Turn over",
  turnBack: "Turn back to the front",
  backToday: "Back today",
} as const;

/** How far a card is let go, in px, or how fast, in px a ms once it has moved at all. */
const FAR = 90;
const FLICK = 0.5;
const SHOWN = 3;

export interface PileHandle {
  /** Turns the top card over. */
  turn: () => void;
  /** Sends the top card off, as its button does. */
  answer: (got: boolean) => void;
}

interface Gone {
  n: number;
  card: Flashcard;
  got: boolean;
  flipped: boolean;
  /** Where the finger let it go. */
  from: string;
}

export function CardPile({
  ref,
  left,
  back,
  still,
  returned,
  onAnswer,
  onLean,
}: {
  ref: Ref<PileHandle>;
  left: readonly string[];
  /** The cards that came back today. */
  back: ReadonlySet<string>;
  still: boolean;
  /** Counts up each time an answer is taken back: the card comes in from the side it left by. */
  returned: number;
  onAnswer: (got: boolean) => void;
  /** Which answer letting go would give now. */
  onLean: (way: boolean | null) => void;
}) {
  const top = left[0];
  const [flippedId, setFlippedId] = useState<string | null>(null);
  const flipped = flippedId === top;
  const [gone, setGone] = useState<Gone | null>(null);
  const topEl = useRef<HTMLButtonElement>(null);
  const pileEl = useRef<HTMLDivElement>(null);
  const ghostEl = useRef<HTMLDivElement>(null);
  const hadFocus = useRef(false);
  const draggedAt = useRef(-1000);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    on: boolean;
    trail: [number, number][];
  } | null>(null);

  const lay = (dx: number, dy: number) => {
    const el = topEl.current;
    const pile = pileEl.current;
    if (!el || !pile) return;
    const turn = still ? 0 : Math.max(-9, Math.min(9, dx / 26));
    el.style.transform = dx || dy ? `translate(${dx}px, ${dy * 0.35}px) rotate(${turn}deg)` : "";
    pile.style.setProperty("--lift", String(Math.min(1, Math.abs(dx) / FAR)));
    pile.style.setProperty("--right", String(Math.max(0, Math.min(1, dx / FAR))));
    pile.style.setProperty("--left", String(Math.max(0, Math.min(1, -dx / FAR))));
    onLean(dx >= FAR ? true : dx <= -FAR ? false : null);
  };

  const send = (got: boolean) => {
    const card = top === undefined ? undefined : cardById(top)?.card;
    if (!card) return;
    const from = topEl.current?.style.transform || "none";
    hadFocus.current = document.activeElement === topEl.current;
    lay(0, 0);
    setGone((g) => ({ n: (g?.n ?? 0) + 1, card, got, flipped, from }));
    setFlippedId(null);
    onAnswer(got);
  };

  useImperativeHandle(ref, () => ({
    turn: () => setFlippedId(flipped ? null : (top ?? null)),
    answer: send,
  }));

  // a keyboard that was on the card goes on from the next one
  useEffect(() => {
    if (hadFocus.current) topEl.current?.focus({ preventScroll: true });
    hadFocus.current = false;
  }, [top]);

  // the card that was answered, on its way
  useLayoutEffect(() => {
    const el = ghostEl.current;
    if (!gone || !el) return;
    // a test's page has no animations: the card is simply gone
    if (!el.animate) return setGone(null);
    const w = pileEl.current?.offsetWidth ?? 600;
    const { from } = gone;
    const out = still
      ? el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: "both" })
      : gone.got
        ? el.animate(
            [
              { transform: from, opacity: 1 },
              {
                transform: `translate(${w * 1.1 + 60}px, -30px) rotate(13deg)`,
                opacity: 1,
                offset: 0.8,
              },
              { transform: `translate(${w * 1.2 + 60}px, -34px) rotate(14deg)`, opacity: 0 },
            ],
            { duration: 420, easing: "cubic-bezier(.3,.6,.5,1)", fill: "both" }
          )
        : el.animate(
            [
              { transform: from, zIndex: 20, easing: "cubic-bezier(.3,.6,.5,1)" },
              {
                transform: `translate(${-w * 0.62}px, 10px) rotate(-8deg) scale(.96)`,
                zIndex: 20,
                offset: 0.4,
                easing: "steps(1, jump-start)",
              },
              {
                transform: `translate(${-w * 0.62}px, 10px) rotate(-8deg) scale(.96)`,
                zIndex: 0,
                offset: 0.401,
                easing: "cubic-bezier(.45,0,.2,1)",
              },
              { transform: "translateY(26px) scale(.91)", zIndex: 0 },
            ],
            { duration: 640, fill: "both" }
          );
    let on = true;
    out.finished.then(
      () => on && setGone((g) => (g?.n === gone.n ? null : g)),
      () => undefined
    );
    return () => {
      on = false;
      out.cancel();
    };
  }, [gone, still]);

  // the first answer taken back: Undo cannot be pressed any more
  useEffect(() => {
    if (returned) passFocus(() => topEl.current);
  }, [returned]);

  useLayoutEffect(() => {
    if (!returned || still) return;
    topEl.current?.animate?.(
      [
        { transform: "translate(110%, -20px) rotate(12deg)", opacity: 0 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 400, easing: "cubic-bezier(.16,1,.3,1)" }
    );
  }, [returned, still]);

  const letGo = (e: React.PointerEvent, cancelled: boolean) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    topEl.current?.removeAttribute("data-drag");
    if (!d.on) return;
    draggedAt.current = performance.now();
    const dx = e.clientX - d.x;
    const first = d.trail[0];
    const last = d.trail[d.trail.length - 1];
    const speed =
      first && last && last[0] > first[0] ? (last[1] - first[1]) / (last[0] - first[0]) : 0;
    const flicked = Math.abs(speed) > FLICK && Math.abs(dx) > 24 && speed * dx > 0;
    if (!cancelled && (Math.abs(dx) >= FAR || flicked)) send(dx > 0);
    else lay(0, 0);
  };

  const shown = left.slice(0, SHOWN);
  return (
    <div ref={pileEl} className={styles.pile} data-still={still ? "" : undefined}>
      {shown.map((id, i) => {
        const card = cardById(id)?.card;
        if (!card) return null;
        // on its way in under the pile, a card is not also in it
        const away = gone && !gone.got && gone.card.id === id;
        if (i > 0)
          return (
            <div
              key={id}
              className={styles.under}
              data-at={i}
              data-away={away ? "" : undefined}
              data-place={card.deck}
              aria-hidden="true"
            >
              <Front card={card} />
            </div>
          );
        return (
          <button
            key={id}
            ref={topEl}
            type="button"
            className={styles.card}
            data-flipped={flipped ? "" : undefined}
            data-away={away ? "" : undefined}
            aria-labelledby={`flashcard-${flipped ? "back" : "front"} flashcard-do`}
            onClick={() => {
              if (performance.now() - draggedAt.current < 400) return;
              setFlippedId(flipped ? null : id);
            }}
            onPointerDown={(e) => {
              if (drag.current || e.button !== 0) return;
              drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, trail: [] };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || d.id !== e.pointerId) return;
              const dx = e.clientX - d.x;
              const dy = e.clientY - d.y;
              if (!d.on) {
                if (Math.hypot(dx, dy) < 6) return;
                if (Math.abs(dy) > Math.abs(dx) * 1.2) return void (drag.current = null);
                d.on = true;
                e.currentTarget.setPointerCapture?.(d.id);
                e.currentTarget.setAttribute("data-drag", "");
              }
              d.trail.push([e.timeStamp, e.clientX]);
              if (d.trail.length > 5) d.trail.shift();
              lay(dx, dy);
            }}
            onPointerUp={(e) => letGo(e, false)}
            onPointerCancel={(e) => letGo(e, true)}
          >
            <Faces
              card={card}
              flipped={flipped}
              note={back.has(id) ? PILE_COPY.backToday : null}
              named
            />
            <span id="flashcard-do" hidden>
              {flipped ? PILE_COPY.turnBack : PILE_COPY.turnOver}
            </span>
            <span className={`${styles.tag} ${styles.tagGot}`} aria-hidden="true">
              {PILE_COPY.got}
            </span>
            <span className={`${styles.tag} ${styles.tagNot}`} aria-hidden="true">
              {PILE_COPY.not}
            </span>
          </button>
        );
      })}
      {gone && (
        <div
          key={`gone ${gone.n}`}
          ref={ghostEl}
          className={`${styles.card} ${styles.gone}`}
          data-flipped={gone.flipped ? "" : undefined}
          aria-hidden="true"
        >
          <Faces card={gone.card} flipped={gone.flipped} />
        </div>
      )}
    </div>
  );
}

/** Both faces, one in front of the other; the card's `data-flipped` turns them. */
export function Faces({
  card,
  flipped,
  note,
  named,
}: {
  card: Flashcard;
  flipped: boolean;
  note?: React.ReactNode;
  /** The top card's faces name its button. */
  named?: boolean;
}) {
  return (
    <>
      <span
        id={named ? "flashcard-front" : undefined}
        className={styles.face}
        data-place={card.deck}
        aria-hidden={flipped}
      >
        <Front card={card} note={note} />
      </span>
      <span
        id={named ? "flashcard-back" : undefined}
        className={`${styles.face} ${styles.back}`}
        data-place={card.deck}
        aria-hidden={!flipped}
      >
        <Back card={card} />
      </span>
    </>
  );
}
