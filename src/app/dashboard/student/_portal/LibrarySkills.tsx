"use client";
// A subject's skills, opened from its sign in the Library (LibraryHero.tsx): the next set first, then the subject's
// four domains with every skill in them, each with its level and its own Start. It lies over that half of the
// scene, which fills the screen behind it. On a phone a domain folds open in place; on a computer its skills stand
// beside the four.
import { useEffect, useRef, useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import type { NextSet } from "@/lib/skills/next-set";
import { LevelGem } from "./LevelGem";
import { Chevron, NextUp } from "./LibrarySign";
import type { Domain, Section, Skill } from "./skills72";
import styles from "./librarySkills.module.css";

const WIDE = 960;

export function LibrarySkills({
  section,
  domains,
  next,
  still,
  onStart,
  onSkill,
  onWhole,
  onBack,
}: {
  section: Section;
  domains: Domain[];
  next: NextSet;
  still: boolean;
  onStart: (skill: Pick<Skill, "name">, from: Element) => void;
  onSkill: (skill: Skill, domain: string) => void;
  /** The whole library of the subject. */
  onWhole: () => void;
  onBack: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const home = domains.find((d) => d.skills.some((s) => s.name === next.name)) ?? domains[0];
  // a phone opens with every domain folded, so all four are in reach
  const [open, setOpen] = useState<string | null>(() =>
    window.innerWidth < WIDE ? null : home.name
  );
  useEffect(() => back.current?.focus({ preventScroll: true }), []);

  const unfold = (name: string, row: HTMLElement) => {
    const wide = window.innerWidth >= WIDE;
    const to = open === name && !wide ? null : name;
    setOpen(to);
    if (!to || wide) return;
    // its skills slide up clear of the menu once the domain open above it has folded away
    window.setTimeout(
      () => {
        const el = box.current;
        if (!el) return;
        const top = Math.max(0, el.scrollTop + row.getBoundingClientRect().top - 16);
        el.scrollTo({ top, behavior: still ? "auto" : "smooth" });
      },
      still ? 0 : 320
    );
  };

  const skill = home.skills.find((s) => s.name === next.name);
  return (
    <div
      ref={box}
      className={styles.inside}
      data-section={section === "Math" ? "math" : "rw"}
      onKeyDown={(e) => e.key === "Escape" && onBack()}
    >
      <div className={styles.top}>
        <button ref={back} type="button" className={styles.back} onClick={onBack}>
          <Chevron />
          Library
        </button>
        <button type="button" className={styles.whole} onClick={onWhole}>
          All practice
          <Chevron />
        </button>
      </div>
      <h2 className={styles.title}>{section}</h2>
      <div className={styles.first}>
        <NextUp
          next={next}
          onStart={(from) => onStart(next, from)}
          onOpen={() => skill && onSkill(skill, home.name)}
        />
      </div>
      {domains.map((d) => {
        const shown = open === d.name;
        return (
          <section key={d.name} className={styles.domain} data-open={shown || undefined}>
            <button
              type="button"
              className={styles.name}
              aria-expanded={shown}
              onClick={(e) => unfold(d.name, e.currentTarget)}
            >
              <b>{d.name}</b>
              <small>
                {d.skills.filter((s) => s.level === 3).length} of {d.skills.length}
                <span className={styles.said}> skills Proficient</span>
              </small>
              <Chevron />
            </button>
            <div className={styles.body} inert={!shown}>
              <ul>
                {d.skills.map((s) => (
                  <li key={s.name} data-next={s.name === next.name || undefined}>
                    <LevelGem level={s.level} size={30} label />
                    <button type="button" className={styles.row} onClick={() => onSkill(s, d.name)}>
                      {s.name}
                      {s.name === next.name && <small>Start here</small>}
                    </button>
                    <button
                      type="button"
                      className={kit.quiet}
                      aria-label={`Start ${s.name}`}
                      onClick={(e) => onStart(s, e.currentTarget)}
                    >
                      Start
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      })}
    </div>
  );
}
