"use client";
// The student's skill cards on the whole screen, opened from Rewards (RewardsCards.tsx; founder, 2026-12-24: the
// Library stays plain, and this is where a student goes to see them in full). Every skill has a card, whose metal is
// its level. A domain's cards stand in a ring in 3D, or all four domains lie side by side in 2D: whichever the student
// prefers, kept on the device. What each card needs for its next metal is said under it, with Start. A press on it
// brings it close.
import { standingOf } from "@/lib/play/mastery";
import { useCallback, useEffect, useRef, useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { PageBar } from "@/components/portal-kit/PageBar";
import { useStill } from "@/lib/painting/useStill";
import type { NextSet } from "@/lib/skills/next-set";
import { setMinutes } from "@/lib/study-plan/minutes";
import { Chevron } from "../LibrarySign";
import { useSkills } from "../portalData";
import { SECTIONS, TOP, type Domain, type Section, type Skill } from "../skills72";
import { useSetWord } from "../useSetWord";
import { StartArrow } from "../StartArrow";
import { useNextSets } from "../useNextSets";
import { cardId, cardPicture, nextMetal } from "./card";
import { CardClose, ShareIcon } from "./CardClose";
import { CardPic } from "./CardPic";
import { LevelLine } from "./LevelLine";
import { startRing, type Ring, type RingCard } from "./ring";
import { ShareCards } from "./ShareCards";
import { useShort, useView } from "./useView";
import styles from "./skillCards.module.css";

const held = (skills: Skill[]) => skills.filter((s) => s.level > 0).length;
const ringOf = (skills: Skill[]): RingCard[] =>
  skills.flatMap((s) => {
    const id = cardId(s.name);
    return id ? [{ id, level: s.level }] : [];
  });

type CardsProps = {
  /** The card brought close, by its skill; null while every card is on the screen. */
  close: string | null;
  /** Brings a card close, or puts it back. Rewards keeps it: it is a step of the browser's Back. */
  onClose: (skill: string | null) => void;
  onSkill: (section: Section, skill: Skill, domain: string) => void;
  onBack: () => void;
};

export default function SkillCards({ close, ...rest }: CardsProps) {
  const all = useSkills();
  const { next, start, layer } = useNextSets();
  const of = SECTIONS.find((s) => all[s].some((d) => d.skills.some((k) => k.name === close)));
  const [picked, setSection] = useState<Section>(of ?? SECTIONS[0]);
  // the browser's Forward may bring back a card of the other subject
  const section = of ?? picked;
  // the card it was opened on opens once: the other subject and back again shows every card
  const [wanted, setWanted] = useState(close ?? undefined);
  return (
    <>
      <Subject
        key={section}
        section={section}
        domains={all[section]}
        next={next[section]}
        asked={close ?? wanted}
        close={close}
        onStart={start}
        onSection={(to) => {
          setWanted(undefined);
          setSection(to);
        }}
        {...rest}
      />
      {layer}
    </>
  );
}

function Subject({
  section,
  domains,
  next,
  asked,
  close,
  onClose,
  onStart,
  onSkill,
  onSection,
  onBack,
}: CardsProps & {
  section: Section;
  domains: Domain[];
  /** The set to do next in this subject. */
  next: NextSet;
  /** The card it opens on, if one was pressed. */
  asked?: string;
  onStart: (skill: Pick<Skill, "name">, from: Element) => void;
  onSection: (section: Section) => void;
}) {
  const still = useStill();
  const has = (name?: string) => domains.findIndex((d) => d.skills.some((s) => s.name === name));
  const home = Math.max(0, has(asked) >= 0 ? has(asked) : has(next.name));
  const [at, setAt] = useState(home);
  const domain = domains[at];
  /** Where a domain opens: on the card to do next, else on its first card short of Platinum. */
  const first = useCallback(
    (d: Domain, wanted = next.name) => {
      const due = d.skills.findIndex((s) => s.name === wanted);
      return due >= 0
        ? due
        : Math.max(
            0,
            d.skills.findIndex((s) => s.level < TOP)
          );
    },
    [next.name]
  );
  const [front, setFront] = useState(() => first(domain, has(asked) >= 0 ? asked : undefined));
  const [sharing, setSharing] = useState<string | true | null>(null);
  const [view, setView] = useView();
  /** This browser cannot draw the ring: the 2D cards are the only ones. */
  const [flatOnly, setFlatOnly] = useState(false);
  /** How many times the device has taken the ring's drawing away: it is drawn anew once, then the 2D cards stand in. */
  const [lost, setLost] = useState(0);
  // a phone on its side leaves a ring no room
  const only2D = useShort() || flatOnly || lost > 1;
  const flat = only2D || view === "2D";

  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const near = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const wordOf = useSetWord();
  const ring = useRef<Ring | null>(null);
  const skills = domains.flatMap((d) => d.skills);
  const closeSkill = close ? skills.find((s) => s.name === close) : undefined;
  const closeDomain = close
    ? domains.find((d) => d.skills.some((s) => s.name === close))?.name
    : undefined;

  const line = useRef<HTMLElement>(null);

  // a card opened or put back takes the button that was pressed with it: the keys go on from the way back
  useEffect(() => back.current?.focus({ preventScroll: true }), [close]);

  // a card put back leaves the 2D list where it was
  const down = useRef(0);
  const sheet = useCallback((el: HTMLDivElement | null) => {
    if (el) el.scrollTop = down.current;
  }, []);

  // on a phone the domains are one line that slides: the open one is brought into it
  useEffect(() => {
    const now = line.current?.querySelector<HTMLElement>("[aria-pressed='true']");
    now?.scrollIntoView?.({
      block: "nearest",
      inline: "center",
      behavior: still ? "auto" : "smooth",
    });
  }, [at, flat, close, still]);

  // the 2D cards are fetched while the ring is looked at, so the switch shows them at once
  const pictures = skills
    .flatMap((s) => {
      const id = cardId(s.name);
      return id ? [cardPicture(id, s.level)] : [];
    })
    .join(" ");
  useEffect(() => {
    if (flat) return;
    const t = window.setTimeout(() => {
      for (const src of pictures.split(" ")) new Image().src = src;
    }, 2500);
    return () => window.clearTimeout(t);
  }, [flat, pictures]);

  // what the ring reads as it moves
  const closeId = closeSkill ? cardId(closeSkill.name) : null;
  const closeLevel = closeSkill?.level ?? 0;
  const now = useRef({ domain, front, closeId, closeLevel, onClose });
  useEffect(() => {
    now.current = { domain, front, closeId, closeLevel, onClose };
  });

  // the ring, while cards are seen in 3D
  useEffect(() => {
    const box = host.current;
    if (flat || !box) return;
    let gone = false;
    startRing({
      host: box,
      stage: () => stage.current,
      near: () => near.current,
      still,
      onFront: setFront,
      onPick: (i) => now.current.onClose(now.current.domain.skills[i]?.name ?? null),
      onLost: () => setLost((n) => n + 1),
    }).then(
      (made) => {
        if (gone) return made.dispose();
        ring.current = made;
        const is = now.current;
        made.show(ringOf(is.domain.skills), is.front, true);
        // opened on one card: it is close from the start
        if (is.closeId) made.close({ id: is.closeId, level: is.closeLevel });
      },
      () => !gone && setFlatOnly(true)
    );
    return () => {
      gone = true;
      ring.current?.dispose();
      ring.current = null;
    };
  }, [flat, still, lost]);

  // a set finished meanwhile changes a card's metal where it stands
  const metals = domain.skills.map((s) => s.level).join("");
  useEffect(() => {
    ring.current?.show(ringOf(now.current.domain.skills), now.current.front, false);
  }, [metals]);

  useEffect(() => {
    ring.current?.close(closeId ? { id: closeId, level: closeLevel } : null);
  }, [closeId, closeLevel]);

  const open = (index: number) => {
    const to = first(domains[index]);
    setAt(index);
    setFront(to);
    ring.current?.show(ringOf(domains[index].skills), to, true);
  };

  const skill = domain.skills[front] ?? domain.skills[0];
  const due = skill.name === next.name;
  const away = () => (close ? onClose(null) : onBack());

  return (
    <div
      className={styles.cards}
      data-view={flat ? "2D" : "3D"}
      data-close={close ? "" : undefined}
      data-covers
      // a press on the ring keeps the keys here
      tabIndex={-1}
      onKeyDown={(e) => {
        if (sharing) return;
        if (e.key === "Escape") away();
        if (flat || close) return;
        if (e.key === "ArrowLeft") ring.current?.step(-1);
        if (e.key === "ArrowRight") ring.current?.step(1);
      }}
    >
      {!flat && <div ref={host} className={styles.canvas} aria-hidden="true" />}

      <header className={styles.top}>
        <PageBar
          from={close ? "Skill cards" : "Rewards"}
          name={close ? undefined : "Skill cards"}
          as="h2"
          onBack={away}
          backRef={back}
        />
        {!close && (
          <>
            <div className={styles.sections} role="group" aria-label="Subject">
              {SECTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={s === section}
                  onClick={() => s !== section && onSection(s)}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className={styles.tools}>
              {!only2D && (
                <div className={styles.switch} role="group" aria-label="See the cards in">
                  <i aria-hidden="true" />
                  {(["3D", "2D"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={v === view}
                      onClick={() => setView(v)}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              )}
              {held(skills) > 0 && (
                <button
                  type="button"
                  className={`${kit.quiet} ${styles.share}`}
                  aria-label="Share your cards"
                  onClick={() => setSharing(true)}
                >
                  <ShareIcon />
                  <span>Share</span>
                </button>
              )}
            </div>
          </>
        )}
      </header>

      {close && closeSkill && closeDomain ? (
        <CardClose
          skill={closeSkill}
          domain={closeDomain}
          flat={flat}
          near={near}
          note={closeSkill.name === next.name ? why(next) : undefined}
          onStart={(from) => onStart(closeSkill, from)}
          onMore={() => onSkill(section, closeSkill, closeDomain)}
          onShare={closeSkill.level > 0 ? () => setSharing(closeSkill.name) : undefined}
        />
      ) : flat ? (
        <div
          ref={sheet}
          className={styles.sheet}
          onScroll={(e) => (down.current = e.currentTarget.scrollTop)}
        >
          {domains.map((d) => (
            <section key={d.name} className={styles.set}>
              <h3>
                {d.name}
                <small>
                  {held(d.skills)} of {d.skills.length} cards
                </small>
              </h3>
              <span className={styles.line}>
                <LevelLine skills={d.skills} />
              </span>
              <ul>
                {d.skills.map((s) => (
                  <li key={s.name}>
                    <button type="button" onClick={() => onClose(s.name)}>
                      <CardPic skill={s.name} level={s.level} atRisk={s.atRisk} />
                      <b>{s.name}</b>
                      <small>{s.name === next.name ? "Start here" : standingOf(s)}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <>
          <nav ref={line} className={styles.domains} aria-label="Domains">
            {domains.map((d, i) => (
              <button key={d.name} type="button" aria-pressed={i === at} onClick={() => open(i)}>
                <b>{d.name}</b>
                <small>
                  {held(d.skills)} of {d.skills.length} cards
                </small>
                <span className={styles.line}>
                  <LevelLine skills={d.skills} />
                </span>
              </button>
            ))}
          </nav>
          <div ref={stage} className={styles.stage} />
          <section className={styles.under} aria-label="The card in front">
            <div aria-live="polite">
              {due && <small className={styles.due}>{why(next)}</small>}
              <h3>
                <button type="button" onClick={() => onClose(skill.name)}>
                  {skill.name}
                </button>
              </h3>
              <p>
                <b>{standingOf(skill)}.</b> {nextMetal(skill.level, skill.atRisk)}
              </p>
            </div>
            <div className={styles.row}>
              <button
                type="button"
                className={`${kit.quiet} ${styles.arrow} ${styles.left}`}
                aria-label="Previous card"
                onClick={() => ring.current?.step(-1)}
              >
                <Chevron />
              </button>
              <button
                type="button"
                className={`${kit.go} ${kit.start}`}
                aria-label={wordOf(skill.name).label}
                onClick={(e) => onStart(skill, e.currentTarget)}
              >
                {wordOf(skill.name).word}
                <StartArrow />
              </button>
              <button
                type="button"
                className={`${kit.quiet} ${styles.arrow}`}
                aria-label="Next card"
                onClick={() => ring.current?.step(1)}
              >
                <Chevron />
              </button>
            </div>
          </section>
        </>
      )}
      {sharing && (
        <ShareCards
          skills={skills}
          first={sharing === true ? undefined : sharing}
          onClose={() => setSharing(null)}
        />
      )}
    </div>
  );
}

/** Why the card in front is the one to start with. */
const why = (next: NextSet) =>
  `Start here: ${next.planned ? "from your study plan" : "it needs practice"}, ${setMinutes(next.skillId)} min`;
