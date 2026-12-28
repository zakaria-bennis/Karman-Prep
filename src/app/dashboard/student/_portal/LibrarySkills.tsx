"use client";
// A subject's skills, a page of its own from the Library's opening (founder, 2026-12-27): the next set first, then the
// subject's four domains, and in a domain its skills in folders (founder, 2026-12-25; folders/SkillFolders.tsx), each
// skill with its small card, whose metal is its level, and its own Start. The cards in full are in Rewards. On a phone a
// domain folds open in place; on a computer its folders stand beside the four. A skill's page leads back to its folder
// (folders/left-open.ts). It is drawn once the screen is known (ShellPage.tsx), so it never changes its shape.
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { useStill } from "@/lib/painting/useStill";
import { LevelLine } from "./cards/LevelLine";
import { cameBack, keepOpen, leftOpen, openedAt, settled } from "./folders/left-open";
import { SkillFolders } from "./folders/SkillFolders";
import lib from "./library.module.css";
import { Chevron, NextUp } from "./LibrarySign";
import { useSkills } from "./portalData";
import type { OpenSkill } from "./SkillPage";
import { TOP, type Domain, type Section, type Skill } from "./skills72";
import { useNextSets } from "./useNextSets";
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

/** Back from a skill's page, at that skill: its row is in view and holds the keyboard. */
export function useCameBack(box: RefObject<HTMLElement | null>) {
  const [from] = useState(cameBack);
  useEffect(() => {
    settled();
    const row = [...(box.current?.querySelectorAll<HTMLElement>("[data-skill]") ?? [])].find(
      (x) => x.dataset.skill === from && !x.closest("[inert]")
    );
    row?.scrollIntoView({ block: "center" });
    row?.focus({ preventScroll: true });
  }, [box, from]);
}

export function LibrarySkills({
  section,
  onSkill,
}: {
  section: Section;
  onSkill: (skill: OpenSkill) => void;
}) {
  const still = useStill();
  const domains = useSkills()[section];
  const { next: nextOf, start, layer } = useNextSets();
  const next = nextOf[section];
  const wide = useSyncExternalStore(onWide, isWide, () => false);
  const box = useRef<HTMLDivElement>(null);
  const home = domains.find((d) => d.skills.some((s) => s.name === next.name)) ?? domains[0];
  const [open, setOpen] = useState<string | null>(() => {
    const kept = leftOpen(section);
    return kept ? (kept[0] ?? null) : home.name;
  });
  useCameBack(box);

  const choose = (name: string, row: HTMLElement) => {
    const to = open === name && !wide ? null : name;
    setOpen(to);
    keepOpen(section, to ? [to] : []);
    if (!to || wide) return;
    // its folders come up under its name once the domain open above it has folded away
    window.setTimeout(
      () => row.scrollIntoView({ block: "start", behavior: still ? "instant" : "smooth" }),
      still ? 0 : 320
    );
  };
  const show = (skill: Skill, domain: Domain) => {
    openedAt(section, domain, skill.name);
    onSkill({ ...skill, domain: domain.name });
  };

  const skill = home.skills.find((s) => s.name === next.name);
  const beside = domains.find((d) => d.name === open) ?? home;
  const foldersOf = (d: Domain) => (
    <SkillFolders
      key={d.name}
      domain={d}
      still={still}
      onStart={start}
      onSkill={(s) => show(s, d)}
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
  const first = (
    <div className={`${lib.glass} ${styles.first}`}>
      <NextUp
        next={next}
        onStart={(from) => start(next, from)}
        onOpen={() => skill && show(skill, home)}
      />
    </div>
  );

  return (
    <>
      <div ref={box} className={`${lib.library} ${styles.page}`}>
        {wide ? (
          <>
            <div className={styles.left}>
              {first}
              {domains.map((d) => (
                <h2
                  key={d.name}
                  className={`${lib.glass} ${styles.domain}`}
                  data-open={d === beside || undefined}
                >
                  {nameOf(d, d === beside)}
                </h2>
              ))}
            </div>
            <section
              key={beside.name}
              className={`${lib.glass} ${styles.beside}`}
              aria-label={beside.name}
            >
              <div className={styles.head}>
                <h3>{beside.name}</h3>
                <span>{platinum(beside)}</span>
              </div>
              {foldersOf(beside)}
            </section>
          </>
        ) : (
          <>
            {first}
            {domains.map((d) => (
              <section
                key={d.name}
                className={`${lib.glass} ${styles.domain}`}
                data-open={open === d.name || undefined}
              >
                <h2>{nameOf(d, open === d.name)}</h2>
                <div className={styles.body} inert={open !== d.name}>
                  <div>{foldersOf(d)}</div>
                </div>
              </section>
            ))}
          </>
        )}
      </div>
      {/* outside the page's own pieces: the quiz a Start opens */}
      {layer}
    </>
  );
}
