"use client";
// The Mistake Log's first view, To fix (founder, 2026-12-28: "A, by subject"; he did not want "a ton of lists"). The
// eight domains stand under their two sections, Math first, each with a bar: green is fixed, red is left, and the
// domain with the most mistakes fills its line. A domain opens to its skills with something left, the most first,
// and to a review of only those. A skill opens its own mistakes (SkillMistakes).
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { useStill } from "@/lib/painting/useStill";
import { MODES, type Asked, type Subject } from "./mistakeLogData";
import log from "./mistakeLog.module.css";
import styles from "./mistakeLogSubjects.module.css";
import {
  BackIn,
  Chevron,
  Close,
  QuestionRow,
  dayName,
  type Marked,
  type Ways,
} from "./MistakeLogViews";
import type { Student } from "./progressData";
import type { Section } from "./skills72";

/** How long a domain takes to open, in seconds. */
const OPENS = 0.26;

/** An opened domain is brought into view with its skills: whole, or from its own name when it is taller than the log. */
function reveal(domain: HTMLElement, still: boolean) {
  const view = domain.closest<HTMLElement>("[data-scroll]");
  if (!view) return;
  const [d, v] = [domain.getBoundingClientRect(), view.getBoundingClientRect()];
  const by =
    d.top < v.top || d.height > v.height
      ? d.top - v.top
      : Math.max(0, d.bottom - v.bottom + parseFloat(getComputedStyle(view).paddingBottom || "0"));
  if (by) view.scrollBy?.({ top: by, behavior: still ? "auto" : "smooth" });
}

export function Subjects({
  subjects,
  open,
  skill,
  locked,
  onOpen,
  onSkill,
  onFix,
}: {
  subjects: Record<Section, Subject[]>;
  /** The domain whose skills are shown. */
  open: string | null;
  /** The skill whose mistakes are open beside the log. */
  skill?: string | null;
  /** Free's questions are used up: no review is offered. */
  locked: boolean;
  onOpen: (domain: string | null) => void;
  onSkill: (skill: string) => void;
  onFix: (left: readonly string[], from: Element) => void;
}) {
  const still = useStill();
  const opened = useRef<HTMLDivElement>(null);
  const first = useRef(open);
  useEffect(() => {
    // not one that was open when the page came back: the list is put where it was left
    if (first.current === open) return;
    first.current = null;
    if (!open) return;
    // once it has its height, and one closed above it has lost its own
    const wait = setTimeout(
      () => opened.current && reveal(opened.current, still),
      still ? 0 : OPENS * 1000 + 40
    );
    return () => clearTimeout(wait);
  }, [open, still]);
  const sections = [
    ["Math", subjects.Math],
    ["Reading and Writing", subjects["Reading and Writing"]],
  ] as const;
  const most = Math.max(
    1,
    ...sections.flatMap(([, all]) => all.map((d) => d.left.length + d.fixed))
  );
  return (
    <div className={styles.subjects}>
      {sections.map(([section, domains]) => (
        <section key={section} aria-label={section}>
          <h2>
            {section}{" "}
            <span>{domains.reduce((n, d) => n + d.left.length, 0).toLocaleString("en-US")}</span>
          </h2>
          {domains.map((d) => {
            const left = d.left.length;
            const isOpen = open === d.name && left > 0;
            return (
              <div key={d.name} ref={isOpen ? opened : undefined}>
                <button
                  type="button"
                  className={styles.domain}
                  aria-label={`${d.name}, ${left} to fix, ${d.fixed} fixed`}
                  aria-expanded={left ? isOpen : undefined}
                  disabled={!left}
                  onClick={() => onOpen(isOpen ? null : d.name)}
                >
                  <b>{d.name}</b>
                  <span className={styles.count}>{left}</span>
                  <span className={styles.chevron}>{left > 0 && <Chevron />}</span>
                  <span className={styles.bar}>
                    {d.fixed > 0 && <i data-is="fixed" style={{ flexGrow: d.fixed }} />}
                    {left > 0 && <i data-is="left" style={{ flexGrow: left }} />}
                    {left + d.fixed < most && <i style={{ flexGrow: most - left - d.fixed }} />}
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      className={styles.skills}
                      initial={still ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={still ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: still ? 0 : OPENS, ease: [0.22, 1, 0.36, 1] }}
                    >
                      {d.skills.map((s) => (
                        <button
                          key={s.name}
                          type="button"
                          className={styles.skill}
                          aria-label={`${s.name}, ${s.left} to fix`}
                          aria-current={skill === s.name || undefined}
                          onClick={() => onSkill(s.name)}
                        >
                          <span>{s.name}</span>
                          <b>{s.left}</b>
                          <Chevron />
                        </button>
                      ))}
                      {!locked && (
                        <button
                          type="button"
                          className={`${kit.quiet} ${styles.only}`}
                          aria-label={`Fix only these: ${d.name}`}
                          onClick={(e) => onFix(d.left, e.currentTarget)}
                        >
                          Fix only these
                        </button>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}

/** One skill's mistakes: those left first, then the fixed, each once and the newest first. */
export function SkillMistakes({
  student,
  skill,
  asked,
  named,
  markOf,
  flags,
  ways,
  loading,
  onEarlier,
  onOpen,
}: {
  student: Student;
  skill: string;
  asked: Asked[];
  /** Whether the page's own title already names the skill (a phone). */
  named: boolean;
  markOf: (q: Asked) => Marked;
  flags: boolean;
  ways: Ways;
  loading: boolean;
  /** Brings the ones from work not sent yet; nothing when all are here. */
  onEarlier?: () => void;
  onOpen: (q: Asked) => void;
}) {
  return (
    <>
      {(!named || ways.back || ways.close) && (
        <header className={log.qhead}>
          {ways.back ? (
            <BackIn back={ways.back} />
          ) : (
            <div className={log.head}>{!named && <h2>{skill}</h2>}</div>
          )}
          {ways.close && <Close close={ways.close} />}
        </header>
      )}
      <ul className={log.rows}>
        {asked.map((q) => (
          <QuestionRow
            key={q.id}
            q={q}
            name={q.mode === "skill" ? MODES.skill : q.sessionName}
            small={dayName(student, q.day)}
            marked={markOf(q)}
            flags={flags}
            current={false}
            checks
            onOpen={() => onOpen(q)}
          />
        ))}
      </ul>
      {onEarlier && (
        <button
          type="button"
          className={`${kit.quiet} ${log.more}`}
          disabled={loading}
          onClick={onEarlier}
        >
          {loading ? "Loading" : "Show earlier"}
        </button>
      )}
    </>
  );
}
