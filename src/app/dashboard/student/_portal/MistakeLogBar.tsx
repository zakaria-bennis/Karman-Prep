"use client";
// The one bar over the Mistake Log's list (founder, 2026-12-28: "a top bar that goes right underneath it and allows
// you to filter. It would be like a switch for day, week, month, 3 months, and year, and you can also filter by
// subject or whatever"). With room: the switch, then what is shown, the subject and the activity as three menus. On a
// phone, or beside an open question: the switch and one button that opens all three in a panel.
// A subject or an activity can be on with others, and its menu stays open meanwhile; what is shown is one thing.
import { useEffect, useRef, useState, type ReactNode } from "react";
import lib from "./library.module.css";
import {
  MODES_MANY,
  SHOWN,
  SPAN_NAMES,
  sifted,
  type Mode,
  type Shown,
  type Sift,
  type Span,
} from "./mistakeLogData";
import styles from "./mistakeLogBar.module.css";
import { SECTIONS, SKILLS, type Section } from "./skills72";
import { usesKeys } from "./keepFocus";

export type Filter = { span: Span; shown: Shown; sift: Sift };

const flip = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
const namesOf = (section: Section) => SKILLS[section].map((d) => d.name);

/** What the subject button says: a section by its name when just that one is chosen, or how many domains are. */
export function subjectSaid(domains: readonly string[]): string {
  if (!domains.length) return "All subjects";
  const whole = SECTIONS.find((s) => {
    const names = namesOf(s);
    return names.length === domains.length && names.every((n) => domains.includes(n));
  });
  return whole ?? (domains.length === 1 ? "1 domain" : `${domains.length} domains`);
}
const modesSaid = (modes: readonly Mode[]) =>
  !modes.length
    ? "All activities"
    : modes.length === 1
      ? MODES_MANY[modes[0]]
      : `${modes.length} activities`;

const Down = () => (
  <svg className={styles.down} viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
    <path d="M5 8l5 5 5-5" />
  </svg>
);

/** A choice in a menu. One that can be on with others wears a small box, ticked when on, dashed when partly on. */
function Choice({
  on,
  part = false,
  strong,
  under,
  onPick,
  children,
}: {
  on: boolean;
  part?: boolean;
  strong?: boolean;
  /** A domain, under its section. */
  under?: boolean;
  onPick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={part ? "mixed" : on}
      className={styles.choice}
      data-strong={strong || undefined}
      data-under={under || undefined}
      onClick={onPick}
    >
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
        <rect x="2.500" y="2.500" width="15" height="15" rx="4.500" />
        {(on || part) && <path d={part ? "M6.500 10h7" : "M6 10.300l2.700 2.700L14 7.500"} />}
      </svg>
      <span>{children}</span>
    </button>
  );
}

function Subjects({ sift, onSift }: { sift: Sift; onSift: (next: Sift) => void }) {
  const set = (domains: string[]) => onSift({ ...sift, domains });
  return (
    <>
      <Choice on={!sift.domains.length} strong onPick={() => set([])}>
        All subjects
      </Choice>
      {SECTIONS.map((section) => {
        const names = namesOf(section);
        const chosen = names.filter((n) => sift.domains.includes(n)).length;
        const all = chosen === names.length;
        return (
          <div key={section} role="group" aria-label={section}>
            {/* a section's row takes or drops all four of its domains at once */}
            <Choice
              on={all}
              part={chosen > 0 && !all}
              strong
              onPick={() =>
                set(
                  all
                    ? sift.domains.filter((n) => !names.includes(n))
                    : [...new Set([...sift.domains, ...names])]
                )
              }
            >
              {section}
            </Choice>
            {names.map((name) => (
              <Choice
                key={name}
                under
                on={sift.domains.includes(name)}
                onPick={() => set(flip(sift.domains, name))}
              >
                {name}
              </Choice>
            ))}
          </div>
        );
      })}
    </>
  );
}

function Activities({ sift, onSift }: { sift: Sift; onSift: (next: Sift) => void }) {
  return (
    <>
      <Choice on={!sift.modes.length} strong onPick={() => onSift({ ...sift, modes: [] })}>
        All activities
      </Choice>
      {(Object.keys(MODES_MANY) as Mode[]).map((mode) => (
        <Choice
          key={mode}
          on={sift.modes.includes(mode)}
          onPick={() => onSift({ ...sift, modes: flip(sift.modes, mode) })}
        >
          {MODES_MANY[mode]}
        </Choice>
      ))}
    </>
  );
}

