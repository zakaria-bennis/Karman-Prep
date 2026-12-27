// A skill's card as a picture: the 2D card, on lists, on the skill's page and in the endings.
import { LEVELS } from "../skills72";
import { cardId, cardPicture } from "./card";
import styles from "./cardPic.module.css";

export function CardPic({
  skill,
  level,
  label = false,
  eager = false,
}: {
  skill: string;
  level: number;
  /** Say the card's metal to a screen reader. Leave off where it is written beside it. */
  label?: boolean;
  eager?: boolean;
}) {
  const id = cardId(skill);
  const at = Math.max(0, Math.min(LEVELS.length - 1, Math.round(level)));
  return (
    <span className={styles.card} data-level={at}>
      {id && (
        // eslint-disable-next-line @next/next/no-img-element -- already at its size, and Cloudflare keeps it
        <img
          src={cardPicture(id, at)}
          alt={label ? LEVELS[at] : ""}
          width={310}
          height={434}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          draggable={false}
        />
      )}
    </span>
  );
}
