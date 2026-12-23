"use client";
// Each skill an activity moved, played one after another inside one pill (founder, 2026-12-23): the skill's
// name, its gem changing (LevelGem.tsx), a sweep of light for which way it went (WaySweep.tsx), and the level's
// word turning over from the old one to the new, up or down. A thin line at the foot has one part a skill,
// filling as each plays. Played through once; after that a press shows the next one again.
// With less motion asked for, each is simply shown as it ended.
import { AnimatePresence, motion } from "framer-motion";
import gsap from "gsap";
import { useEffect, useRef, useState, type RefObject } from "react";
import { prefersStill } from "@/lib/painting/motion";
import { LevelGem } from "../LevelGem";
import { LEVELS } from "../skills72";
import type { Level } from "./end-view";
import { Rank, Sweep } from "./WaySweep";
import s from "./skillPill.module.css";

export type Move = { skill: string; from: Level; to: Level };

/** How long a skill is shown before its change, and after it, in milliseconds. */
const BEFORE = 650;
const AFTER = 2300;

export function SkillPill({
  moves,
  begin,
  before = BEFORE,
  pill,
}: {
  moves: Move[];
  /** The pill is on screen and may play. */
  begin: boolean;
  before?: number;
  /** Where the level-up moment flies to (LevelUp.tsx). */
  pill?: RefObject<HTMLDivElement>;
}) {
  const [at, setAt] = useState(0);
  /** The skill on show has changed. */
  const [turned, setTurned] = useState(false);
  const pressed = useRef(false);
  const gem = useRef<HTMLSpanElement>(null);
  const move = moves[Math.min(at, moves.length - 1)];
  const way = move.to > move.from ? "up" : move.to < move.from ? "down" : undefined;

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

  // up, the gem leaps, turns once and lands; down, it sinks and rocks
  useEffect(() => {
    const el = gem.current;
    if (!turned || !way || !el || prefersStill()) return;
    const line = gsap.timeline();
    if (way === "up")
      line
        .to(el, { y: -18, scale: 1.3, duration: 0.26, ease: "power2.out" })
        .to(el, { rotationY: 360, duration: 0.55, ease: "power2.inOut" }, 0.06)
        .to(el, { y: 0, scale: 1, duration: 0.2, ease: "power2.in" }, 0.44)
        .to(el, { scaleY: 0.82, scaleX: 1.14, duration: 0.08 })
        .to(el, { scaleY: 1, scaleX: 1, duration: 0.55, ease: "elastic.out(1, 0.4)" });
    else
      line
        .to(el, { y: 6, scale: 0.84, rotation: 12, duration: 0.28, ease: "power2.in" })
        .to(el, { rotation: -8, duration: 0.18, ease: "sine.inOut" })
        .to(el, { y: 0, scale: 1, rotation: 0, duration: 0.6, ease: "elastic.out(1, 0.5)" });
    return () => void line.progress(1).kill();
  }, [turned, way]);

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
        <span className={s.gem} ref={gem}>
          <LevelGem level={turned ? move.to : move.from} size={42} />
        </span>
        <span className={s.words}>
          <span className={s.skill}>{move.skill}</span>
          <span className={s.level}>
            <b className={s.reel} data-way={way}>
              <span data-old={(turned && !!way) || undefined}>{LEVELS[move.from]}</span>
              {turned && way && <span data-new>{LEVELS[move.to]}</span>}
            </b>
            {turned && way && <Rank way={way} />}
          </span>
        </span>
      </motion.span>
    </AnimatePresence>
  );
  return (
    <div className={s.holder} ref={pill} data-about>
      <ul className="sr-only" aria-label="Skills">
        {moves.map((m) => (
          <li key={m.skill}>
            {m.skill}: {m.from === m.to ? LEVELS[m.to] : `${LEVELS[m.from]} to ${LEVELS[m.to]}`}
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
