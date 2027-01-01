"use client";
// The cards that changed level, over the ending (founder, 2026-12-24 and 25): one card at a time, quickly, each large and
// alone in a dark room, and the motion itself shows which way it went. Going up, a card gathers itself, leaps, spins
// round in its new metal and slams down in a flash of light. Going down, its light goes out, it turns away with its head
// hung and comes round in the lower metal, then lifts its head (scripts/art/skill-cards/change.js). Under it
// stands the skill's name in the same metal, which changes with the card and in the same mood. The ones that dropped go first, so it ends on a rise. A press or a key goes on to the
// next card, and from the last one to the ending under it (ActivityEnd.tsx). With less motion asked for, none of it
// plays. Where the 3D cards cannot be drawn, or are not ready in time, the cards' own pictures turn over instead.
import gsap from "gsap";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { prefersStill } from "@/lib/painting/motion";
import { RUN_TO_REACH } from "@/lib/play/mastery";
import { cardId } from "../cards/card";
import { CardPic } from "../cards/CardPic";
import { createCards, type CardEngine } from "../cards/engine";
import { practicedLevel } from "../skills72";
import type { Move } from "./SkillPill";
import c from "./cardChange.module.css";

/** How long the last card stays once its change is over, in seconds. */
const HOLD = 1.1;
/** How long a 3D card may still be in the making once it is due, in milliseconds. */
const PATIENCE = 2500;
/** The least room between the name and the sentence under it, and under that, in pixels (cardChange.module.css). */
const CLEAR = 14;
/** With many cards each goes a little quicker, up to this many times. */
const paceOf = (n: number) => Math.min(1.6, 1 + Math.max(0, n - 4) * 0.12);

/** Under a card whose level is at risk, or safe again. */
const riskLine = (m: Move) =>
  m.risk === "at"
    ? `At risk: get it right next time to keep ${practicedLevel(m.to)}.`
    : `${practicedLevel(m.to)} is safe again.`;

/** What a screen reader hears, for each card. */
const told = (m: Move) =>
  m.from === m.to
    ? `${m.skill}: ${riskLine(m)}`
    : m.to > m.from
      ? `${m.skill}: up to ${practicedLevel(m.to)}.`
      : `${m.skill}: down to ${practicedLevel(m.to)}. ${RUN_TO_REACH[m.from]} right in a row in a set brings ${practicedLevel(m.from)} back.`;

const wayOf = (m: Move) =>
  m.to > m.from ? "up" : m.to < m.from ? "down" : m.risk === "saved" ? "saved" : "risk";

type Scene = { moves: Move[]; at: number; onNext: () => void };

