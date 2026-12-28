"use client";

// One side of the Library (Reading and Writing, or Math), in two pages so nothing is crowded (founder,
// 2026-11-15: "we can have subpages. We'll just focus on the domains first"):
//   Library      the side as a whole: a ring of where the skills stand, today's two tasks, the ways to
//                practice, and the four domains to compare. Choosing a domain opens it.
//   DomainPage   one domain: how far it is, a time trial or Endless on all of it, its skills in folders
//                (founder, 2026-12-27) and, for grammar, the ten grammar lessons.
// On a phone the first page is his order of 2026-12-27: the main progress, the six ways to practice each
// under its icon, the four domains two by two, each in its own ring, and today's two tasks.
// A level is one of four shades of blue in both modes (its card alone is metal), and every mark has a
// thin edge so it stands clear of the glass. Bands are cut clean where two levels meet: no blending.
// The levels and question counts are the student's own (useSkills); signed out, the stand-ins.
import { placeName, standOf, standingCounts } from "@/lib/play/mastery";
import { useEffect, useRef, type ReactNode } from "react";
import { CardMark } from "./cards/CardMark";
import { CardPic } from "./cards/CardPic";
import styles from "./library.module.css";
import { GRAMMAR_DOMAIN } from "@/lib/lessons/grammar";
import { GrammarLessons } from "./GrammarLessons";
import { openedAt } from "./folders/left-open";
import { SkillFolders } from "./folders/SkillFolders";
import { useCameBack } from "./LibrarySkills";
import { EndlessButton, Modes, Today, TrialButton } from "./practice";
import { WorkshopBanner } from "./Workshops";
import type { OpenSkill } from "./SkillPage";
import {
  LEVELS,
  PLACES,
  SECTIONS,
  TOP,
  TOP_DOWN,
  type Domain,
  type Section,
  type Skill,
} from "./skills72";
import { useOriginCount, useSkills } from "./portalData";
import { buzz } from "./buzz";
import { useNextSets } from "./useNextSets";
import { useStill } from "@/lib/painting/useStill";
import { ringOf } from "@/components/portal-kit/levels";

// the ring is drawn in the portals' shared kit; the Library hands it on as before
export { ringOf };

export { SECTIONS, type Section };

/** How many skills sit at each level, from Not started to Platinum. */
export const tally = (skills: Skill[]) =>
  LEVELS.map((_, level) => skills.filter((s) => s.level === level).length);
const share = (skills: Skill[]) => ((tally(skills)[TOP] / skills.length) * 100).toFixed(1);

/** How far a domain has climbed, of 1: every skill counts for its level (none 0, Bronze 1, up to Platinum 4).
 *  An average, so a domain of twelve skills compares with one of six. */
const climb = (d: Domain) => d.skills.reduce((n, sk) => n + sk.level, 0) / (d.skills.length * TOP);

const platinum = (d: Domain) => `${tally(d.skills)[TOP]} of ${d.skills.length} Platinum`;

const far = (d: Domain) => `${Math.round(climb(d) * 100)}%`;

/** A domain's own ring: its skills cut by level, and how far it has climbed. */
function DomainRing({ domain }: { domain: Domain }) {
  return (
    <span className={styles.ring} role="img" aria-label={`${far(domain)} of the way to Platinum`}>
      <i data-ring style={{ background: ringOf(tally(domain.skills)) }} />
      <span>
        <b>{far(domain)}</b>
        to Platinum
      </span>
    </span>
  );
}

/** A skill's question count. An admin sees it split into original and generated (founder, 2026-11-22). */
function Qty({ name, questions }: { name: string; questions: number }) {
  const origin = useOriginCount(name);
  if (!origin) return <span className={styles.qty}>{questions} questions</span>;
  return (
    <span className={styles.qty} title="Admin only: students see one count">
      {origin.original.toLocaleString("en-US")} original, {origin.generated.toLocaleString("en-US")}{" "}
      generated
    </span>
  );
}

/** A band cut clean by level, as wide as it is given: the same picture as the ring, laid flat. */
function Band({ skills }: { skills: Skill[] }) {
  const counts = tally(skills);
  return (
    <span className={styles.band} aria-hidden="true">
      {TOP_DOWN.map(
        (level) =>
          counts[level] > 0 && (
            <i key={level} data-level={level} style={{ flexGrow: counts[level] }} />
          )
      )}
    </span>
  );
}

