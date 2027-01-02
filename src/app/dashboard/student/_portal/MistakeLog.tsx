"use client";

// The Mistake Log (founder, 2026-11-15, and as it is now 2026-12-28). Three panes, from the top:
//   Mistake set   ten mistakes shuffled by the server, and Start (MistakeSet.tsx). It is about every mistake
//                 there is, whatever the bar below it says.
//   The bar       how far back, what is shown (To fix, Missed twice, Bookmarks, Fixed, Sessions), and the subject
//                 and activity (MistakeLogBar.tsx). Never by difficulty.
//   The list      one row for each question, by day, with a Preview (MistakeLogRows.tsx).
// Nothing is open until it is picked (founder, 2026-11-16: "we don't just have questions populating
// for no reason"). A mistake opens its question: the student's answer, the right answer and the explanation. No
// retry. A session opens an overview, which leads on to its questions (all, or the missed), and those to one
// question. A Cohort or Private student can also flag a question for their tutor; a flagged question is a bookmark
// that carries a small flag.
// With room, the log draws in to the left and what was picked comes in from the right; both scroll inside their own
// glass. On a phone each step is a page of its own and the page's own way back steps out of it (told through
// `onTrail`). There the log is as tall as the screen and its list scrolls inside it; what is opened from it scrolls
// the page. Escape steps back one level everywhere. A page with no student is a stand-in (mistakeLogData.ts).
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { forgetSavedCalculator } from "@/lib/quiz/saved-calculator";
import lib from "./library.module.css";
import { usePastQuestions } from "./pastQuestions";
import { useMistakeMore } from "./MistakeLogMore";
import { SavedCalculator } from "./MistakeLogCalculator";
import { dailyLocked } from "./nextTask";
import { askUpgrade } from "./upgradeStore";
import {
  NO_SIFT,
  SHOWN,
  SPANS,
  fits,
  fromReal,
  markKey,
  missedTwice,
  missesOf,
  onceEach,
  putRight,
  sifted,
  sittingsOf,
  toFix,
  type Listed,
  type RealSitting,
  type Session,
  type Span,
  numbered,
} from "./mistakeLogData";
import { NOT_SAVED, saveMark } from "./saveMark";
import styles from "./mistakeLog.module.css";
import { LogEmpty, longer } from "./MistakeLogEmpty";
import { MistakeLogBar, type Filter } from "./MistakeLogBar";
import { MistakeRows, SessionRows } from "./MistakeLogRows";
import { MistakeSet } from "./MistakeSet";
import {
  QuestionView,
  SessionOverview,
  SessionQuestions,
  within,
  type Marked,
  type Ways,
  type Within,
} from "./MistakeLogViews";
import type { Found } from "./progressBreakdowns";
import { activity, type Student } from "./progressData";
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
import { useWide as useWideScreen } from "./folders/useWide";
import { useStill } from "@/lib/painting/useStill";
import { usesKeys } from "./keepFocus";
import kit from "@/components/portal-kit/kit.module.css";

/** How many rows are shown before "Show earlier" is pressed, and how many each press adds. */
const STEP = 40;

/** What the page's title and its way back should say while something in the log is open. */
export type Trail = { name: string; back: string; go: () => void };

