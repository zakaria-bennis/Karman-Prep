"use client";
// A skill's card changes metal (founder, 2026-12-24: the change "should be a whole kind of cutscene", with feeling for
// going up and for going down, and nothing breaking apart). The screen goes dark and the card stands in it. One card
// that changed has the scene to itself: going up, the new metal is poured over the old and sets; going down, it
// drains off and the metal under it is left. A first card turns once and comes round in Bronze. Several at once (a
// Daily 10) stand side by side and turn over one after another, the ones that dropped first, so it ends on a rise.
// Then the words, and it goes on by itself; a press or a key goes on sooner. The ending under it (ActivityEnd.tsx)
// then shows the new level. With less motion asked for, none of it plays. Where the 3D cards cannot be drawn, or are not
// ready in time, one card turns over the same way as several.
import gsap from "gsap";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { prefersStill } from "@/lib/painting/motion";
import { RUN_TO_REACH } from "@/lib/play/mastery";
import { cardId } from "../cards/card";
import { CardPic } from "../cards/CardPic";
import { createCards, type CardEngine } from "../cards/engine";
import { LEVELS } from "../skills72";
import type { Activity } from "./end-view";
import type { Move } from "./SkillPill";
import c from "./cardChange.module.css";

/** How long the words stay before it goes on, in seconds: long enough to read them twice. */
const HOLD = 3.4;
/** How long the 3D card may still be in the making once the scene should open, in milliseconds. */
const PATIENCE = 2500;
/** When the words come in, in seconds: as the new metal has set. */
const SAY = { up: 3, down: 2.65, first: 1.75 };
/** The first card's turn: when it begins and how long it takes. */
const TURN = { at: 0.55, takes: 1.25 };

const eased = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * t * (t * (6 * t - 15) + 10);
};

/** Why it moved, as the level rule has it (src/lib/play/mastery.ts). */
function because(move: Move, activity: Activity): string {
  if (move.to < move.from)
    return `Missed in today’s Daily 10. ${RUN_TO_REACH[move.from]} right in a row in a set brings ${LEVELS[move.from]} back.`;
  return activity === "daily"
    ? "All right in today’s Daily 10"
    : `${RUN_TO_REACH[move.to]} right in a row`;
}
const named = (move: Move) =>
  move.to < move.from ? `${LEVELS[move.to]} for now` : LEVELS[move.to];

