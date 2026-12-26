"use client";
// The student's skill cards in Rewards (founder, 2026-12-24: "keep track of their cards, in a section there", with a
// button to see them in full). How many cards stand at each metal; every card earned, Platinum first and down to
// Bronze, on a carousel that turns without end (cards/CardCarousel.tsx); and Open gallery, which opens every card on
// the whole screen (cards/SkillCards.tsx). A card pressed on the carousel opens on itself.
import kit from "@/components/portal-kit/kit.module.css";
import { standingCounts } from "@/lib/play/mastery";
import { useStill } from "@/lib/painting/useStill";
import { nextMetal } from "./cards/card";
import { CardCarousel } from "./cards/CardCarousel";
import { CardMark } from "./cards/CardMark";
import lib from "./library.module.css";
import { useSkills } from "./portalData";
import styles from "./rewardsCards.module.css";
import { PLACES, SECTIONS } from "./skills72";

export function RewardsCards({ onOpen }: { onOpen: (skill?: string) => void }) {
  const all = useSkills();
  const skills = SECTIONS.flatMap((s) => all[s].flatMap((d) => d.skills));
  const counts = standingCounts(skills);
  const still = useStill();
  const best = skills.filter((s) => s.level > 0).sort((a, b) => b.level - a.level);
  return (
    <section className={`${lib.glass} ${styles.cards}`} aria-label="Skill cards">
      <h2>Skill cards</h2>
      <ul className={styles.counts}>
        {PLACES.map(({ name, at, level, tried }) => (
          <li key={name}>
            <CardMark level={level} tried={tried} size={22} />
            {name}
            <b>{counts[at]}</b>
          </li>
        ))}
      </ul>
      {best.length ? (
        <div className={styles.line}>
          <CardCarousel cards={best} still={still} onOpen={onOpen} />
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
