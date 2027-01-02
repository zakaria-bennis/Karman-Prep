// A skill's card as a picture: the 2D card, on lists, on the skill's page and in the endings.
import { standingOf } from "@/lib/play/mastery";
import { LEVELS } from "../skills72";
import { cardId, cardPicture } from "./card";
import styles from "./cardPic.module.css";

export function CardPic({
  skill,
  level,
  tried,
  atRisk = false,
  label = false,
  eager = false,
}: {
  skill: string;
  level: number;
  tried?: boolean;
  /** Its level is at risk: it leans, in less light (as the ending's scene leaves it, change.js). */
  atRisk?: boolean;
  /** Say the card's metal to a screen reader. Leave off where it is written beside it. */
  label?: boolean;
  eager?: boolean;
}) {
  const id = cardId(skill);
  const at = Math.max(0, Math.min(LEVELS.length - 1, Math.round(level)));
  return (
    <span className={styles.card} data-level={at} data-risk={(atRisk && at > 1) || undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element -- already at its size, and Cloudflare keeps it */}
      <img
        src={cardPicture(id, at)}
        alt={label ? standingOf({ level: at, tried, atRisk }) : ""}
        width={310}
        height={434}
        loading={eager ? "eager" : "lazy"}
        // among the first things seen: on a slow phone it came last otherwise, after all the page's code
        fetchPriority={eager ? "high" : undefined}
        decoding="async"
        draggable={false}
      />
    </span>
  );
}
