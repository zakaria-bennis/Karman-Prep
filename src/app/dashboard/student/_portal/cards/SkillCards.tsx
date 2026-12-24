"use client";
// A subject's skill cards, opened from its sign in the Library (LibraryHero.tsx; founder, 2026-12-24: "I want the
// cards"). Every skill has a card, whose metal is its level. A domain's cards stand in a ring in 3D, or all four
// domains lie side by side in 2D: whichever the student prefers, kept on the device. The card to do next is in
// front, and what each card needs for its next metal is said under it, with Start. A press on it brings it close.
import { useCallback, useEffect, useRef, useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import type { NextSet } from "@/lib/skills/next-set";
import { setMinutes } from "@/lib/study-plan/minutes";
import { Chevron } from "../LibrarySign";
import { LEVELS, SECTIONS, type Domain, type Section, type Skill } from "../skills72";
import { StartArrow } from "../StartArrow";
import { cardId, cardPicture, nextMetal } from "./card";
import { CardClose, ShareIcon } from "./CardClose";
import { CardPic } from "./CardPic";
import { startRing, type Ring, type RingCard } from "./ring";
import { ShareCards } from "./ShareCards";
import { useView } from "./useView";
import styles from "./skillCards.module.css";

const TOP = LEVELS.length - 1;
const held = (skills: Skill[]) => skills.filter((s) => s.level > 0).length;
const ringOf = (skills: Skill[]): RingCard[] =>
  skills.flatMap((s) => {
    const id = cardId(s.name);
    return id ? [{ id, level: s.level }] : [];
  });

/** One part a card, the best first, each in its metal. */
function Metals({ skills }: { skills: Skill[] }) {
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

export function SkillCards({
  section,
  domains,
  next,
  still,
  onStart,
  onSkill,
  onSection,
  onWhole,
  onBack,
}: {
  section: Section;
  domains: Domain[];
  next: NextSet;
  still: boolean;
  onStart: (skill: Pick<Skill, "name">, from: Element) => void;
  onSkill: (skill: Skill, domain: string) => void;
  onSection: (section: Section) => void;
  /** The whole library of the subject. */
  onWhole: () => void;
  onBack: () => void;
}) {
  const home = Math.max(
    0,
    domains.findIndex((d) => d.skills.some((s) => s.name === next.name))
  );
  const [at, setAt] = useState(home);
  const domain = domains[at];
  /** Where a domain opens: on the card to do next, else on its first card short of Gold. */
  const first = useCallback(
    (d: Domain) => {
      const due = d.skills.findIndex((s) => s.name === next.name);
      return due >= 0
        ? due
        : Math.max(
            0,
            d.skills.findIndex((s) => s.level < TOP)
          );
    },
    [next.name]
  );
  const [front, setFront] = useState(() => first(domain));
  const [close, setClose] = useState<string | null>(null);
  const [sharing, setSharing] = useState<string | true | null>(null);
  const [view, setView] = useView();
  /** This browser cannot draw the ring: the 2D cards are the only ones. */
  const [flatOnly, setFlatOnly] = useState(false);
  const flat = flatOnly || view === "2D";

  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const near = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const ring = useRef<Ring | null>(null);
  const skills = domains.flatMap((d) => d.skills);
  const closeSkill = close ? skills.find((s) => s.name === close) : undefined;
  const closeDomain = close
    ? domains.find((d) => d.skills.some((s) => s.name === close))?.name
    : undefined;

  const line = useRef<HTMLElement>(null);

  useEffect(() => back.current?.focus({ preventScroll: true }), []);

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
  const pictures = skills.map((s) => cardPicture(cardId(s.name) ?? "", s.level)).join(" ");
  useEffect(() => {
    if (flat) return;
    const t = window.setTimeout(() => {
      for (const src of pictures.split(" ")) new Image().src = src;
    }, 2500);
    return () => window.clearTimeout(t);
  }, [flat, pictures]);

  // what the ring reads as it moves
  const now = useRef({ domain, front });
  useEffect(() => {
    now.current = { domain, front };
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
      onPick: (i) => setClose(now.current.domain.skills[i]?.name ?? null),
    }).then(
      (made) => {
        if (gone) return made.dispose();
        ring.current = made;
        made.show(ringOf(now.current.domain.skills), now.current.front, true);
      },
      () => !gone && setFlatOnly(true)
    );
    return () => {
      gone = true;
      ring.current?.dispose();
      ring.current = null;
    };
  }, [flat, still]);

  // a set finished meanwhile changes a card's metal where it stands
  const metals = domain.skills.map((s) => s.level).join("");
  useEffect(() => {
    ring.current?.show(ringOf(now.current.domain.skills), now.current.front, false);
  }, [metals]);

  const closeId = closeSkill ? cardId(closeSkill.name) : null;
  const closeLevel = closeSkill?.level ?? 0;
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
  const away = () => (close ? setClose(null) : onBack());

  return (
    <div
      className={styles.cards}
      data-view={flat ? "2D" : "3D"}
      data-close={close ? "" : undefined}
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
        <button ref={back} type="button" className={styles.back} onClick={away}>
          <Chevron />
          {close ? "Skill cards" : "Library"}
        </button>
        {!close && (
          <>
            <h2 className={styles.title}>Skill cards</h2>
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
              {!flatOnly && (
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
              <button type="button" className={`${kit.quiet} ${styles.whole}`} onClick={onWhole}>
                Full library
              </button>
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
          onMore={() => onSkill(closeSkill, closeDomain)}
          onShare={closeSkill.level > 0 ? () => setSharing(closeSkill.name) : undefined}
        />
      ) : flat ? (
        <div className={styles.sheet}>
          {domains.map((d) => (
            <section key={d.name} className={styles.set}>
              <h3>
                {d.name}
                <small>
                  {held(d.skills)} of {d.skills.length} cards
                </small>
              </h3>
              <Metals skills={d.skills} />
              <ul>
                {d.skills.map((s) => (
                  <li key={s.name}>
                    <button type="button" onClick={() => setClose(s.name)}>
                      <CardPic skill={s.name} level={s.level} />
                      <b>{s.name}</b>
                      <small>{s.name === next.name ? "Start here" : LEVELS[s.level]}</small>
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
                <Metals skills={d.skills} />
              </button>
            ))}
          </nav>
          <div ref={stage} className={styles.stage} />
          <section className={styles.under} aria-label="The card in front">
            <div aria-live="polite">
              {due && <small className={styles.due}>{why(next)}</small>}
              <h3>
                <button type="button" onClick={() => setClose(skill.name)}>
                  {skill.name}
                </button>
              </h3>
              <p>
                <b>{LEVELS[skill.level]}.</b> {nextMetal(skill.level)}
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
                aria-label={`Start ${skill.name}`}
                onClick={(e) => onStart(skill, e.currentTarget)}
              >
                Start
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
