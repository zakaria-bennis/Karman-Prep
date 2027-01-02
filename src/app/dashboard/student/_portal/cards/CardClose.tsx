// One skill card seen close: in 3D it can be turned round by hand (ring.ts draws it in `near`), in 2D it is its
// picture. Beside it stand its four metals, with what earns each, so how a skill moves up is clear before it is
// started (founder, 2026-12-23). Start begins its set; its lesson and everything else are one press away.
import { standingOf } from "@/lib/play/mastery";
import type { RefObject } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { LEVELS, type Skill } from "../skills72";
import { useSetWord } from "../useSetWord";
import { StartArrow } from "../StartArrow";
import { EARNED_BY, nextMetal } from "./card";
import { CardPic } from "./CardPic";
import styles from "./cardClose.module.css";

export const ShareIcon = () => (
  <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
    <path d="M12 15V3.500M8 7l4-3.500L16 7M7.500 11H5v9.500h14V11h-2.500" />
  </svg>
);

export function CardClose({
  skill,
  domain,
  flat,
  near,
  note,
  onStart,
  onMore,
  onShare,
}: {
  skill: Skill;
  domain: string;
  flat: boolean;
  near: RefObject<HTMLDivElement>;
  /** Why it is the one to do now, when it is. */
  note?: string;
  onStart: (from: Element) => void;
  onMore: () => void;
  onShare?: () => void;
}) {
  const go = useSetWord()(skill.name);
  return (
    <div className={styles.close}>
      <div ref={near} className={styles.near} data-flat={flat || undefined}>
        {flat && <CardPic skill={skill.name} level={skill.level} atRisk={skill.atRisk} eager />}
      </div>
      <section className={styles.words} aria-label={skill.name}>
        <small className={styles.domain}>{domain}</small>
        <h2>{skill.name}</h2>
        <p>{skill.tests}</p>
        <ol className={styles.metals} aria-label={`Now: ${standingOf(skill)}`}>
          {LEVELS.slice(1).map((name, i) => (
            <li key={name} data-have={skill.level > i || undefined}>
              <CardPic skill={skill.name} level={i + 1} eager />
              <b>{name}</b>
              <span>{EARNED_BY[i + 1]}</span>
            </li>
          ))}
        </ol>
        <p className={styles.next}>
          {(skill.level === 0 || skill.atRisk) && `${standingOf(skill)}. `}
          {nextMetal(skill.level, skill.atRisk)}
          {note && <b>{note}</b>}
        </p>
        <div className={styles.row}>
          <button
            type="button"
            className={`${kit.go} ${kit.start}`}
            aria-label={go.label}
            onClick={(e) => onStart(e.currentTarget)}
          >
            {go.word}
            <StartArrow />
          </button>
          <button type="button" className={kit.quiet} onClick={onMore}>
            Lesson and more
          </button>
          {onShare && (
            <button
              type="button"
              className={`${kit.quiet} ${styles.share}`}
              aria-label="Share this card"
              onClick={onShare}
            >
              <ShareIcon />
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
