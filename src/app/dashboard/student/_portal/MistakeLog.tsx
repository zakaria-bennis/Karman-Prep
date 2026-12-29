"use client";

// The Mistake Log (founder, 2026-11-15 and 2026-11-16). It began as History, a page inside Progress;
// he renamed it and gave it its own place in the menu.
//   To fix      the eight domains, each with a bar of its mistakes fixed and left (MistakeLogSubjects.tsx). It comes
//               first (founder, 2026-12-28: "A, by subject", in place of the list of every missed question).
//   Sessions    every sitting, newest first, by day: skill sets, the Daily 10, full-length exams,
//               challenge questions, time trials, endless mode and reviews of mistakes.
//   Bookmarks   every question the student kept. A Cohort or Private student can also flag a question
//               for their tutor; a flagged question is a bookmark that carries a small flag.
// One button starts a review of the mistakes still to put right (MistakeLogFix.tsx): on top of the log on
// a computer, at its foot on a phone.
// Three menus narrow Sessions and Bookmarks: activities, domains, skills, each taking several choices
// (MistakeLogSift.tsx). Never by difficulty. To fix is sorted by subject already and has none.
// Nothing is open until it is picked (founder, 2026-11-16: "we don't just have questions populating
// for no reason"). The way through it:
//   1. The log alone, across the whole page.
//   2. Pick a sitting: the log draws in to the left and a pane comes in from the right with an
//      overview of that sitting. It lists no questions.
//   3. From the overview, go on to its questions (all, or the missed), and from those to one
//      question: the student's answer, the right answer and the explanation. No retry.
// In Bookmarks a row is a question, so picking one opens that question. In To fix a domain opens to its skills
// where it stands, and a skill opens its mistakes, each of which opens its question.
// With room, both panes scroll inside their own glass. On a phone each step is a page of its own and
// the page's own way back steps out of it (told through `onTrail`). There the log is as tall as the
// screen and its list scrolls inside it, over the button; what is opened from it scrolls the page.
// Escape steps back one level everywhere. Everything here is a stand-in (mistakeLogData.ts).
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { forgetSavedCalculator } from "@/lib/quiz/saved-calculator";
import lib from "./library.module.css";
import { useMistakeMore } from "./MistakeLogMore";
import { SavedCalculator } from "./MistakeLogCalculator";
import { FixMistakes } from "./MistakeLogFix";
import {
  MODES,
  NO_SIFT,
  bySubject,
  fits,
  fitsFiled,
  missesOf,
  fromReal,
  sifted,
  sittingsOf,
  putRight,
  toFix,
  type Asked,
  type RealSitting,
  type Sift,
} from "./mistakeLogData";
import { NOT_SAVED, saveMark } from "./saveMark";
import styles from "./mistakeLog.module.css";
import { LogEmpty, StartDaily } from "./MistakeLogEmpty";
import { Sifts } from "./MistakeLogSift";
import { SkillMistakes, Subjects } from "./MistakeLogSubjects";
import {
  Chevron,
  QuestionRow,
  QuestionView,
  SessionOverview,
  SessionQuestions,
  dayName,
  took,
  within,
  type Marked,
  type Ways,
  type Within,
} from "./MistakeLogViews";
import type { Found } from "./progressBreakdowns";
import { activity, type Student } from "./progressData";
import { minSecWords, timeOfDay } from "./progressStats";
import { ledgerOf } from "@/lib/portal/still-missed";
import { useEarlierSittings } from "./earlierSittings";
import { useJustRight } from "./justDone";
import { usePortalData, useSittingsRead, useSkills, useStudentWithSittings } from "./portalData";
import DidntLoad from "./DidntLoad";
import { useBackSteps } from "./backSteps";
import { DAILY } from "./play/demo-questions";
import { demoOf } from "./play/requestOf";
import { isLocked } from "@/lib/portal/locks";
import { say } from "./say";
import { QUESTIONS } from "@/lib/study-plan/minutes";
import { useStill } from "@/lib/painting/useStill";
import kit from "@/components/portal-kit/kit.module.css";

const LENSES = ["To fix", "Sessions", "Bookmarks"] as const;
type Lens = (typeof LENSES)[number];
/** How many rows are shown before "Show earlier" is pressed, and how many each press adds. */
const STEP = 40;

/** What the page's title and its way back should say while something in the log is open. */
export type Trail = { name: string; back: string; go: () => void };

/** Rows in day order, cut into one group for each day. */
function byDay<T extends { day: number }>(rows: T[]): { day: number; rows: T[] }[] {
  const groups: { day: number; rows: T[] }[] = [];
  rows.forEach((row) => {
    const last = groups[groups.length - 1];
    if (last?.day === row.day) last.rows.push(row);
    else groups.push({ day: row.day, rows: [row] });
  });
  return groups;
}

