"use client";
// The student's skill cards in Rewards (founder, 2026-12-24: "keep track of their cards, in a section there", with a
// button to see them in full). How many cards stand at each metal; every card earned as a small picture, Platinum
// first and down to Bronze, turning past without end ("a carousel of cards ... They continuously rotate"); and Open
// gallery, which opens every card on the whole screen (cards/SkillCards.tsx). A small card opens on itself.
import type { CSSProperties } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { useStill } from "@/lib/painting/useStill";
import { nextMetal } from "./cards/card";
import { CardMark } from "./cards/CardMark";
import { CardPic } from "./cards/CardPic";
import { tally } from "./Library";
import lib from "./library.module.css";
import { useSkills } from "./portalData";
import styles from "./rewardsCards.module.css";
import { LEVELS, SECTIONS, TOP_DOWN } from "./skills72";

/** Fewer cards than this stand still in a row: a short line turning would show each card twice at once. */
const TURNS_FROM = 12;
/** Seconds each card takes to pass, so a long line and a short one move at the same speed. */
const SECONDS_A_CARD = 3.2;

export function RewardsCards({ onOpen }: { onOpen: (skill?: string) => void }) {
  const all = useSkills();
  const skills = SECTIONS.flatMap((s) => all[s].flatMap((d) => d.skills));
  const counts = tally(skills);
  const still = useStill();
  const best = skills.filter((s) => s.level > 0).sort((a, b) => b.level - a.level);
  const turns = !still && best.length >= TURNS_FROM;
  const card = (s: (typeof best)[number], again = false) => (
    <li key={s.name}>
      <button
        type="button"
        aria-label={`${s.name}, ${LEVELS[s.level]}`}
        title={s.name}
        tabIndex={again ? -1 : undefined}
        onClick={() => onOpen(s.name)}
      >
        <CardPic skill={s.name} level={s.level} />
      </button>
    </li>
  );
  return (
    <section className={`${lib.glass} ${styles.cards}`} aria-label="Skill cards">
      <h2>Skill cards</h2>
      <ul className={styles.counts}>
        {TOP_DOWN.map((level) => (
          <li key={level}>
            <CardMark level={level} size={22} />
            {LEVELS[level]}
            <b>{counts[level]}</b>
          </li>
        ))}
      </ul>
      {best.length ? (
        <div
          className={styles.carousel}
          data-turns={turns ? "" : undefined}
          style={{ "--turn": `${best.length * SECONDS_A_CARD}s` } as CSSProperties}
        >
          <ul className={styles.best} aria-label="Your cards, best first">
            {best.map((s) => card(s))}
          </ul>
          {/* the same line again, so the turn has no seam; a screen reader and the Tab key meet each card once */}
          {turns && (
            <ul className={styles.best} aria-hidden="true">
              {best.map((s) => card(s, true))}
            </ul>
          )}
        </div>
      ) : (
        <p className={styles.none}>Your first card: {nextMetal(0).replace("Get", "get")}</p>
      )}
      <button type="button" className={`${kit.quiet} ${styles.see}`} onClick={() => onOpen()}>
        Open gallery
      </button>
    </section>
  );
}
