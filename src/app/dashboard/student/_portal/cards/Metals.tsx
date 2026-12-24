// Where a group of skills stands, at a glance: a thin line with one part for each card, the best first, each in its
// metal. On the Library's domains, on the 3D cards' domains and over each set of 2D cards.
import type { Skill } from "../skills72";
import styles from "./metals.module.css";

export function Metals({ skills }: { skills: Skill[] }) {
  return (
    <span className={styles.metals} aria-hidden="true">
      {[...skills]
        .sort((a, b) => b.level - a.level)
        .map((s) => (
          <i key={s.name} data-level={s.level} />
        ))}
    </span>
  );
}
