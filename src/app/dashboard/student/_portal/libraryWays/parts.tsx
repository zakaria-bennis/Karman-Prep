"use client";
// The pieces the test Libraries share.
import { useEffect, useRef } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { cover } from "@/lib/flight/hold";
import { SECTIONS, type Domain, type Section } from "../skills72";
import { lineOf, proficient } from "./data";
import s from "./ways.module.css";

/** The page's own film holds still while one of these skies is over it. */
export function useCover() {
  useEffect(() => cover(), []);
}

export function Chevron() {
  return (
    <svg className={s.chevron} viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M6.5 3.5 12 9l-5.5 5.5" />
    </svg>
  );
}

/** The chosen skill, its length, and Start. Its name opens the skill's own page. */
export function Next({
  name,
  bright = true,
  onStart,
  onOpen,
}: {
  name: string;
  bright?: boolean;
  onStart: (from: Element) => void;
  onOpen: () => void;
}) {
  return (
    <div className={s.next}>
      <button type="button" className={s.nextName} onClick={onOpen}>
        <b>
          {name}
          <Chevron />
        </b>
        <small>{lineOf(name)}</small>
      </button>
      <button
        type="button"
        className={bright ? kit.go : kit.quiet}
        aria-label={`Start ${name}`}
        onClick={(e) => onStart(e.currentTarget)}
      >
        Start
      </button>
    </div>
  );
}

/** The two subjects, then the subject's domains. */
export function Places({
  section,
  domains,
  at,
  onSection,
  onDomain,
}: {
  section: Section;
  domains: Domain[];
  at: number;
  onSection: (section: Section) => void;
  onDomain: (index: number) => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = row.current;
    const chip = box?.children[at] as HTMLElement | undefined;
    if (box && chip)
      box.scrollTo({
        left: chip.offsetLeft - (box.clientWidth - chip.clientWidth) / 2,
        behavior: "smooth",
      });
  }, [at, section]);
  return (
    <header className={s.places}>
      <div className={s.sections} role="group" aria-label="Subject">
        {SECTIONS.map((n) => (
          <button key={n} type="button" aria-pressed={n === section} onClick={() => onSection(n)}>
            {n}
          </button>
        ))}
      </div>
      <div ref={row} className={s.domains} role="group" aria-label="Domain">
        {domains.map((d, i) => (
          <button key={d.name} type="button" aria-pressed={i === at} onClick={() => onDomain(i)}>
            {d.name}
            <span>
              {proficient(d)}/{d.skills.length}
            </span>
          </button>
        ))}
      </div>
    </header>
  );
}
