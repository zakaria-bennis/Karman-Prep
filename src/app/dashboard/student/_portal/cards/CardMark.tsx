// A level as a small blank card in its metal, for the places that name a level and not a skill, or are too small for
// the skill's own picture: keys, lists of many skills, the tutor's and the school's pages.
import { standingOf } from "@/lib/play/mastery";
import { LEVELS } from "../skills72";
import styles from "./cardMark.module.css";

export function CardMark({
  level,
  tried,
  atRisk,
  size = 26,
  label = false,
}: {
  /** 0 Not started, 1 Bronze, 2 Silver, 3 Gold, 4 Platinum. */
  level: number;
  /** At level 0: In progress, the outline partly filled. */
  tried?: boolean;
  atRisk?: boolean;
  /** Its height. */
  size?: number;
  /** Say the level's name to a screen reader. Leave off where the name is written beside it. */
  label?: boolean;
}) {
  const at = Math.max(0, Math.min(LEVELS.length - 1, Math.round(level)));
  const name = label ? standingOf({ level: at, tried, atRisk }) : undefined;
  return (
    <span
      className={styles.mark}
      data-level={at}
      data-risk={(atRisk && at > 1) || undefined}
      data-tried={(tried && at === 0) || undefined}
      style={{ height: size }}
      role={label ? "img" : undefined}
      aria-label={name}
      title={name}
      aria-hidden={label ? undefined : true}
    />
  );
}
