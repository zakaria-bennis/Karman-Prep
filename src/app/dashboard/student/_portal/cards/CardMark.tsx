// A level as a small blank card in its metal, for the places that name a level and not a skill, or are too small for
// the skill's own picture: keys, lists of many skills, the tutor's and the school's pages.
import { LEVELS } from "../skills72";
import styles from "./cardMark.module.css";

export function CardMark({
  level,
  size = 26,
  label = false,
}: {
  /** 0 Not started, 1 Bronze, 2 Silver, 3 Gold, 4 Platinum. */
  level: number;
  /** Its height. */
  size?: number;
  /** Say the level's name to a screen reader. Leave off where the name is written beside it. */
  label?: boolean;
}) {
  const at = Math.max(0, Math.min(LEVELS.length - 1, Math.round(level)));
  return (
    <span
      className={styles.mark}
      data-level={at}
      style={{ height: size }}
      role={label ? "img" : undefined}
      aria-label={label ? LEVELS[at] : undefined}
      title={label ? LEVELS[at] : undefined}
      aria-hidden={label ? undefined : true}
    />
  );
}