type Props = Omit<Parameters<typeof MistakeLog>[0], "earlier" | "loading">;

/** The Mistake Log once the student's sittings are in. On the student's own portal they follow the first
 *  screen (portalData.tsx): until then this waits, and the tab's own panels stand where it will be
 *  (ShellPage's TabSkeleton), as they do while the tab's code loads. A read that failed says so. */
export default function MistakeLogWhenRead(props: Props) {
  const read = useSittingsRead();
  const student = useStudentWithSittings(props.student);
  const past = useEarlierSittings(student, read);
  if (read?.failed) return <DidntLoad />;
  return (
    <MistakeLog {...props} student={past.student} earlier={past.more} loading={past.loading} />
  );
}

function MistakeLog({
  rail,
  student,
  flags,
  onSkill,
  onTrail,
  earlier,
  loading,
}: {
  rail: boolean;
  student: Student;
  /** Brings the sittings before these, until one is `wanted`; null when there are none (earlierSittings.ts). */
  earlier: ReturnType<typeof useEarlierSittings>["more"];
  loading: boolean;
  /** Whether this student can flag questions for a tutor (Cohort and Private). */
  flags: boolean;
  onSkill: (found: Found) => void;
  onTrail: (trail: Trail | null) => void;
}) {
  const still = useStill();
  const skills = useSkills();
  const portal = usePortalData();
  const right = useJustRight();
  const sessions = useMemo(
    () =>
      student.sittings
        ? putRight(fromReal(student.sittings, skills, student.mistakes), right)
        : sittingsOf(student, activity(student)),
    [student, skills, right]
  );
  const [lens, setLens] = useState<Lens>("To fix");
  const [sift, setSift] = useState<Sift>(NO_SIFT);
  const [openSession, setOpenSession] = useState<string | null>(null);
  /** Whether the open sitting shows its questions, not its overview. */
  const [listing, setListing] = useState(false);
  const [openQuestion, setOpenQuestion] = useState<string | null>(null);
  /** In To fix: the domain that shows its skills, and the skill whose mistakes are open. */
  const [domain, setDomain] = useState<string | null>(null);
  const [skill, setSkill] = useState<string | null>(null);
  const [shown, setShown] = useState<Within>("All");
  const [many, setMany] = useState(STEP);
  // bookmarks and flags changed on this page; a real question's are saved as they change
  const [marks, setMarks] = useState<Record<string, Marked>>({});
  const [calcSlot, setCalcSlot] = useState<HTMLElement | null>(null);
  const [logPane, setLogPane] = useState<HTMLElement | null>(null);

  const sittings = useMemo(
    () =>
      sessions.filter(
        (s) =>
          (!sift.modes.length || sift.modes.includes(s.mode)) && s.asked.some((q) => fits(q, sift))
      ),
    [sessions, sift]
  );
  const everything = useMemo(() => sessions.flatMap((s) => s.asked), [sessions]);
  const questions = useMemo(() => everything.filter((q) => fits(q, sift)), [everything, sift]);
  // every mistake there is, not only those among the sittings sent so far; the menus narrow the two lists only
  const narrowed = lens === "To fix" ? NO_SIFT : sift;
  const mistakes = useMemo(
    () =>
      student.mistakes
        ? ledgerOf(student.mistakes, (m) => fitsFiled(m, narrowed), right)
        : toFix(everything.filter((q) => fits(q, narrowed))),
    [student.mistakes, narrowed, right, everything]
  );
  const subjects = useMemo(
    () =>
      bySubject(skills, (wanted) =>
        student.mistakes
          ? ledgerOf(student.mistakes, (m) => wanted(m.skill), right)
          : toFix(everything.filter((q) => wanted(q.found.skill.name)))
      ),
    [skills, student.mistakes, right, everything]
  );
  const mine = useMemo(() => (skill ? missesOf(everything, skill) : []), [everything, skill]);
  const listed = useMemo(() => {
    const markOf = (q: Asked) => marks[q.id] ?? q;
    return lens === "Bookmarks" ? questions.filter((q) => markOf(q).bookmarked) : [];
  }, [lens, questions, marks]);
  const markOf = (q: Asked): Marked => marks[q.id] ?? q;

  // nothing is open until it is pressed
  const session = lens === "Sessions" ? sittings.find((s) => s.id === openSession) : undefined;
  // a bookmark taken off the open question drops it from the list, but it stays open
  const question =
    lens === "Sessions"
      ? listing
        ? session?.asked.find((q) => q.id === openQuestion)
        : undefined
      : (lens === "To fix" ? mine : questions).find((q) => q.id === openQuestion);
  const more = useMistakeMore(question);
  // the list a question was opened from: the questions before and after it are its neighbors there
  const around =
    lens === "Sessions"
      ? session
        ? within(session, shown)
        : []
      : lens === "To fix"
        ? mine
        : listed;
  const place = question ? around.findIndex((q) => q.id === question.id) : -1;
  const step = (by: number) =>
    place >= 0 && around[place + by]
      ? () => {
          setOpenQuestion(around[place + by].id);
        }
      : undefined;

  // one step back out of whatever is open, and what the page should be called meanwhile
  const back = useMemo<Trail | null>(() => {
    if (question)
      return {
        name: `Question ${question.number}`,
        back: lens === "Sessions" ? "Questions" : (skill ?? "Mistake Log"),
        go: () => setOpenQuestion(null),
      };
    if (session && listing)
      return { name: "Questions", back: session.name, go: () => setListing(false) };
    if (session) return { name: session.name, back: "Mistake Log", go: () => setOpenSession(null) };
    if (skill) return { name: skill, back: "Mistake Log", go: () => setSkill(null) };
    return null;
  }, [question, session, listing, lens, skill]);
  const open = back !== null;
  useEffect(() => {
    onTrail(rail ? null : back);
    return () => onTrail(null);
  }, [back, rail, onTrail]);
  useEffect(() => {
    if (!back) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && back.go();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [back]);

  const close = () => {
    setSkill(null);
    setOpenSession(null);
    setListing(false);
    setOpenQuestion(null);
  };
  // on a phone each level is a step of the browser's Back too
  const steps =
    lens === "Bookmarks"
      ? openQuestion
        ? [`${lens}:${openQuestion}`]
        : []
      : lens === "To fix"
        ? [skill && `${lens}:${skill}`, openQuestion].filter((x): x is string => !!x)
        : [openSession, listing && "questions", listing && openQuestion].filter(
            (x): x is string => !!x
          );
  useBackSteps({
    owner: "mistakes",
    on: !rail,
    open: steps,
    show: ([first = null, questions, asked = null]) => {
      // a skill opened from To fix, or a question from Bookmarks, names its view
      const from = LENSES.find((name) => first?.startsWith(`${name}:`));
      if (first) setLens(from ?? "Sessions");
      const named = from && first ? first.slice(from.length + 1) : null;
      setSkill(from === "To fix" ? named : null);
      if (from === "To fix") {
        setOpenSession(null);
        setListing(false);
        setOpenQuestion(questions ?? null);
        return;
      }
      setOpenSession(from ? null : first);
      setListing(!!questions);
      setOpenQuestion(named ?? asked);
    },
  });
  const fresh = () => {
    close();
    setShown("All");
    setMany(STEP);
    scroller.current?.scrollTo?.({ top: 0 });
  };
  // a phone goes to the top of the page it opens, and comes back to where the list was left
  const scroller = useRef<HTMLDivElement>(null);
  const left = useRef({ page: 0, list: 0 });
  const deep = !rail && open;
  const pick = (go: () => void) => {
    if (!deep) left.current = { page: window.scrollY, list: scroller.current?.scrollTop ?? 0 };
    go();
    if (!rail) window.scrollTo({ top: 0 });
  };
  useEffect(() => {
    if (rail || deep) return;
    window.scrollTo({ top: left.current.page });
    scroller.current?.scrollTo?.({ top: left.current.list });
  }, [rail, deep]);

  const empty =
    lens === "Sessions"
      ? sittings.length === 0
      : lens === "To fix"
        ? !mistakes.left.length && !mistakes.fixed
        : listed.length === 0;
  const rows = lens === "Sessions" ? sittings : listed;
  // with room, the pane beside the log has its own way back a level and its own way to close
  const ways: Ways = rail
    ? {
        back:
          back && (listing || (question && lens !== "Bookmarks"))
            ? { label: back.back, go: back.go }
            : undefined,
        close,
      }
    : {};

  /** Whether a sitting has something this list would show, so a press on "Show earlier" is seen to do something. */
  const wanted = (s: RealSitting) =>
    fromReal([s], skills)[0].asked.some(
      (q) => fits(q, sift) && (lens === "Sessions" || q.bookmarked)
    );
  // a skill's mistakes from work not sent yet: read when the skill is opened, and again on a press
  const missedIn = (name: string) => (s: RealSitting) =>
    s.asked.some((q) => q.skill === name && !q.right);
  const counted = (name: string) => {
    const { left, fixed } = student.mistakes
      ? ledgerOf(student.mistakes, (m) => m.skill === name)
      : { left: [], fixed: 0 };
    return left.length + fixed;
  };
  const showEarlier = lens !== "To fix" && (rows.length > many || earlier) && (
    <button
      type="button"
      className={`${kit.quiet} ${styles.more}`}
      disabled={loading}
      onClick={() => {
        const next = many + STEP;
        setMany(next);
        // near the end of what is here: the ones before it are read now
        if (earlier && rows.length < next) void earlier(wanted);
      }}
    >
      {loading ? "Loading" : "Show earlier"}
    </button>
  );
  // Free's questions are used up
  const locked = !!portal && isLocked("questions", portal.planId, portal.access);
  // nothing to fix and nothing to bookmark: the Daily 10, until today's is done
  const daily = empty &&
    !sifted(narrowed) &&
    (!earlier || lens === "To fix") &&
    !mistakes.left.length &&
    !(lens === "Bookmarks" && sessions.length) &&
    !locked &&
    !portal?.today.dailyDone && (
      <StartDaily
        foot={!rail}
        onStart={(from) => more.play(student.sittings ? { kind: "daily" } : demoOf("daily"), from)}
      />
    );
  const review = (questionIds: string[], from: Element) =>
    more.play(
      student.sittings
        ? { kind: "review", questionIds }
        : { kind: "demo", title: "Mistakes", questions: DAILY.slice(0, questionIds.length) },
      from
    );
  // on top of the log with room; on a phone at its foot, under the thumb
  const fix = <FixMistakes {...mistakes} foot={!rail} locked={locked} onFix={review} />;

  return (
    <div className={`${lib.library} ${styles.mistakes}`} data-open={(rail && open) || undefined}>
      {!deep && (
        <section ref={setLogPane} className={`${lib.glass} ${styles.log}`} aria-label="Log">
          <div className={styles.top}>
            <div className={`${lib.filter} ${styles.lenses}`} role="group" aria-label="Shown">
              {LENSES.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={lens === name}
                  onClick={() => {
                    setLens(name);
                    fresh();
                  }}
                >
                  {lens === name && (
                    <motion.span
                      layoutId="mistakes-lens"
                      className={lib.lens}
                      transition={
                        still ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 34 }
                      }
                    />
                  )}
                  <span>{name}</span>
                </button>
              ))}
            </div>
            {rail && fix}
            {lens !== "To fix" && (
              <Sifts
                sift={sift}
                onSift={(next) => {
                  setSift(next);
                  fresh();
                }}
              />
            )}
          </div>
          <div ref={scroller} className={styles.scroll} data-scroll>
            {empty ? (
              <LogEmpty
                lens={lens}
                sifted={sifted(narrowed)}
                last={sessions[0]}
                earlier={!!earlier && lens !== "To fix"}
                onEverything={() => {
                  setSift(NO_SIFT);
                  fresh();
                }}
                onLast={() =>
                  pick(() => {
                    setLens("Sessions");
                    setOpenSession(sessions[0].id);
                    setListing(true);
                  })
                }
              >
                {rail && daily}
              </LogEmpty>
            ) : lens === "To fix" ? (
              <Subjects
                subjects={subjects}
                open={domain}
                skill={rail ? skill : null}
                locked={locked}
                onOpen={setDomain}
                onSkill={(name) =>
                  pick(() => {
                    setSkill(name);
                    setOpenQuestion(null);
                    if (earlier && missesOf(everything, name).length < counted(name))
                      void earlier(missedIn(name));
                  })
                }
                onFix={(left, from) => review(left.slice(0, QUESTIONS.review), from)}
              />
            ) : (
              // the names of the columns that show when the log has the page to itself
              <div
                className={styles.heads}
                data-q={lens !== "Sessions" || undefined}
                aria-hidden="true"
              >
                <span />
                {lens === "Sessions" && <span>Correct</span>}
                <span>Time</span>
                {lens === "Sessions" && <span>Pace</span>}
                <span />
              </div>
            )}
            {lens === "Sessions"
              ? byDay(sittings.slice(0, many)).map((group) => (
                  <div key={group.day} className={styles.day}>
                    <h3>{dayName(student, group.day)}</h3>
                    <ul className={styles.rows}>
                      {group.rows.map((s) => (
                        <li key={s.id}>
                          <button
                            type="button"
                            className={styles.row}
                            aria-current={(rail && session?.id === s.id) || undefined}
                            onClick={() =>
                              pick(() => {
                                setOpenSession(s.id);
                                setListing(false);
                                setOpenQuestion(null);
                                setShown("All");
                              })
                            }
                          >
                            <span className={styles.what}>
                              <b>{s.name}</b>
                              {/* when it was begun, and what kind of work it was */}
                              <small>
                                {timeOfDay(s.at)}
                                {s.mode === "skill"
                                  ? `, ${MODES.skill}`
                                  : (s.mode === "trial" || s.mode === "endless") &&
                                    `, ${s.asked[0].found.section}`}
                              </small>
                            </span>
                            <span className={styles.got}>
                              <b>{s.right}</b> of {s.asked.length}
                            </span>
                            <span className={styles.wide}>{took(s.seconds)}</span>
                            <span className={styles.wide}>
                              {minSecWords(s.seconds / s.asked.length)}
                            </span>
                            <Chevron />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              : byDay(listed.slice(0, many)).map((group) => (
                  <div key={group.day} className={styles.day}>
                    <h3>{dayName(student, group.day)}</h3>
                    <ul className={styles.rows}>
                      {group.rows.map((q) => (
                        <QuestionRow
                          key={q.id}
                          q={q}
                          name={q.found.skill.name}
                          small={q.mode === "skill" ? MODES.skill : q.sessionName}
                          marked={markOf(q)}
                          flags={flags}
                          current={rail && question?.id === q.id}
                          onOpen={() => pick(() => setOpenQuestion(q.id))}
                        />
                      ))}
                    </ul>
                  </div>
                ))}
            {showEarlier}
          </div>
          {!rail && (daily || fix)}
        </section>
      )}

      {/* what was picked comes in from the right; the log draws in to the left to make room */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.section
            key="open"
            className={`figure-glass ${lib.glass} ${styles.reading}`}
            aria-label={
              question ? `Question ${question.number}` : (session?.name ?? skill ?? "Open")
            }
            initial={still || !rail ? false : { x: 72, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={
              still || !rail ? undefined : { x: 72, opacity: 0, transition: { duration: 0.16 } }
            }
            transition={{ type: "spring", stiffness: 420, damping: 38 }}
          >
            {/* the glass stays; only what is on it turns */}
            <div
              key={question?.id ?? `${session?.id ?? skill} ${listing ? "questions" : "overview"}`}
              className={styles.sheet}
            >
              {question ? (
                <QuestionView
                  student={student}
                  q={question}
                  marked={markOf(question)}
                  flags={flags}
                  named={!rail}
                  ways={ways}
                  calculator={setCalcSlot}
                  onMark={(next) => {
                    // a bookmark taken off takes its kept calculator with it
                    if (!next.bookmarked && question.questionId)
                      forgetSavedCalculator(question.questionId);
                    const was = marks[question.id] ?? question;
                    setMarks((m) => ({ ...m, [question.id]: next }));
                    // not saved: the mark goes back to what it was, and the page says so
                    void saveMark(question, was, next).then((kept) => {
                      if (kept) return;
                      setMarks((m) => ({ ...m, [question.id]: was }));
                      say(NOT_SAVED);
                    });
                  }}
                  onStep={{ before: step(-1), after: step(1) }}
                  onSkill={onSkill}
                  ask={more.ask}
                  after={more.after}
                />
              ) : skill ? (
                <SkillMistakes
                  student={student}
                  skill={skill}
                  asked={mine}
                  named={!rail}
                  markOf={markOf}
                  flags={flags}
                  ways={ways}
                  loading={loading}
                  onEarlier={
                    earlier && mine.length < counted(skill)
                      ? () => void earlier(missedIn(skill))
                      : undefined
                  }
                  onOpen={(q) => pick(() => setOpenQuestion(q.id))}
                />
              ) : session && listing ? (
                <SessionQuestions
                  session={session}
                  shown={shown}
                  onShown={setShown}
                  markOf={markOf}
                  flags={flags}
                  ways={ways}
                  onOpen={(q) => pick(() => setOpenQuestion(q.id))}
                />
              ) : (
                session && (
                  <SessionOverview
                    student={student}
                    session={session}
                    named={!rail}
                    ways={ways}
                    onQuestions={(next) => {
                      setShown(next);
                      setListing(true);
                      if (!rail) window.scrollTo({ top: 0 });
                    }}
                    onOpen={(q) =>
                      pick(() => {
                        setShown("All");
                        setListing(true);
                        setOpenQuestion(q.id);
                      })
                    }
                    onSkill={onSkill}
                  />
                )
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>
      <SavedCalculator
        questionId={question?.questionId}
        bookmarked={!!question && markOf(question).bookmarked}
        slot={question ? calcSlot : null}
        place={rail ? logPane : null}
      />
      {more.layer}
    </div>
  );
}