/** The cards in 3D, the one at `at` playing. Calls `onLate` when they cannot be. */
function Cards3D({
  moves,
  at,
  open,
  line,
  onNext,
  onLate,
}: Scene & {
  open: boolean;
  /** The sentence under the name, when there is one: it stands clear of the name's last line. */
  line: RefObject<HTMLParagraphElement | null>;
  onLate: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const calls = useRef({ onNext, onLate });
  useEffect(() => {
    calls.current = { onNext, onLate };
  });
  const engine = useRef<Promise<CardEngine | null>>(Promise.resolve(null));
  const ready = useRef(new Map<number, Promise<boolean>>());
  const list = useRef(moves);
  /** What the last sentence took under its name, kept for a name on its way out. */
  const room = useRef(0);

  /** Has a card's change made ready, once. One card alone is seen at its finest. */
  const prepare = useRef((i: number) => {
    const m = list.current[i];
    const id = m && cardId(m.skill);
    if (!id) return Promise.resolve(false);
    const made =
      ready.current.get(i) ??
      engine.current.then((e) =>
        e ? e.prepareChange(id, m.from, m.to, list.current.length === 1) : false
      );
    ready.current.set(i, made);
    return made;
  });

  // made ready as soon as the ending is up, well before the scene opens
  useEffect(() => {
    const box = host.current;
    if (!box) return;
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "display:block;width:100%;height:100%";
    box.append(canvas);
    let made: CardEngine | undefined;
    let gone = false;
    const waiting = ready.current;
    engine.current = createCards(canvas, { keep: 16 }).then(
      (e) => {
        made = e;
        if (gone) e.dispose();
        return gone ? null : e;
      },
      () => null
    );
    void prepare.current(0);
    void prepare.current(1);
    // a phone can take the drawing away: the cards' own pictures play the rest
    canvas.addEventListener("webglcontextlost", () => !gone && calls.current.onLate());
    return () => {
      gone = true;
      made?.dispose();
      waiting.clear();
      canvas.remove();
    };
  }, []);

  useEffect(() => {
    const box = host.current;
    if (!open || !box) return;
    let gone = false;
    let turn = 0;
    const late = new Promise<false>((r) => window.setTimeout(() => r(false), PATIENCE));
    void Promise.race([prepare.current(at), late]).then(async (ok) => {
      const e = ok && (await engine.current);
      if (gone) return;
      if (!e) return calls.current.onLate();
      void prepare.current(at + 1);
      const of = (m: Move) => ({ id: cardId(m.skill)!, from: m.from, to: m.to, risk: m.risk });
      const now = list.current[at];
      const change = { ...of(now), before: at > 0 ? of(list.current[at - 1]) : undefined };
      const pace = paceOf(list.current.length);
      const last = at === list.current.length - 1;
      const { over } = e.beats[wayOf(now)];
      const start = performance.now();
      let passed = false;
      let foot = -1;
      const frame = (time: number) => {
        if (gone) return;
        turn = requestAnimationFrame(frame);
        const t = Math.max(0, (time - start) / 1000) * pace;
        // never under 1.5: the edge of a leaning card would be a staircase
        const sharp = Math.max(1.5, Math.min(window.devicePixelRatio || 1, 1.8));
        const w = Math.round(box.clientWidth * sharp);
        const h = Math.round(box.clientHeight * sharp);
        try {
          if (w && h) {
            const said = line.current;
            if (said) room.current = (said.offsetHeight + CLEAR * 2) * sharp;
            e.change(change, t, w, h, room.current);
            const ends = said && e.nameFoot?.(change.id, w, h, room.current);
            if (ends && Math.round(ends / sharp) !== foot) {
              foot = Math.round(ends / sharp);
              said.style.setProperty("--foot", `${foot}px`);
            }
          }
        } catch {
          gone = true;
          return calls.current.onLate();
        }
        if (!passed && t >= over + (last ? HOLD * pace : 0)) {
          passed = true;
          calls.current.onNext();
        }
      };
      turn = requestAnimationFrame(frame);
    });
    return () => {
      gone = true;
      cancelAnimationFrame(turn);
    };
  }, [open, at, line]);

  return <div ref={host} className={c.canvas} aria-hidden="true" />;
}

/** The same, one card at a time, with the cards' own pictures. */
function CardsFlat({ moves, at, onNext }: Scene) {
  const card = useRef<HTMLSpanElement>(null);
  const name = useRef<HTMLElement>(null);
  const next = useRef(onNext);
  useEffect(() => {
    next.current = onNext;
  });
  const m = moves[at];
  const way = wayOf(m);
  const last = at === moves.length - 1;
  useLayoutEffect(() => {
    const line = gsap.timeline({ onComplete: () => next.current() });
    line.fromTo(
      card.current,
      { xPercent: 130, rotation: -10 },
      { xPercent: 0, rotation: 0, duration: 0.3, ease: "power3.out" }
    );
    if (way === "risk" || way === "saved") {
      const at = way === "risk";
      line
        .to(card.current, { rotation: at ? 13 : -4, duration: 0.16, ease: "power2.out" })
        .to(card.current, { rotation: 0, duration: 1.2, ease: "elastic.out(1, 0.3)" })
        .fromTo(
          name.current,
          { "--lit": at ? 1 : 0.74 },
          { "--lit": at ? 0.74 : 1.1, duration: 0.6 },
          "<"
        );
    } else if (way === "up")
      line
        .to(card.current, { scale: 0.93, duration: 0.24, ease: "power2.out" })
        .to(card.current, { y: -60, scale: 1.1, duration: 0.28, ease: "power2.out" })
        .to(card.current, { rotationY: 180, duration: 0.42, ease: "power2.inOut" }, "<")
        .to(card.current, { y: 0, scale: 1, duration: 0.2, ease: "power3.in" })
        .fromTo(name.current, { "--turned": "0%" }, { "--turned": "100%", duration: 0.35 })
        .fromTo(name.current, { "--lit": 2.2 }, { "--lit": 1, duration: 0.6 }, "<")
        .fromTo(name.current, { scale: 0.96 }, { scale: 1.04, duration: 0.3 }, "<");
    else
      line
        .fromTo([card.current, name.current], { "--lit": 1 }, { "--lit": 0.45, duration: 0.35 })
        .to(
          card.current,
          { rotationY: 180, y: 10, rotation: -5, scale: 0.92, duration: 0.7 },
          "<0.2"
        )
        .to(name.current, { "--turned": "100%", y: 6, rotation: 1.5, duration: 0.8 }, "<")
        .to(card.current, {
          "--lit": 0.85,
          rotation: 0,
          y: 0,
          scale: 0.96,
          duration: 0.6,
          delay: 0.25,
        })
        .to(name.current, { "--lit": 0.85, rotation: 0, y: 3, duration: 0.6 }, "<");
    line.to({}, { duration: last ? HOLD + 0.8 : 0.6 });
    line.timeScale(paceOf(moves.length));
    return () => void line.revert();
  }, [last, moves.length, way]);
  return (
    <div className={c.flat} aria-hidden="true">
      <span className={c.turn} ref={card}>
        <CardPic skill={m.skill} level={m.from} atRisk={way === "risk"} eager />
        <CardPic skill={m.skill} level={m.to} eager />
      </span>
      <b ref={name} data-from={m.from} data-to={m.to} data-long={m.skill.length > 20 || undefined}>
        {m.skill}
      </b>
    </div>
  );
}

export function CardChange({
  moves,
  after,
  onDone,
}: {
  /** Only the skills whose level changed. */
  moves: Move[];
  /** Seconds after the ending begins. */
  after: number;
  onDone: () => void;
}) {
  const veil = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLParagraphElement>(null);
  // the ones that dropped first, so it ends on a rise
  const [order] = useState(() => [...moves].sort((a, b) => a.to - a.from - (b.to - b.from)));
  const [open, setOpen] = useState(false);
  const [flat, setFlat] = useState(false);
  const [at, setAt] = useState(0);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);
  const ended = useRef(false);
  const next = () => {
    if (at < order.length - 1) return setAt(at + 1);
    if (ended.current) return;
    ended.current = true;
    const v = veil.current;
    if (!v) return done.current();
    gsap.to(v, { opacity: 0, duration: 0.35, ease: "power2.in", onComplete: () => done.current() });
  };
  const still = prefersStill();

  useEffect(() => {
    if (still) return done.current();
    const t = window.setTimeout(() => setOpen(true), after * 1000);
    return () => window.clearTimeout(t);
  }, [after, still]);
  useEffect(() => {
    if (open) veil.current?.focus({ preventScroll: true });
  }, [open]);

  if (still) return null;
  const scene = { moves: order, at, onNext: next };
  return (
    <div
      ref={veil}
      className={c.veil}
      data-open={open || undefined}
      role="dialog"
      aria-modal={open || undefined}
      aria-label={order.length > 1 ? "Your cards changed" : "Your card changed"}
      tabIndex={-1}
      onClick={() => open && next()}
      onKeyDown={(e) => {
        // Tab too stays here: the buttons of the ending under it are out of sight
        if (!open || !["Enter", " ", "Escape", "Tab"].includes(e.key)) return;
        e.preventDefault();
        if (e.key === "Tab") return;
        e.stopPropagation();
        next();
      }}
    >
      {!flat && <Cards3D {...scene} open={open} line={line} onLate={() => setFlat(true)} />}
      {flat && open && <CardsFlat key={at} {...scene} />}
      {open && order[at].risk && (
        <p
          key={order[at].skill}
          ref={line}
          className={c.line}
          data-flat={flat || undefined}
          aria-hidden="true"
        >
          {riskLine(order[at])}
        </p>
      )}
      <ul className="sr-only">
        {order.map((m) => (
          <li key={m.skill}>{told(m)}</li>
        ))}
      </ul>
    </div>
  );
}