/** The log's width from which the bar has room for its three menus. */
const WIDE = 900;
/** Whether the log is that wide: before it is measured, as a computer's is. */
function useWide(pane: HTMLElement | null, rail: boolean): boolean {
  const [wide, setWide] = useState(rail);
  useEffect(() => {
    if (!pane || typeof ResizeObserver === "undefined") return;
    const seen = new ResizeObserver(() => setWide(pane.clientWidth >= WIDE));
    seen.observe(pane);
    return () => seen.disconnect();
  }, [pane]);
  return wide;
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
  rail: menuRail,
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
  // a tablet on its side keeps the menu at its foot, and has the computer's log: the list and what is open beside it
  const wideScreen = useWideScreen();
  const rail = menuRail || wideScreen;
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
  const { days } = student;
  const everything = useMemo(() => sessions.flatMap((s) => s.asked), [sessions]);
  const misses = useMemo(() => missesOf(everything), [everything]);
  // it opens on the week, or on the nearest longer time that holds a mistake
  const [filter, setFilter] = useState<Filter>(() => {
    const holds = (span: Span) => misses.some((q) => !q.fixed && q.day > days - SPANS[span]);
    return {
      span: holds("Week") ? "Week" : (longer("Week", holds) ?? "Week"),
      shown: "To fix",
      sift: NO_SIFT,
    };
  });
  const { span, shown: what, sift } = filter;
  /** What is open, and which arrow was pressed in it: 1 after, -1 before. */
  const sheet = useRef<HTMLDivElement>(null);
  const stepped = useRef(0);
  const [openSession, setOpenSession] = useState<string | null>(null);
  /** Whether the open sitting shows its questions, not its overview. */
  const [listing, setListing] = useState(false);
  const [openQuestion, setOpenQuestion] = useState<string | null>(null);
  const [shown, setShown] = useState<Within>("All");
  const [many, setMany] = useState(STEP);
  // bookmarks and flags changed on this page; a real question's are saved as they change
  const [marks, setMarks] = useState<Record<string, Marked>>({});
  const [calcSlot, setCalcSlot] = useState<HTMLElement | null>(null);
  const [logPane, setLogPane] = useState<HTMLElement | null>(null);
  const wide = useWide(logPane, rail);

  // every mistake there is, not only those among the sittings sent so far
  const mistakes = useMemo(
    () => (student.mistakes ? ledgerOf(student.mistakes, () => true, right) : toFix(everything)),
    [student.mistakes, right, everything]
  );
  /** The set's skills, and how many of its mistakes are older than yesterday. */
  const set = useMemo(() => {
    const left = new Set(mistakes.left);
    const recent = misses.filter((q) => left.has(q.questionId ?? q.id) && q.day >= days - 1).length;
    const named = student.mistakes
      ? student.mistakes.left.filter((m) => left.has(m.id)).map((m) => m.skill)
      : misses.filter((q) => !q.fixed).map((q) => q.found.skill.name);
    const many = new Map<string, number>();
    for (const name of named) if (name) many.set(name, (many.get(name) ?? 0) + 1);
    return {
      older: left.size - recent,
      skills: [...many].sort((a, b) => b[1] - a[1]).map(([name]) => name),
    };
  }, [mistakes, misses, days, student.mistakes]);
  const twice = useMemo(
    () =>
      new Set([
        ...missedTwice(everything),
        ...(student.mistakes?.left.filter((m) => m.twice).map((m) => m.id) ?? []),
      ]),
    [everything, student.mistakes]
  );
  const sittings = useMemo(
    () =>
      sessions.filter(
        (s) =>
          (!sift.modes.length || sift.modes.includes(s.mode)) && s.asked.some((q) => fits(q, sift))
      ),
    [sessions, sift]
  );
  const markOf = (q: Listed): Marked => marks[markKey(q)] ?? q;
  /** What the list holds, however old. */
  const questions = useMemo(() => {
    const all =
      what === "Sessions"
        ? []
        : what === "Bookmarks"
          ? onceEach(everything.filter((q) => (marks[markKey(q)] ?? q).bookmarked))
          : misses.filter((q) =>
              what === "Fixed"
                ? q.fixed
                : !q.fixed && (what === "To fix" || twice.has(q.questionId ?? ""))
            );
    return all.filter((q) => fits(q, sift));
  }, [what, everything, misses, marks, twice, sift]);
  const begunAt = useMemo(() => new Map(sessions.map((s) => [s.id, s.at])), [sessions]);
  const recent = <T extends { day: number }>(rows: T[], by: Span = span) =>
    rows.filter((row) => row.day > days - SPANS[by]);
  const listed = recent(questions);
  const listedSittings = recent(sittings);

  // nothing is open until it is pressed
  const session = useMemo(
    () => (what === "Sessions" ? sessions.find((s) => s.id === openSession) : undefined),
    [what, sessions, openSession]
  );
  // a bookmark taken off the open question drops it from the list, but it stays open
  const question = (
    what === "Sessions" ? (listing ? session?.asked : undefined) : everything
  )?.find((q) => q.id === openQuestion);
  const more = useMistakeMore(question);
  // the list a question was opened from: the questions before and after it are its neighbors there
  const around = what === "Sessions" ? (session ? within(session, shown) : []) : listed;
  // the words of what is on the screen, and of the questions beside the open one, are here before they are pressed
  const near = question ? around.findIndex((q) => q.id === question.id) : 0;
  const past = usePastQuestions(
    what === "Sessions" || question
      ? around.slice(Math.max(0, near - 5), near + 20)
      : listed.slice(0, many),
    question
  );
  const place = question ? around.findIndex((q) => q.id === question.id) : -1;
  const step = (by: number) =>
    place >= 0 && around[place + by]
      ? () => {
          stepped.current = by;
          setOpenQuestion(around[place + by].id);
        }
      : undefined;

  // one step back out of whatever is open, and what the page should be called meanwhile
  const back = useMemo<Trail | null>(() => {
    if (question)
      return {
        name: numbered(question),
        back: session ? "Questions" : "Mistake Log",
        go: () => setOpenQuestion(null),
      };
    if (session && listing)
      return { name: "Questions", back: session.name, go: () => setListing(false) };
    if (session) return { name: session.name, back: "Mistake Log", go: () => setOpenSession(null) };
    return null;
  }, [question, session, listing]);
  const open = back !== null;
  useEffect(() => {
    onTrail(rail ? null : back);
    return () => onTrail(null);
  }, [back, rail, onTrail]);
  useEffect(() => {
    if (!back) return;
    // a word's meaning that is open over the question closes first, alone (explain/Meanings.tsx). Looked at on the
    // key's way down: on its way up the meaning is closed already
    let meaning = false;
    const look = (e: KeyboardEvent) => {
      const word = sheet.current?.querySelector<HTMLElement>(
        '[data-meaning][aria-expanded="true"]'
      );
      meaning = !!word;
      // with the keyboard still on the word, nothing else closes it
      if (e.key === "Escape") word?.click();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && !meaning && back.go();
    window.addEventListener("keydown", look, true);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", look, true);
      window.removeEventListener("keydown", key);
    };
  }, [back]);

  const close = () => {
    setOpenSession(null);
    setListing(false);
    setOpenQuestion(null);
  };
  // on a phone each level is a step of the browser's Back too
  const steps =
    what === "Sessions"
      ? [openSession, listing && "questions", listing && openQuestion].filter(
          (x): x is string => !!x
        )
      : openQuestion
        ? [`${what}:${openQuestion}`]
        : [];
  useBackSteps({
    owner: "mistakes",
    on: true,
    open: steps,
    show: ([first = null, questions, asked = null]) => {
      // a question opened from the list names what the list was showing
      const from = SHOWN.find((name) => first?.startsWith(`${name}:`));
      if (first) setFilter((f) => ({ ...f, shown: from ?? "Sessions" }));
      setOpenSession(from ? null : first);
      setListing(!!questions);
      setOpenQuestion(from && first ? first.slice(from.length + 1) : asked);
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
  // the keyboard comes back to the question it opened, not to the top of the page
  const wasOpen = useRef<string | null>(null);
  useEffect(() => {
    const from = wasOpen.current;
    wasOpen.current = openQuestion;
    if (!from || openQuestion || !usesKeys()) return;
    const id = setTimeout(() => {
      const rows = scroller.current?.querySelectorAll<HTMLElement>("li[data-q]") ?? [];
      const row = [...rows].find((li) => li.dataset.q === from);
      row?.querySelector("button")?.focus();
    }, 60);
    return () => clearTimeout(id);
  }, [openQuestion]);
  // and goes into what it opened: that stands beside the list, behind every later row of it. The arrows keep it, though
  // each question is drawn anew
  const sheetShown =
    question?.id ?? (session ? `${session.id} ${listing ? "questions" : "overview"}` : null);
  useEffect(() => {
    const by = stepped.current;
    stepped.current = 0;
    const pane = sheet.current;
    if (!sheetShown || !pane || !usesKeys()) return;
    const arrow =
      by &&
      pane.querySelector<HTMLElement>(
        `button[aria-label="Question ${by > 0 ? "after" : "before"}"]:not(:disabled)`
      );
    (arrow || pane).focus({ preventScroll: true });
  }, [sheetShown]);
  // beside the log, the list draws in and its rows grow taller: the one opened is brought back into sight
  useEffect(() => {
    if (!rail || !open) return;
    const id = requestAnimationFrame(() => {
      const list = scroller.current;
      const row = list?.querySelector<HTMLElement>('li[aria-current="true"]');
      if (!list || !row) return;
      const [a, b] = [list.getBoundingClientRect(), row.getBoundingClientRect()];
      if (b.top < a.top || b.bottom > a.bottom)
        list.scrollTop += b.top - a.top - (a.height - b.height) / 2;
    });
    return () => cancelAnimationFrame(id);
  }, [rail, open, openQuestion, openSession]);

  const rows = what === "Sessions" ? listedSittings : listed;
  const holds = (by: Span) =>
    (what === "Sessions" ? recent(sittings, by) : recent(questions, by)).length > 0;
  // with room, the pane beside the log has its own way back a level and its own way to close
  const ways: Ways = rail
    ? {
        back: back && listing ? { label: back.back, go: back.go } : undefined,
        close,
      }
    : {};

  /** Whether an earlier sitting has something this list would show, so a press on "Show earlier" is seen to do
   *  something. */
  const wanted = (s: RealSitting) =>
    // or it has reached the end of the time asked for
    s.day <= days - SPANS[span] ||
    fromReal([s], skills, student.mistakes)[0].asked.some(
      (q) =>
        fits(q, sift) &&
        (what === "Sessions" ||
          (what === "Bookmarks"
            ? q.bookmarked
            : q.fixed !== undefined && q.fixed === (what === "Fixed")))
    );
  // the sittings that are here may end inside the time asked for
  const oldest = sessions.at(-1)?.day ?? days;
  const before = earlier && oldest > days - SPANS[span] ? earlier : null;
  const showEarlier = (rows.length > many || before) && (
    <button
      type="button"
      className={`${kit.quiet} ${styles.more}`}
      disabled={loading}
      onClick={() => {
        const next = many + STEP;
        setMany(next);
        // near the end of what is here: the ones before it are read now
        if (before && rows.length < next) void before(wanted);
      }}
    >
      {loading ? "Loading" : "Show earlier"}
    </button>
  );
  // Free's questions are used up: Start says Upgrade, like every locked thing, but a set begun can be finished
  const begun = portal?.begun?.["review:log"];
  const locked =
    !!portal && isLocked("questions", portal.planId, portal.access) && !begun?.finishes;
  const room = portal?.access?.questionsLeft ?? null;
  const openSitting = (s: Session, list = false) =>
    pick(() => {
      setOpenSession(s.id);
      setListing(list);
      setOpenQuestion(null);
      setShown("All");
    });
  const change = (next: Filter) => {
    setFilter(next);
    fresh();
  };

  return (
    <div className={`${lib.library} ${styles.mistakes}`} data-open={(rail && open) || undefined}>
      {!deep && (
        <section ref={setLogPane} className={styles.log} aria-label="Log">
          <MistakeSet
            left={mistakes.left.length}
            fixed={mistakes.fixed}
            room={begun ? null : room}
            {...set}
            onStart={(from) => {
              if (locked) return askUpgrade("questions");
              more.play(
                // which ones, the server chooses (src/lib/play/mistake-set.ts)
                student.sittings
                  ? { kind: "review" }
                  : {
                      kind: "demo",
                      title: "Mistake set",
                      questions: DAILY.slice(0, mistakes.left.length),
                    },
                from
              );
            }}
            locked={locked}
            begun={begun}
            dailyBegun={!!portal?.begun?.daily}
            dailyLocked={!!portal && dailyLocked(portal)}
            onDaily={
              // one in a school's class has nothing to press here once the free questions are used
              portal?.today.dailyDone || (portal?.inSchool && dailyLocked(portal))
                ? undefined
                : (from) =>
                    portal && dailyLocked(portal)
                      ? askUpgrade("questions")
                      : more.play(student.sittings ? { kind: "daily" } : demoOf("daily"), from)
            }
          />
          {(sessions.length > 0 || earlier) && (
            <>
              <MistakeLogBar filter={filter} wide={wide} onFilter={change} />
              {/* said when the list changes: its rows change in silence */}
              <p className="sr-only" role="status">
                {rows.length === 0
                  ? "Nothing to show"
                  : `${rows.length} ${what === "Sessions" ? "session" : "question"}${rows.length === 1 ? "" : "s"}`}
              </p>
              <div className={`${lib.glass} ${styles.list}`}>
                <div ref={scroller} className={styles.scroll} data-scroll>
                  {rows.length === 0 ? (
                    <LogEmpty
                      shown={what}
                      span={span}
                      sifted={sifted(sift)}
                      next={longer(span, holds)}
                      last={sessions[0]}
                      older={before !== null}
                      onSpan={(next) => change({ ...filter, span: next })}
                      onEverything={() => change({ ...filter, sift: NO_SIFT })}
                      onLast={() => {
                        setFilter({ ...filter, shown: "Sessions" });
                        openSitting(sessions[0], true);
                      }}
                    />
                  ) : what === "Sessions" ? (
                    <SessionRows
                      student={student}
                      sessions={listedSittings.slice(0, many)}
                      current={rail ? session?.id : undefined}
                      onOpen={openSitting}
                    />
                  ) : (
                    <MistakeRows
                      student={student}
                      asked={listed.slice(0, many)}
                      at={begunAt}
                      current={rail ? question?.id : undefined}
                      whole={past.whole}
                      failed={past.failed}
                      onRetry={past.retry}
                      sent={(q) => flags && markOf(q).flagged}
                      onOpen={(q) => pick(() => setOpenQuestion(q.id))}
                    />
                  )}
                  {showEarlier}
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {/* what was picked comes in from the right; the log draws in to the left to make room */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.section
            key="open"
            className={`figure-glass ${lib.glass} ${styles.reading}`}
            aria-label={question ? numbered(question) : (session?.name ?? "Open")}
            initial={still || !rail ? false : { x: 72, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={
              still || !rail ? undefined : { x: 72, opacity: 0, transition: { duration: 0.16 } }
            }
            transition={{ type: "spring", stiffness: 420, damping: 38 }}
          >
            {/* the glass stays; only what is on it turns */}
            <div
              key={sheetShown}
              ref={sheet}
              tabIndex={-1}
              role="group"
              aria-label={question ? numbered(question) : session?.name}
              className={styles.sheet}
            >
              {question ? (
                <QuestionView
                  student={student}
                  q={question}
                  whole={past.whole(question)}
                  onRetry={past.failed(question) ? () => past.retry(question) : undefined}
                  marked={markOf(question)}
                  flags={flags}
                  named={!rail}
                  ways={ways}
                  calculator={setCalcSlot}
                  onMark={(next) => {
                    // a bookmark taken off takes its kept calculator with it
                    if (!next.bookmarked && question.questionId)
                      forgetSavedCalculator(question.questionId);
                    const key = markKey(question);
                    const was = marks[key] ?? question;
                    setMarks((m) => ({ ...m, [key]: next }));
                    // not saved: the mark goes back to what it was, and the page says so
                    void saveMark(question, was, next).then((kept) => {
                      if (kept) return;
                      setMarks((m) => ({ ...m, [key]: was }));
                      say(NOT_SAVED);
                    });
                  }}
                  onStep={{ before: step(-1), after: step(1) }}
                  onSkill={onSkill}
                  ask={more.ask}
                  after={more.after}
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
