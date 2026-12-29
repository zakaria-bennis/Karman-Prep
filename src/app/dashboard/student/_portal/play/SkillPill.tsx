"use client";
// Each skill an activity moved, played one after another inside one pill (founder, 2026-12-23): the skill's
// name, its card changing metal (CardPic.tsx), a sweep of light for which way it went (WaySweep.tsx), and the level's
// word turning over from the old one to the new, up or down. A thin line at the foot has one part a skill,
// filling as each plays. Played through once; after that a press shows the next one again.
// With less motion asked for, each is simply shown as it ended.
import { AnimatePresence, motion } from "framer-motion";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { prefersStill } from "@/lib/painting/motion";
import { CardPic } from "../cards/CardPic";
import { practicedLevel } from "../skills72";
import type { LevelMove } from "./end-view";
import { Rank, Sweep } from "./WaySweep";
import s from "./skillPill.module.css";

export type Move = LevelMove;

/** How long a skill is shown before its change, and after it, in milliseconds. */
const BEFORE = 650;
const AFTER = 2300;

export function SkillPill({
  moves,
  begin,
  before = BEFORE,
}: {
  moves: Move[];
  /** The pill is on screen and may play. */
  begin: boolean;
  before?: number;
}) {
  const [at, setAt] = useState(0);
  /** The skill on show has changed. */
  const [turned, setTurned] = useState(false);
  const pressed = useRef(false);
  const card = useRef<HTMLSpanElement>(null);
  const move = moves[Math.min(at, moves.length - 1)];
  const way = move.to > move.from ? "up" : move.to < move.from ? "down" : undefined;

  const { risk } = move;
  const leaning = risk === "at" ? turned : risk === "saved" && !turned;

  useEffect(() => {
    if (!begin) return;
    if (prefersStill()) return setTurned(true);
    const change = window.setTimeout(() => setTurned(true), before);
    const on =
      !pressed.current && at < moves.length - 1
        ? window.setTimeout(() => {
            setTurned(false);
            setAt(at + 1);
          }, before + AFTER)
        : undefined;
    return () => {
      window.clearTimeout(change);
      window.clearTimeout(on);
    };
  }, [begin, at, before, moves.length]);

  // up, the card leaps, turns once and lands; down, it sinks and rocks; at risk, it is knocked; saved, it stands up
  useEffect(() => {
    const el = card.current;
    if (!turned || !(way || risk) || !el || prefersStill()) return;
    const line = gsap.timeline();
    if (way === "up")
      line
        .to(el, { y: -18, scale: 1.3, duration: 0.26, ease: "power2.out" })
        .to(el, { rotationY: 360, duration: 0.55, ease: "power2.inOut" }, 0.06)
        .to(el, { y: 0, scale: 1, duration: 0.2, ease: "power2.in" }, 0.44)
        .to(el, { scaleY: 0.82, scaleX: 1.14, duration: 0.08 })
        .to(el, { scaleY: 1, scaleX: 1, duration: 0.55, ease: "elastic.out(1, 0.4)" });
    else if (!way)
      line
        .to(el, { rotation: risk === "at" ? 11 : -9, duration: 0.14, ease: "power2.out" })
        .to(el, { rotation: 0, duration: 1.1, ease: "elastic.out(1, 0.28)" });
    else
      line
        .to(el, { y: 6, scale: 0.84, rotation: 12, duration: 0.28, ease: "power2.in" })
        .to(el, { rotation: -8, duration: 0.18, ease: "sine.inOut" })
        .to(el, { y: 0, scale: 1, rotation: 0, duration: 0.6, ease: "elastic.out(1, 0.5)" });
    return () => void line.progress(1).kill();
  }, [turned, way, risk]);

  const many = moves.length > 1;
  const parts = many && (
    <span className={s.parts} aria-hidden="true">
      {moves.map((m, i) => (
        <i
          key={m.skill}
          data-full={i < at || (i === at && pressed.current) || undefined}
          data-now={(i === at && begin && !pressed.current) || undefined}
          style={{ animationDuration: `${before + AFTER}ms` }}
        />
      ))}
    </span>
  );
  const sweep = turned && way && <Sweep key={at} way={way} />;
  const face = (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={at}
        className={s.face}
        initial={prefersStill() ? false : { x: 26, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={prefersStill() ? undefined : { x: -26, opacity: 0 }}
        transition={{ duration: prefersStill() ? 0 : 0.2, ease: [0.16, 1, 0.3, 1] }}
      >
        <span className={s.card} ref={card}>
          <CardPic skill={move.skill} level={turned ? move.to : move.from} atRisk={leaning} eager />
        </span>
        <span className={s.words}>
          <span className={s.skill}>{move.skill}</span>
          <span className={s.level}>
            <b className={s.reel} data-way={way}>
              <span data-old={(turned && !!way) || undefined}>{practicedLevel(move.from)}</span>
              {turned && way && <span data-new>{practicedLevel(move.to)}</span>}
            </b>
            {turned && way && <Rank way={way} />}
            {turned && !way && risk && (
              <span className={s.risk}>{risk === "at" ? "At risk" : "Safe again"}</span>
            )}
          </span>
        </span>
      </motion.span>
    </AnimatePresence>
  );
  return (
    <div className={s.holder} data-about>
      <ul className="sr-only" aria-label="Skills">
        {moves.map((m) => (
          <li key={m.skill}>
            {m.skill}:{" "}
            {m.from === m.to
              ? `${practicedLevel(m.to)}${m.risk ? (m.risk === "at" ? ", at risk" : ", safe again") : ""}`
              : `${practicedLevel(m.from)} to ${practicedLevel(m.to)}`}
          </li>
        ))}
      </ul>
      {many ? (
        <button
          type="button"
          className={s.pill}
          data-way={turned ? way : undefined}
          aria-label="Next skill"
          onClick={() => {
            pressed.current = true;
            setTurned(false);
            setAt((at + 1) % moves.length);
          }}
        >
          {sweep}
          {face}
          {parts}
        </button>
      ) : (
        <div className={s.pill} data-way={turned ? way : undefined} aria-hidden="true">
          {sweep}
          {face}
        </div>
      )}
    </div>
  );
}