/** The key: each place a skill can stand, its mark, and how many skills are there. */
function Key({ skills, onLevel }: { skills: Skill[]; onLevel?: (standing: string) => void }) {
  const counts = standingCounts(skills);
  return (
    <ul className={styles.key}>
      {PLACES.map(({ name, at, level, tried }) => {
        const inner = (
          <>
            {/* the level's own small card: a blue square beside the word Gold "looks weird" (founder, 2026-12-24) */}
            <CardMark level={level} tried={tried} size={20} />
            {name}
            <b>{counts[at]}</b>
          </>
        );
        return (
          <li key={name}>
            {onLevel ? (
              <button type="button" disabled={!counts[at]} onClick={() => onLevel(name)}>
                {inner}
              </button>
            ) : (
              <span>{inner}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function Library({
  rail,
  section,
  taught,
  pro,
  onDomain,
}: {
  /** the desktop rail; null until the screen is known (panels.ts) */
  rail: boolean | null;
  section: Section;
  /** A Cohort or Private student: the workshop stands where the Daily 10 and challenge would. */
  taught: boolean;
  /** A Pro student may see the workshops coming up. */
  pro: boolean;
  onDomain: (domain: string) => void;
}) {
  const still = useStill();
  const root = useRef<HTMLDivElement>(null);
  const domains = useSkills()[section];
  const all = domains.flatMap((d) => d.skills);
  const bank = all.reduce((n, s) => n + s.questions, 0);
  // The weakest domain is the one that has climbed least. A tie goes to the domain with more skills not started.
  // with nothing practiced yet no domain is weaker than another, so none is named
  const weakest = domains.some((d) => climb(d) > 0)
    ? [...domains].sort((x, y) => climb(x) - climb(y) || tally(y.skills)[0] - tally(x.skills)[0])[0]
    : null;

  useEffect(() => {
    if (still || !root.current) return;
    let revert = () => {};
    let gone = false;
    import("gsap").then(({ gsap }) => {
      if (gone || !root.current) return;
      const ctx = gsap.context(() => {
        // the ring opens fast and eases to a stop, once each time a side is opened (DESIGN.md 11: a
        // figure draws itself once, in --t-figure)
        gsap.fromTo(
          "[data-ring]",
          { "--sweep": 0 },
          { "--sweep": 1, duration: 0.45, ease: "expo.out" }
        );
        gsap.fromTo(
          "[data-grow]",
          { scaleX: 0 },
          { scaleX: 1, duration: 0.45, ease: "power3.out", stagger: 0.04 }
        );
      }, root);
      revert = () => ctx.revert();
    });
    return () => {
      gone = true;
      revert();
    };
  }, [still, section]);

  const standing = (
    <section
      key="standing"
      className={`${styles.glass} ${styles.standing}`}
      aria-label="Where your skills stand"
    >
      <div className={styles.ring} role="img" aria-label={`${share(all)}% of skills mastered`}>
        <i data-ring style={{ background: ringOf(tally(all)) }} />
        <p>
          <b>{share(all)}%</b>
          skills mastered
        </p>
      </div>
      <div className={styles.standingWords}>
        <Key skills={all} onLevel={onDomain} />
        <p className={styles.bank}>
          {bank.toLocaleString("en-US")} total {section === "Math" ? "math" : "reading and writing"}{" "}
          questions
        </p>
      </div>
    </section>
  );
  // a taught student has the Daily 10 and the challenge question on Homework; here, in their place, is this
  // side's workshop
  const today = (
    <div key="today" className={styles.day}>
      {taught ? <WorkshopBanner section={section} /> : <Today />}
    </div>
  );
  const modes = (
    <div key="modes" className={styles.ways}>
      <Modes workshops={pro} section={section} />
    </div>
  );
  // one list, two looks (library.module.css): on a phone each domain is a piece of glass with its ring, on a computer
  // a row of one panel with its band
  const fours = (
    <section key="domains" className={`${styles.glass} ${styles.domains}`} aria-label="Domains">
      <h2>Domains</h2>
      <ul>
        {domains.map((domain) => {
          const first = domain === weakest;
          return (
            <li key={domain.name}>
              <button
                type="button"
                className={styles.domain}
                data-first={first || undefined}
                aria-label={`${domain.name}, ${far(domain)} of the way to Platinum, ${platinum(domain)}${first ? ", weakest domain" : ""}`}
                onClick={() => {
                  buzz(8);
                  onDomain(domain.name);
                }}
              >
                <DomainRing domain={domain} />
                <span className={styles.name}>
                  {domain.name}
                  {first && <small>Weakest domain</small>}
                </span>
                <span className={styles.grow} data-grow>
                  <Band skills={domain.skills} />
                </span>
                <span className={styles.tally}>
                  <b>{tally(domain.skills)[TOP]}</b> of {domain.skills.length}
                  <span> Platinum</span>
                </span>
                <svg
                  className={styles.go}
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  aria-hidden="true"
                >
                  <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
                </svg>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
  // the order a phone shows them in is the order they are read in; until the screen is known the styles set it
  const parts: ReactNode[] =
    rail === false ? [standing, modes, fours, today] : [standing, today, modes, fours];
  return (
    <div ref={root} className={`${styles.library} ${styles.subject}`}>
      {parts}
    </div>
  );
}

/** One domain: where it stands, the two ways to practice all of it, and its skills in folders. */
export function DomainPage({
  section,
  domain,
  onOpen,
}: {
  section: Section;
  domain: Domain;
  onOpen: (skill: OpenSkill) => void;
}) {
  const still = useStill();
  const box = useRef<HTMLDivElement>(null);
  const { start, layer } = useNextSets();
  useCameBack(box);
  const questions = domain.skills.reduce((n, s) => n + s.questions, 0);
  return (
    <>
      <div ref={box} className={styles.library}>
        <section className={`${styles.glass} ${styles.summary}`} aria-label="Where it stands">
          <DomainRing domain={domain} />
          <p className={styles.count}>
            <b>{platinum(domain)}</b>
            <span className={styles.bank}>{questions.toLocaleString("en-US")} questions</span>
          </p>
          <div className={styles.both}>
            <TrialButton kind="domain" name={domain.name} />
            <EndlessButton kind="domain" name={domain.name} />
          </div>
        </section>

        <section className={`${styles.glass} ${styles.folders}`} aria-label="Skills">
          <SkillFolders
            domain={domain}
            still={still}
            shut
            onStart={start}
            onSkill={(skill) => {
              openedAt(section, domain, skill.name);
              buzz(8);
              onOpen({ ...skill, domain: domain.name });
            }}
          />
        </section>

        {domain.name === GRAMMAR_DOMAIN && <GrammarLessons />}
      </div>
      {/* outside the page's own pieces: the quiz a Start opens */}
      {layer}
    </>
  );
}

/** Every skill at one level (or in progress), across the side's domains. It has no share or filter of its own: it is
 *  already one level, so those would say nothing (founder, 2026-11-15). */
export function LevelPage({
  section,
  standing,
  onOpen,
}: {
  section: Section;
  /** One of STANDINGS (src/lib/play/mastery.ts). */
  standing: string;
  onOpen: (skill: OpenSkill) => void;
}) {
  const skills = useSkills();
  const groups = skills[section]
    .map((domain) => ({ domain, skills: domain.skills.filter((sk) => placeName(sk) === standing) }))
    .filter((g) => g.skills.length > 0);
  const count = groups.reduce((n, g) => n + g.skills.length, 0);
  return (
    <div className={styles.library}>
      <p className={styles.lede}>
        <b>{count}</b> {count === 1 ? "skill" : "skills"} in {section}
      </p>
      {groups.map(({ domain, skills }) => (
        <section key={domain.name} className={`${styles.glass} ${styles.skills}`}>
          <h2 className={styles.group}>{domain.name}</h2>
          <ul>
            {skills.map((skill) => (
              <li key={skill.name}>
                <button
                  type="button"
                  className={styles.skill}
                  onClick={() => {
                    buzz(8);
                    onOpen({
                      ...skill,
                      domain: standing,
                    });
                  }}
                >
                  <span className={styles.label}>{skill.name}</span>
                  <Qty name={skill.name} questions={skill.questions} />
                  <span className={styles.mini}>
                    <CardPic skill={skill.name} {...standOf(skill)} label />
                  </span>
                  <svg
                    className={styles.go}
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    aria-hidden="true"
                  >
                    <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