/** The one card in 3D. Calls `onLate` when it cannot be, `onSay` when its words are due. */
function OneCard({
  move,
  open,
  onSay,
  onLate,
}: {
  move: Move;
  open: boolean;
  onSay: () => void;
  onLate: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const calls = useRef({ onSay, onLate });
  useEffect(() => {
    calls.current = { onSay, onLate };
  });
  const id = cardId(move.skill);
  const { from, to } = move;
  const made = useRef<Promise<CardEngine | null>>(Promise.resolve(null));

  // made ready as soon as the ending is up, well before the scene opens
  useEffect(() => {
    const box = host.current;
    if (!box || !id) return calls.current.onLate();
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "display:block;width:100%;height:100%";
    box.append(canvas);
    let engine: CardEngine | undefined;
    let gone = false;
    made.current = createCards(canvas, { keep: 8 }).then(
      async (e) => {
        engine = e;
        if (gone) return null;
        const ready = from
          ? await e.preparePour(id, from, to)
          : (await Promise.all([e.want(id, 0, true, true), e.want(id, to, true, true)])).every(
              Boolean
            );
        return ready && !gone ? e : null;
      },
      () => null
    );
    return () => {
      gone = true;
      engine?.dispose();
      canvas.remove();
    };
  }, [id, from, to]);

  useEffect(() => {
    const box = host.current;
    if (!open || !box || !id) return;
    let gone = false;
    let turn = 0;
    const late = new Promise<null>((r) => window.setTimeout(() => r(null), PATIENCE));
    void Promise.race([made.current, late]).then((engine) => {
      if (gone) return;
      if (!engine) return calls.current.onLate();
      const start = performance.now();
      const say = !from ? SAY.first : to > from ? SAY.up : SAY.down;
      let said = false;
      const frame = (now: number) => {
        if (gone) return;
        turn = requestAnimationFrame(frame);
        const t = Math.max(0, (now - start) / 1000);
        const sharp = Math.min(window.devicePixelRatio || 1, 1.6);
        const w = Math.round(box.clientWidth * sharp);
        const h = Math.round(box.clientHeight * sharp);
        if (!w || !h) return;
        if (from) engine.pour(id, from, to, t, w, h);
        else {
          const u = eased((t - TURN.at) / TURN.takes);
          engine.begin(w, h);
          engine.card(
            id,
            u < 0.5 ? 0 : to,
            {
              x: w / 2,
              y: h * 0.4,
              h: Math.min(h * 0.55, w * 1.08),
              yaw: 0.1 + u * Math.PI * 2,
              pitch: -0.04,
              dim: Math.min(1, t / 0.35),
            },
            now / 1000
          );
        }
        if (!said && t >= say) {
          said = true;
          calls.current.onSay();
        }
      };
      turn = requestAnimationFrame(frame);
    });
    return () => {
      gone = true;
      cancelAnimationFrame(turn);
    };
  }, [open, id, from, to]);

  return <div ref={host} className={c.canvas} aria-hidden="true" />;
}

/** Columns and rows for `n` cards, on a tall screen and on a wide one. */
function gridOf(n: number) {
  const tall = n === 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4;
  const wide = Math.min(n, n > 5 ? Math.ceil(n / 2) : 5);
  return {
    "--tall-c": tall,
    "--tall-r": Math.ceil(n / tall),
    "--wide-c": wide,
    "--wide-r": Math.ceil(n / wide),
  } as CSSProperties;
}

/** Cards side by side, each turning over from its old metal to its new one. */
function Several({ moves, onSay }: { moves: Move[]; onSay: () => void }) {
  const list = useRef<HTMLUListElement>(null);
  const say = useRef(onSay);
  useEffect(() => {
    say.current = onSay;
  });
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const cards = gsap.utils.toArray<HTMLElement>("li", el);
    const gap = Math.min(0.42, 2.4 / cards.length);
    const line = gsap.timeline({ onComplete: () => say.current() });
    line.fromTo(
      cards,
      { y: 34, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.45, stagger: 0.05, ease: "power3.out" }
    );
    cards.forEach((card, i) => {
      const up = card.dataset.way === "up";
      const turner = card.querySelector("[data-turn]");
      const when = 0.75 + i * gap;
      line
        .to(
          turner,
          { rotationY: up ? 180 : -180, duration: up ? 0.7 : 0.9, ease: "power2.inOut" },
          when
        )
        .to(card, { y: up ? -14 : 7, duration: 0.32, ease: "power2.out" }, when)
        .to(card, { y: 0, duration: 0.5, ease: up ? "bounce.out" : "power2.inOut" }, when + 0.36)
        .call(() => card.setAttribute("data-turned", ""), [], when + 0.4);
    });
    return () => void line.kill();
  }, []);
  return (
    <ul ref={list} className={c.several} style={gridOf(moves.length)}>
      {moves.map((m) => (
        <li key={m.skill} data-way={m.to > m.from ? "up" : "down"}>
          <span className={c.turn} data-turn>
            <CardPic skill={m.skill} level={m.from} eager />
            <CardPic skill={m.skill} level={m.to} eager />
          </span>
          {moves.length > 1 && (
            <>
              <b>{m.skill}</b>
              <small>{named(m)}</small>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

export function CardChange({
  moves,
  activity,
  after,
  onDone,
}: {
  /** Only the skills whose level changed. */
  moves: Move[];
  activity: Activity;
  /** Seconds after the ending begins. */
  after: number;
  onDone: () => void;
}) {
  const veil = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [flat, setFlat] = useState(moves.length > 1);
  const [said, setSaid] = useState(false);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);
  const ended = useRef(false);
  const end = useRef(() => {
    if (ended.current) return;
    ended.current = true;
    const v = veil.current;
    if (!v) return done.current();
    gsap.to(v, { opacity: 0, duration: 0.35, ease: "power2.in", onComplete: () => done.current() });
  });
  const still = prefersStill();

  useEffect(() => {
    if (still) return done.current();
    const t = window.setTimeout(() => setOpen(true), after * 1000);
    return () => window.clearTimeout(t);
  }, [after, still]);

  useEffect(() => {
    if (!open) return;
    veil.current?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    if (!said) return;
    const t = window.setTimeout(() => end.current(), HOLD * 1000);
    return () => window.clearTimeout(t);
  }, [said]);

  if (still) return null;
  const one = moves[0];
  // the ones that dropped first, so it ends on a rise
  const inOrder = [...moves].sort((a, b) => a.to - a.from - (b.to - b.from));
  const up = moves.filter((m) => m.to > m.from).length;
  const down = moves.length - up;
  const sum = [up && `${up} up`, down && `${down} down`].filter(Boolean).join(", ");
  return (
    <div
      ref={veil}
      className={c.veil}
      data-open={open || undefined}
      role="dialog"
      aria-modal={open || undefined}
      aria-label={moves.length > 1 ? "Your cards changed" : `${one.skill}: ${named(one)}`}
      tabIndex={-1}
      onClick={() => open && end.current()}
      onKeyDown={(e) => {
        if (!open || !["Enter", " ", "Escape"].includes(e.key)) return;
        e.preventDefault();
        e.stopPropagation();
        end.current();
      }}
    >
      {!flat && (
        <OneCard move={one} open={open} onSay={() => setSaid(true)} onLate={() => setFlat(true)} />
      )}
      {flat && open && <Several moves={inOrder} onSay={() => setSaid(true)} />}
      <div className={c.words} data-said={said || undefined} data-way={up ? "up" : "down"}>
        {moves.length > 1 ? (
          <>
            <h2>{sum}</h2>
            <p>From today&rsquo;s Daily 10</p>
          </>
        ) : (
          <>
            <small>{one.skill}</small>
            <h2>{named(one)}</h2>
            <p>{because(one, activity)}</p>
          </>
        )}
      </div>
    </div>
  );
}