type Open = "shown" | "subjects" | "activities" | "all";

export function MistakeLogBar({
  filter,
  wide,
  onFilter,
}: {
  filter: Filter;
  /** There is room for the three menus beside the switch. */
  wide: boolean;
  onFilter: (next: Filter) => void;
}) {
  const { span, shown, sift } = filter;
  const [opened, setOpen] = useState<Open | null>(null);
  // a menu that has no button any more, since the bar changed its width, is not open
  const open = opened && (opened === "all") !== wide ? opened : null;
  const [activities, setActivities] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const onSift = (next: Sift) => onFilter({ ...filter, sift: next });

  useEffect(() => {
    if (!open) return;
    // Escape closes the menu and goes no further, so it does not also close what is open beside it
    const key = (e: KeyboardEvent) => {
      // the arrows go through the open menu's choices, from its button too
      const way = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      const pop = root.current?.querySelector("[data-popover]");
      if (way && pop && root.current?.contains(document.activeElement)) {
        e.preventDefault();
        const all = [...pop.querySelectorAll<HTMLElement>("button")];
        const at = all.indexOf(document.activeElement as HTMLElement);
        all[
          at < 0 ? (way > 0 ? 0 : all.length - 1) : (at + way + all.length) % all.length
        ]?.focus();
        return;
      }
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(null);
      root.current?.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus();
    };
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener("keydown", key, true);
    window.addEventListener("pointerdown", away);
    return () => {
      document.removeEventListener("keydown", key, true);
      window.removeEventListener("pointerdown", away);
    };
  }, [open]);

  const menu = (key: Open, name: string, said: string, on: boolean, body: ReactNode) => (
    <div className={styles.pick}>
      <button
        type="button"
        className={styles.picker}
        data-on={on || undefined}
        aria-expanded={open === key}
        onClick={() => setOpen(open === key ? null : key)}
      >
        {said}
        <Down />
      </button>
      {open === key && (
        <div className={styles.menu} role="group" aria-label={name} data-popover>
          {body}
        </div>
      )}
    </div>
  );
  const changed = shown !== "To fix" || sifted(sift);

  return (
    <div
      ref={root}
      className={`${lib.glass} ${styles.bar}`}
      role="group"
      aria-label="Filter"
      data-wide={wide || undefined}
    >
      <div className={styles.spans} role="group" aria-label="How far back">
        {SPAN_NAMES.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={span === name}
            onClick={() => onFilter({ ...filter, span: name })}
          >
            {name}
          </button>
        ))}
      </div>
      {wide ? (
        <div className={styles.menus}>
          {menu(
            "shown",
            "Show",
            shown,
            shown !== "To fix",
            SHOWN.map((name) => (
              <button
                key={name}
                type="button"
                className={styles.choice}
                aria-pressed={shown === name}
                onClick={() => {
                  onFilter({ ...filter, shown: name });
                  // the choice goes away with its menu: the keyboard goes back to the menu's button
                  if (usesKeys())
                    root.current?.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus();
                  setOpen(null);
                }}
              >
                {name}
              </button>
            ))
          )}
          {menu(
            "subjects",
            "Subject",
            subjectSaid(sift.domains),
            sift.domains.length > 0,
            <Subjects sift={sift} onSift={onSift} />
          )}
          {menu(
            "activities",
            "Activities",
            modesSaid(sift.modes),
            sift.modes.length > 0,
            <Activities sift={sift} onSift={onSift} />
          )}
        </div>
      ) : (
        <>
          <button
            type="button"
            className={styles.icon}
            aria-label={changed ? "Filter, on" : "Filter"}
            aria-expanded={open === "all"}
            data-on={changed || undefined}
            onClick={() => setOpen(open === "all" ? null : "all")}
          >
            <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">
              <path d="M4 7h16M7 12h10M10 17h4" />
            </svg>
          </button>
          {open === "all" && (
            <div className={styles.menu} role="group" aria-label="Filter choices" data-popover>
              <h3>Show</h3>
              <div className={styles.chips}>
                {SHOWN.map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={shown === name}
                    onClick={() => onFilter({ ...filter, shown: name })}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <h3>Subject</h3>
              <Subjects sift={sift} onSift={onSift} />
              <button
                type="button"
                className={styles.fold}
                aria-expanded={activities}
                onClick={() => setActivities(!activities)}
              >
                {modesSaid(sift.modes)}
                <Down />
              </button>
              {activities && <Activities sift={sift} onSift={onSift} />}
            </div>
          )}
        </>
      )}
    </div>
  );
}
