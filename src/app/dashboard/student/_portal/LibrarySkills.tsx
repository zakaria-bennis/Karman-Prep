"use client";
// A subject's skills, opened from its sign in the Library (LibraryHero.tsx): the next set first, then the subject's
// four domains, and in a domain its skills in folders (founder, 2026-12-25; folders/SkillFolders.tsx), each skill with
// its small card, whose metal is its level, and its own Start. The cards in full are in Rewards. The page lies over
// that half of the scene, which fills the screen behind it. On a phone a domain folds open in place; on a computer its
// folders stand beside the four.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { NextSet } from "@/lib/skills/next-set";
import { LevelLine } from "./cards/LevelLine";
import { cameBack, keepOpen, leftOpen, settled } from "./folders/left-open";
import { SkillFolders } from "./folders/SkillFolders";
import { Chevron, NextUp } from "./LibrarySign";
import { TOP, type Domain, type Section, type Skill } from "./skills72";
import styles from "./librarySkills.module.css";

/* a computer, or a tablet on its side: the same width as librarySkills.module.css */
const WIDE = "(min-width: 960px)";
const isWide = () => typeof matchMedia === "function" && matchMedia(WIDE).matches;
const onWide = (tell: () => void) => {
  if (typeof matchMedia !== "function") return () => undefined;
  const m = matchMedia(WIDE);
  m.addEventListener("change", tell);
  return () => m.removeEventListener("change", tell);
};

const platinum = (d: Domain) =>
  `${d.skills.filter((s) => s.level === TOP).length} of ${d.skills.length} Platinum`;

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
  const wide = useSyncExternalStore(onWide, isWide, () => false);
  const box = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const home = domains.find((d) => d.skills.some((s) => s.name === next.name)) ?? domains[0];
  const [open, setOpen] = useState<string | null>(() => {
    const kept = leftOpen(section);
    return kept ? (kept[0] ?? null) : home.name;
  });
  /* just opened: everything comes up together; after that a domain's folders change in place */
  const [fresh, setFresh] = useState(true);
  /* back from a skill's page: the folders are as they were, at that skill. Else at the way back */
  const [from] = useState(() => cameBack()?.skill);
  useEffect(() => {
    settled();
    const row = [...(box.current?.querySelectorAll<HTMLElement>("[data-skill]") ?? [])].find(
      (x) => x.dataset.skill === from && !x.closest("[inert]")
    );
    row?.scrollIntoView?.({ block: "center" });
    (row ?? back.current)?.focus({ preventScroll: true });
  }, [from]);

  const choose = (name: string, row: HTMLElement) => {
    const to = open === name && !wide ? null : name;
    setOpen(to);
    keepOpen(section, to ? [to] : []);
    setFresh(false);
    if (!to || wide) return;
    // its folders slide up clear of the menu once the domain open above it has folded away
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
  const beside = domains.find((d) => d.name === open) ?? home;
  const foldersOf = (d: Domain) => (
    <SkillFolders
      key={d.name}
      domain={d}
      still={still}
      onStart={onStart}
      onSkill={(s) => onSkill(s, d.name)}
    />
  );
  const nameOf = (d: Domain, shown: boolean) => (
    <button
      type="button"
      className={styles.name}
      aria-expanded={wide ? undefined : shown}
      aria-pressed={wide ? shown : undefined}
      onClick={(e) => choose(d.name, e.currentTarget)}
    >
      <b>{d.name}</b>
      <small>{platinum(d)}</small>
      <Chevron />
      <LevelLine skills={d.skills} />
    </button>
  );
  const start = (
    <>
      <div className={styles.top}>
        <button ref={back} type="button" className={styles.back} onClick={onBack}>
          <Chevron />
          Library
        </button>
        <button type="button" className={styles.whole} onClick={onWhole}>
          Full library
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
    </>
  );

  return (
    <div
      ref={box}
      className={styles.inside}
      data-section={section === "Math" ? "math" : "rw"}
      data-fresh={fresh || undefined}
      onKeyDown={(e) => e.key === "Escape" && onBack()}
    >
      <div className={styles.page} data-page="">
        {wide ? (
          <>
            <div className={styles.left}>
              {start}
              {domains.map((d) => (
                <h3 key={d.name} className={styles.domain} data-open={d === beside || undefined}>
                  {nameOf(d, d === beside)}
                </h3>
              ))}
            </div>
            <section key={beside.name} className={styles.beside} aria-label={beside.name}>
              <div className={styles.head}>
                <h3>{beside.name}</h3>
                <span>{platinum(beside)}</span>
              </div>
              {foldersOf(beside)}
            </section>
          </>
        ) : (
          <>
            {start}
            {domains.map((d) => (
              <section
                key={d.name}
                className={styles.domain}
                data-open={open === d.name || undefined}
              >
                <h3>{nameOf(d, open === d.name)}</h3>
                <div className={styles.body} inert={open !== d.name}>
                  <div>{foldersOf(d)}</div>
                </div>
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
