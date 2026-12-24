"use client";
// The student's skill cards in Rewards (founder, 2026-12-24: "keep track of their cards, in a section there", with a
// button to see them in full). Quiet on purpose: how many cards stand at each metal, the best ones as small pictures,
// and one button that opens every card on the whole screen in 3D (cards/SkillCards.tsx). A small card opens on itself.
import kit from "@/components/portal-kit/kit.module.css";
import { nextMetal } from "./cards/card";
import { CardMark } from "./cards/CardMark";
import { CardPic } from "./cards/CardPic";
import { tally } from "./Library";
import lib from "./library.module.css";
import { useSkills } from "./portalData";
import styles from "./rewardsCards.module.css";
import { LEVELS, SECTIONS, TOP_DOWN } from "./skills72";

/** The most small cards shown: one line on a wide screen, two on a phone. */
const SHOWN = 10;

export function RewardsCards({ onOpen }: { onOpen: (skill?: string) => void }) {
  const all = useSkills();
  const skills = SECTIONS.flatMap((s) => all[s].flatMap((d) => d.skills));
  const counts = tally(skills);
  const best = skills
    .filter((s) => s.level > 0)
    .sort((a, b) => b.level - a.level)
    .slice(0, SHOWN);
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
        <ul className={styles.best} aria-label="Your best cards">
          {best.map((s) => (
            <li key={s.name}>
              <button
                type="button"
                aria-label={`${s.name}, ${LEVELS[s.level]}`}
                title={s.name}
                onClick={() => onOpen(s.name)}
              >
                <CardPic skill={s.name} level={s.level} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.none}>Your first card: {nextMetal(0).replace("Get", "get")}</p>
      )}
      <button type="button" className={`${kit.quiet} ${styles.see}`} onClick={() => onOpen()}>
        See in 3D
      </button>
    </section>
  );
}
