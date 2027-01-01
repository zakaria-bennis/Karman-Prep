"use client";

// Homework: where a Cohort or Private student lands (founder, 2026-11-16; the rules are in
// homeworkData.ts). It opens on the day.
//   The banner   the week's full-length exam: a Start exam button on any day but the day of a class
//                or session, when a clock counts down to the day it opens.
//   The left     the student's own character, in what they have on, inside a ring that fills as the
//                day's work is done. It watches the pointer, and pressing it plays a trick. Under
//                it, a line of words that changes (what is left, about how long), and the next
//                class as a button with its own countdown that goes to the class.
//   The right    the day's work, one piece under another, each tinted glass with a picture of its
//                sort and a Start button. The Challenge, then the Daily 10, leads the day as one big
//                card. Arrows step to other days, and the pieces slide in from the
//                side stepped toward. Done work is behind Completed.
//   Week         a switch lays the whole week out; pressing a day goes to it.
// Start opens the piece's activity over the page. Left before its end, the piece stays and says how far
// they got (useBegun.ts); finished, its check is drawn and it slips away to Completed (`settle`).
// On a phone the same pieces stack: banner, ring and bars side by side, then the day's work.
import { catchFocus } from "./keepFocus";
import { CHALLENGE_MINUTES, DAILY_MINUTES } from "@/lib/study-plan/minutes";
import { motion } from "framer-motion";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { FaceKind } from "./characters";
import { setEquipped } from "./equipped";
import { Chevron, ExamBanner, Item, wearing } from "./HomeworkBits";
import { HomeworkList } from "./HomeworkList";
import { HomeworkReinforce } from "./HomeworkReinforce";
import { Buddy, ClassButton, Ticker } from "./HomeworkBuddy";
import { ChallengeFlight, firstToday } from "./HomeworkChallenge";
import { StreakLine } from "./flame/StreakFlame";
import { useFreeDay } from "./flame/useFreeDay";
import { DAILY, schoolWaits, startOf } from "./homeworkStart";
import { firstAhead, weakestFromExam } from "./ahead";
import { Tomorrow } from "./Tomorrow";
import { CHALLENGE, held, minutesOf, stepTo, tasksLeft, tookTask, useAskedTask } from "./nextTask";
import { Numeral } from "@/components/portal-kit/Numeral";
import { arrive, finish, useClock, useLate } from "./homeworkMotion";
import { FromClass } from "./ClassMeetings";
import { useScreenClear } from "./tour/tourStore";
import {
  CLASS,
  WEEK_NOW,
  WEEKS,
  dayName,
  emptyWeek,
  realWeek,
  planWeekOf,
  weekOf,
  type HomeworkDay,
  type Work,
} from "./homeworkData";
import { usePortalData, useSkills, useStreak, useToday } from "./portalData";
import DidntLoad, { UNREAD_WORDS } from "./DidntLoad";
import { Say } from "./settingsControls";
import { useLessonPlayer } from "./lesson/useLessonPlayer";
import { usePlay } from "./play/usePlay";
import { ClassWaits, LevelCheckLeft, MoreEndless, NextWorkshop } from "./TodayParts";
import plan from "./todayParts.module.css";
import { demoOf } from "./play/requestOf";
import { useWarm } from "./play/warm";
import { maybeExamName, PLACEMENT_FORM, shownNumber } from "@/lib/exams/placement";
import { isLocked } from "@/lib/portal/locks";
import { MATCHING_WORDS } from "@/lib/portal/placement-pending";
import { useBegun } from "./useBegun";
import { planTaskDoneAction } from "@/lib/study-plan/actions";
import { isPackId } from "@/lib/vocabulary/packs";
import styles from "./homework.module.css";
import lib from "./library.module.css";
import type { Trail } from "./MistakeLog";
import { addDays, dayStart } from "@/lib/dates/calendar-days";
import { useStill } from "@/lib/painting/useStill";
import { useFreshPage } from "./useFreshPage";

// the cards are a lot of words: they load when a pack is started
const FlashcardsPage = dynamic(() => import("./Flashcards").then((m) => m.FlashcardsPage), {
  ssr: false,
});

const DONE = { kind: "mixed", sort: "skill", state: "done" } as const;
const short = (day: HomeworkDay) =>
  day.date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
const tally = (work: Work[]) => ({
  all: work.length,
  done: work.filter((w) => w.state === "done").length,
});

export default function Homework({
  examOpen,
  tours = false,
  onTrail,
  planned = false,
}: {
  /** The page is the student's own study plan: Today on Pro and Free, and Homework on a Cohort before class work. */
  planned?: boolean;
  examOpen: boolean;
  /** The first-run tour is this student's: the challenge's opening waits until it is over. */
  tours?: boolean;
  /** Names the page opened inside Homework (the Daily 10's start), with its way back. */
  onTrail: (trail: Trail | null) => void;
}) {
  const freshPage = useFreshPage();
  const now = useClock(10_000);
  const today = useToday();
  /** The last day that can be stepped to: next week's Saturday. */
  const LAST = 13 - today.getDay();
  /* a signed-in student's own work, an empty week when nothing is set; only the design page's is made up */
  const data = usePortalData();
  const real = data ? (data.homework ?? emptyWeek(data.today)) : null;
  // the tutor's work or review sets did not load: the rest still shows, and the day says so, never "Nothing due"
  const failed = !!real?.failed;
  const homeName = data?.plan === "cohort" ? "Homework" : "Today";
  const matching = data?.placementPending ?? false;
  const weekFor = (w: number) =>
    real ? realWeek(w, real, today) : planned ? planWeekOf(w, today) : weekOf(w, today);
  const weekNow = real?.weekNow ?? WEEK_NOW;
  const weeks = real ? real.weeks : WEEKS;
  const FIRST = -(weekNow - 1) * 7 - today.getDay();
  /** Work finished on this page: the account's copy follows. */
  const [dailyHere, setDailyHere] = useState(false);
  const dailyDone = dailyHere || (real?.dailyDone ?? false);
  const [finished, setFinished] = useState<string[]>([]);
  /** Which way the last step went, so what arrives comes in from that side. */
  const body = useRef<HTMLDivElement>(null);
  const from = useRef(0);
  const has = useBegun();
  /** Done for real: its check is drawn, it slips away, and it joins Completed. */
  const settle = (id: string) => {
    const row = [...(body.current?.querySelectorAll<HTMLElement>("[data-work]") ?? [])].find(
      (el) => el.dataset.work === id
    );
    const done = () =>
      id === DAILY ? setDailyHere(true) : setFinished((f) => (f.includes(id) ? f : [...f, id]));
    if (row) finish(row, done, day.from === 0 && !!ahead && leftToday === 1);
    else done();
  };
  /** The challenge question: its opening is up, or it is on the list, being answered, or done. */
  const [challenge, setChallenge] = useState<"asks" | "card" | "go" | "done">(
    real?.challengeDone ? "done" : "card"
  );
  const mark = (list: HomeworkDay[]) =>
    list.map((d) => ({
      ...d,
      work: d.work.map((w) => (finished.includes(w.id) ? { ...w, state: "done" as const } : w)),
    }));
  const todaysWork = mark(weekFor(0))[today.getDay()].work;
  const out = !!data && isLocked("questions", data.planId, data.access);
  const dailyBegun = !!has.begun(DAILY, { kind: "daily" });
  const tasks = tasksLeft({
    dailyDone,
    dailyBegun,
    challengeDone: challenge === "done",
    work: todaysWork,
    out,
    real: !!real,
  });
  /** What the page offers once the day is done (ahead.ts). */
  const skills = useSkills();
  const ahead = planned
    ? firstAhead([...mark(weekFor(0)), ...mark(weekFor(1))], { out, real: !!real })
    : weakestFromExam(
        data ? (data.reinforce ?? []) : [{ skillId: "m-percentages", name: "Percentages" }],
        // the design page's made-up exam says nothing of its made-up levels
        (name) =>
          (data &&
            Object.values(skills)
              .flat()
              .flatMap((d) => d.skills)
              .find((s) => s.name === name)?.level) ||
          0,
        finished
      );
  /** Done ahead of its day: the account puts it on today's list, so the plan does not give it again. */
  const keepAhead = async (task: Work["task"]) => {
    if (real && planned && task?.id && task.id === ahead?.piece.task?.id)
      await planTaskDoneAction({ taskId: task.id, skills: task.skills }).catch(() => null);
  };
  /** What an ending leads on to: the first thing left on today's list, but the one just done. */
  const after = (id: string) =>
    stepTo(
      tasks.find((t) => t.id !== id),
      start
    );
  /** What is being played over the page. */
  const [playing, setPlaying] = useState<string | null>(null);
  // a review set the tutor sent opens here; finished, it is marked done on the spot
  const { layer, play } = usePlay(
    playing ? { next: after(playing) } : undefined,
    (done, at, blank) => {
      const id = playing;
      setPlaying(null);
      // a time trial handed in with fewer than half its questions answered stays on the list
      if (!id || blank) return;
      // left before its end: it stays on the list, with how far they got. Closed on its last question's
      // feedback, every answer is in and the account has it as done
      if (!done && !(at?.answered && at.answered >= at.total)) return has.leftAt(id, at);
      settle(id);
      setCheer((n) => n + 1);
      // the plan reads what was done from the account, so leaving Today and coming back still shows it
      if (planned) void keepAhead(pieceOf(id)?.task).then(() => freshPage());
    }
  );
  /** The plan's lesson that is open: it is done when they reach its end. */
  const learning = useRef<{ id: string; taskId: string } | null>(null);
  const lesson = useLessonPlayer((_, done) => {
    const task = learning.current;
    learning.current = null;
    if (!done || !task) return;
    setCheer((n) => n + 1);
    void planTaskDoneAction({ taskId: task.taskId }).then(
      (kept) => {
        if (kept?.ok) settle(task.id);
        freshPage();
      },
      () => undefined // not marked: it stays on the list
    );
  });
  const [cheer, setCheer] = useState(0);
  /** The flashcards that are open (packs.ts), and the plan's task it does. */
  const [cards, setCards] = useState<{ pack: string; id: string; taskId: string } | null>(null);
  const closeCards = () => {
    setCards(null);
    onTrail(null);
    window.scrollTo({ top: 0 });
  };
  const pieceOf = (id: string) =>
    [...todaysWork, ...day.work, ...(ahead ? [ahead.piece] : [])].find((w) => w.id === id);
  /** Opens a piece of the day's work, from its row or from the ending before it. */
  function start(id: string) {
    if (id === DAILY) {
      setPlaying(DAILY);
      return play(real ? { kind: "daily" } : demoOf("daily"));
    }
    if (id === CHALLENGE) return setChallenge("go");
    const piece = pieceOf(id);
    const task = piece?.task;
    if (task?.type === "cards") {
      if (!isPackId(task.skillId)) return;
      setCards({ pack: task.skillId, id, taskId: task.id });
      onTrail({ name: piece?.name ?? "", back: homeName, go: closeCards });
      return window.scrollTo({ top: 0 });
    }
    // its trial, set or review starts over the page
    const request = piece && startOf(piece, !!real);
    if (request) {
      setPlaying(id);
      return play(request);
    }
    if (task && real) {
      // the lesson opens over the page, and counts when it is finished
      if (task.type === "lesson") {
        learning.current = { id, taskId: task.id };
        void lesson.open(task.skillId);
      }
      return;
    }
    if (piece?.href) return window.location.assign(piece.href);
    // a signed-in student's work is done only when it really is (the design page: on the spot)
    if (real) return;
    settle(id);
    setCheer(cheer + 1);
  }
  // asked for by an ending somewhere else in the portal (nextTask.ts)
  const asked = useAskedTask();
  // the challenge comes up by itself the first time Today is opened each day (kept in this browser), but not on the
  // day a missed one was first free (that shows instead), nor over a new student's tour or a teacher's work.
  const clear = useScreenClear(tours);
  const may = !asked && !real?.challengeDone && !schoolWaits(data);
  const free = useFreeDay({
    ready: clear,
    asked: !!asked,
    busy: !clear || !!playing || !!cards || challenge === "go",
    onStart: tasks.some((t) => t.id === DAILY) ? () => start(DAILY) : undefined,
  });
  useEffect(() => {
    if (clear && may && firstToday() && !free.isDue()) setChallenge("asks");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clear]);
  useEffect(() => {
    if (!asked) return;
    tookTask();
    start(asked);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked]);
  /** The pile is empty: it is done, on the account first. */
  const cardsSeen = async () => {
    if (!cards) return;
    if (real) {
      const kept = await planTaskDoneAction({ taskId: cards.taskId }).catch(() => null);
      if (!kept?.ok) return; // not kept: it stays on the list
      freshPage();
    }
    setFinished((f) => [...f, cards.id]);
  };
  // demo only: ?face=owl&wear=Top hat,Scarf dresses the student's character, to look at it dressed;
  // ?check=9 shows a level check left after its 9th question
  const [demoCheck, setDemoCheck] = useState(0);
  const check =
    has.levelCheck ?? (!real && demoCheck ? { answered: demoCheck, total: 22 } : undefined);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const face = q.get("face") as FaceKind | null;
    const wear = q.get("wear");
    if (face) setEquipped({ face });
    if (wear) setEquipped({ outfit: wearing(...wear.split(",")) });
    setDemoCheck(Number(q.get("check")) || 0);
  }, []);
  // leaving Homework with it open takes its heading away too
  useEffect(() => () => onTrail(null), [onTrail]);
  // answered after a reload brought it back (play/ResumePlay.tsx), not from this page's own Start
  useEffect(() => {
    if (real?.challengeDone && challenge === "card") setChallenge("done");
  }, [real?.challengeDone, challenge]);
  const still = useStill();
  /** The day shown, in days from today. */
  const [at, setAt] = useState(0);
  const [whole, setWhole] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const week = Math.floor((at + today.getDay()) / 7);
  const days = mark(weekFor(week));
  const day = days[addDays(today, at).getDay()];
  // the week's exam: any day of its week, but not the day of a class or session. A real student's
  // held day is the server's word (classes earlier today count too); the design page reads its own
  // made-up classes.
  const weekStart = days[0].date.getTime();
  const heldToday = real ? real.examOpensOn !== null : Boolean(weekFor(0)[today.getDay()].class);
  const freeDay = real?.examOpensOn
    ? dayStart(real.examOpensOn)
    : ([...weekFor(0), ...weekFor(1)].find((d) => d.from > 0 && !d.class)?.date ??
      addDays(today, 1));
  const examOpens = week === 0 && heldToday ? freeDay.getTime() : weekStart;
  // on a study plan the Daily 10 and the Challenge are two of the day's things
  const dailyLeft = !dailyDone && (!out || dailyBegun);
  const things = planned && day.from === 0 ? (dailyDone || dailyLeft ? 2 : 1) : 0;
  const mine = day.from === 0 ? day.work.filter((w) => !held(w, out)) : day.work;
  const count = tally(mine);
  const all = count.all + things;
  const done = count.done + (things ? (dailyDone ? 1 : 0) + (challenge === "done" ? 1 : 0) : 0);
  const left = all - done;
  // the day's work is done and it is late: Karman is ready for bed
  const sleepy = useLate(now) && day.from === 0 && all > 0 && left === 0;
  /** Free's questions still to use; 0 on a plan that has no limit. */
  const room = data?.access?.questionsLeft ?? 0;
  const leftToday =
    todaysWork.filter((w) => w.state !== "done" && !held(w, out)).length +
    (dailyLeft ? 1 : 0) +
    (challenge === "done" ? 0 : 1);
  /* the exam the plan has them take, and the day it is due */
  const due = planned
    ? real
      ? real.plan?.examDue
        ? dayStart(real.plan.examDue)
        : null
      : addDays(today, ((6 - today.getDay() + 6) % 7) + 1)
    : undefined;
  // the next class from now, whatever day is being looked at
  const next = [...weekFor(0), ...weekFor(1)].find(
    (d) =>
      d.class &&
      (d.classAt
        ? d.classAt + (d.session ?? CLASS.minutes) * 60_000
        : new Date(d.date).setHours(20, 30, 0, 0)) > now
  );
  // what today asks for next is made ready while the student is still looking at the list
  useWarm(
    real
      ? [
          ...(dailyLeft ? [{ kind: "daily" } as const] : []),
          ...todaysWork
            .filter((w) => w.state !== "done" && !held(w, out))
            .flatMap((w) => startOf(w, true) ?? []),
        ].slice(0, 2)
      : null
  );
  const go = (to: number) => {
    from.current = to > at ? 1 : -1;
    setAt(Math.max(FIRST, Math.min(LAST, to)));
  };
  // stepping to another day or week, or switching between them, brings the pieces in from the side
  useEffect(() => {
    if (from.current === 0) return;
    arrive(body.current, from.current);
    // a day's name pressed in the week is gone with the week: the keyboard goes on from the day it opened
    catchFocus(title.current);
  }, [at, whole]);
  // the words under the character: what is left, about how long it will take, and the class
  const daily = things
    ? (dailyLeft ? DAILY_MINUTES : 0) + (challenge === "done" ? 0 : CHALLENGE_MINUTES)
    : 0;
  // with no piece that says how long it takes, the line is left out: it once read "About NaN minutes"
  const minutes = mine
    .filter((w) => w.state !== "done" && w.state !== "closed")
    .reduce((n, w) => n + minutesOf(w), daily);
  /* the streak, in the page's top corner whatever day is shown: any one task keeps it */
  const run = useStreak();
  const kept = data
    ? data.today.kept
    : dailyDone || challenge === "done" || todaysWork.some((w) => w.state === "done");
  const streak = kept && !data ? run + 1 : run;
  const classLine = day.class ? [`${day.session ? "Session" : "Class"} at ${day.class}`] : [];
  /** Missed this week and still open to do: Today says so, since only the day it was due showed it. */
  const missed =
    day.from === 0
      ? weekFor(0)
          .filter((d) => d.from < 0)
          .flatMap((d) => d.work)
          .filter((w) => w.state === "missing" && !w.waits).length
      : 0;
  const lines =
    all === 0
      ? // nothing was ever set for this day: say so, without praise for work that never existed
        failed
        ? [UNREAD_WORDS]
        : matching
          ? [MATCHING_WORDS]
          : [...(missed ? [`${missed} missed this week`] : []), "Nothing due", ...classLine]
      : left === 0
        ? [day.from < 0 ? "Nothing missed" : "All done", "Nice work"]
        : [
            // a teacher's work can wait on Today while it is due later: it is to do, not left today
            // and a day gone by on a study plan passed what was left to the next: nothing of it was missed
            // a taught student's count is their homework alone, and says so: the Challenge and the Daily 10 stand in
            // the same list
            `${left} ${planned ? "" : left === 1 ? "assignment " : "assignments "}${day.from < 0 ? (planned ? "carried over" : "missed") : day.from === 0 && !mine.some((w) => w.waits && w.state !== "done") ? "left today" : "to do"}`,
            // Free's questions, told where the day starts: once only the foot of the Library said how many are left
            ...(day.from === 0 && room
              ? [`${room} free ${room === 1 ? "question" : "questions"} left`]
              : []),
            ...(minutes > 0 ? [`About ${Math.max(5, Math.round(minutes / 5) * 5)} minutes`] : []),
            ...(missed ? [`${missed} missed this week`] : []),
            ...classLine,
          ];
  // on a study plan the exam waits under the day's tasks until it is due: its Start opens two hours of testing
  const examLast = planned && !!due && now < due.getTime();
  // a real week's exam is done once they finished one in it; a past week without one has no banner
  const took = data?.student.exams.some(({ day: d, form }) => {
    const ago = d - data.student.days;
    return form !== PLACEMENT_FORM && ago >= days[0].from && ago <= days[6].from;
  });
  const exam = due !== null && (planned || !real || took || week >= 0) && (
    <ExamBanner
      opens={planned && !real?.examOpensOn ? 0 : examOpens}
      closes={planned ? Infinity : took ? 0 : addDays(days[6].date, 1).getTime()}
      name={
        planned || real
          ? [maybeExamName(real?.plan?.examForm), maybeExamName(real?.plan?.examForm, true)]
          : [`Full-length exam ${weekNow + week}`, `Exam ${weekNow + week}`]
      }
      open={examOpen}
      due={due}
      number={planned || real ? shownNumber(real?.plan?.examForm ?? 1) : weekNow + week}
      hold={real?.examOpens}
      character={whole}
    />
  );
  const R = 74;
  const round = 2 * Math.PI * R;

  if (cards)
    return (
      <FlashcardsPage
        only={cards.pack}
        onLast={() => void cardsSeen()}
        next={after(cards.id)}
        onDone={() => {
          closeCards();
          setCheer(cheer + 1);
        }}
      />
    );

  return (
    <div
      className={`${lib.library} ${styles.homework}`}
      data-whole={whole || undefined}
      data-away={free.away || undefined}
      data-check={(planned && !!check) || undefined}
      data-exam-last={(examLast && !!exam) || undefined}
    >
      {layer}
      {lesson.layer}
      {free.layer}
      {lesson.failed && <Say tone="problem">This didn&rsquo;t load. Try again in a moment.</Say>}
      <FromClass />
      {planned && check && <LevelCheckLeft {...check} />}
      {kept !== null && (
        <p className={`${lib.glass} ${styles.streak}`} data-streak>
          <StreakLine days={free.ember ? 0 : streak} kept={kept} leaps>
            {streak > 0 ? (
              <>
                <b>{streak}</b> day streak
              </>
            ) : (
              "One task starts a streak"
            )}
          </StreakLine>
        </p>
      )}
      {!examLast && exam}
      {(challenge === "asks" || challenge === "go") && (
        <ChallengeFlight
          key={challenge}
          asks={challenge === "asks"}
          next={after(CHALLENGE)}
          onClosed={(finished) => {
            setChallenge(finished ? "done" : "card");
            if (finished) setCheer((n) => n + 1);
          }}
        />
      )}

      {!whole && (
        <section
          className={`${lib.glass} ${styles.side}`}
          data-planned={planned || undefined}
          aria-label="At a glance"
        >
          {/* Karman inside a ring that fills as the day's work is done */}
          <div className={styles.ring}>
            <svg viewBox="0 0 168 168" width="168" height="168" aria-hidden="true">
              <circle cx="84" cy="84" r={R} className={styles.track} />
              <circle
                cx="84"
                cy="84"
                r={R}
                className={styles.fill}
                strokeDasharray={round}
                strokeDashoffset={round * (1 - (all ? done / all : 0))}
                transform="rotate(-90 84 84)"
              />
            </svg>
            <Buddy
              size={104}
              cheer={cheer}
              feeling={sleepy ? "sleepy" : undefined}
              wait={cheer ? 1.8 : 0.8}
            />
          </div>
          <Ticker lines={matching && all && day.from === 0 ? [MATCHING_WORDS, ...lines] : lines} />
          <ClassWaits />
          {/* the plan already leads with what the last exam cost them */}
          {!planned && <HomeworkReinforce />}

          {/* the next class: a button with a clock counting down to it; on a study plan, the workshop */}
          {next && (!planned || !!real || next.session) ? (
            <ClassButton day={next} />
          ) : (
            planned && <NextWorkshop where="side" />
          )}
        </section>
      )}

      <section className={`${lib.glass} ${styles.main}`} aria-label={whole ? "Week" : "Day"}>
        <header>
          <button
            type="button"
            className={styles.arrow}
            aria-label={whole ? "The week before" : "The day before"}
            disabled={whole ? week <= -(weekNow - 1) : at <= FIRST}
            onClick={() => go(at - (whole ? 7 : 1))}
          >
            <Chevron back />
          </button>
          <h2 ref={title} aria-live="polite">
            {whole ? (
              <>
                {short(days[0])} to {short(days[6])}{" "}
                <small>
                  Week {weekNow + week}
                  {weeks !== null && ` of ${weeks}`}
                </small>
              </>
            ) : (
              <>
                {dayName(day)} <small>{short(day)}</small>
              </>
            )}
          </h2>
          <button
            type="button"
            className={styles.arrow}
            aria-label={whole ? "The week after" : "The day after"}
            // never past the course's last week ("Week 10 of 9")
            disabled={whole ? week >= 1 || (weeks !== null && weekNow + week >= weeks) : at >= LAST}
            onClick={() => go(at + (whole ? 7 : 1))}
          >
            <Chevron />
          </button>
          <div className={`${lib.filter} ${styles.views}`} role="group" aria-label="Show">
            {[false, true].map((w) => (
              <button
                key={String(w)}
                type="button"
                aria-pressed={whole === w}
                onClick={() => {
                  from.current = w ? 1 : -1;
                  setWhole(w);
                }}
              >
                {whole === w && (
                  <motion.span
                    layoutId="homework-view"
                    className={lib.lens}
                    transition={
                      still ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 34 }
                    }
                  />
                )}
                <span className={plan.counted}>
                  {w ? "Week" : "Day"}
                  {planned && !w && leftToday > 0 && (
                    <i className={plan.count} aria-label={`${leftToday} left today`}>
                      <Numeral n={leftToday} />
                    </i>
                  )}
                </span>
              </button>
            ))}
          </div>
        </header>

        {/* beside what did load, so the student knows the list may be short */}
        {failed && <DidntLoad inline />}
        {whole ? (
          <div ref={body} className={styles.week}>
            {days.map((d) => (
              <div
                key={d.from}
                className={styles.col}
                data-today={d.from === 0 || undefined}
                data-in
              >
                {/* pressing a day's name goes to that day */}
                <button
                  type="button"
                  className={styles.colHead}
                  onClick={() => {
                    from.current = -1;
                    setAt(d.from);
                    setWhole(false);
                  }}
                >
                  <b>
                    {d.from === 0
                      ? "Today"
                      : d.date.toLocaleDateString("en-US", { weekday: "short" })}
                  </b>
                  <span>{d.date.getDate()}</span>
                </button>
                {/* the class or session is part of the week: without it its day looked free */}
                {d.class && (
                  <p className={styles.colClass}>
                    {d.session ? "Session" : "Class"} <b>{d.class}</b>
                  </p>
                )}
                {!d.class && !d.work.some((work) => !work.waits) && (
                  <span className="sr-only">Nothing due</span>
                )}
                <ul className={styles.list}>
                  {d.work
                    .filter((work) => !work.waits)
                    .map((work) => (
                      <Item key={work.id} work={work} small />
                    ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <div ref={body} className={styles.dayBody}>
            {/* the day is done: tomorrow comes up. It is made ready behind the last task */}
            {day.from === 0 && ahead && leftToday <= 1 && !(planned && check) && (
              <Tomorrow
                ahead={ahead}
                begun={has.begun(ahead.piece.id, startOf(ahead.piece, !!real))}
                waits={leftToday > 0}
                onStart={() => start(ahead.piece.id)}
              />
            )}
            <HomeworkList
              key={day.from}
              day={day}
              planned={planned}
              behind={planned && !!check}
              known={!failed && !matching}
              has={has}
              challenge={day.from === 0 && challenge === "card"}
              onChallenge={() => start(CHALLENGE)}
              extra={
                day.from === 0
                  ? [
                      ...(dailyDone
                        ? [{ ...DONE, id: "daily", name: "Daily 10", much: "10 questions" }]
                        : []),
                      ...(challenge === "done"
                        ? [
                            {
                              ...DONE,
                              id: "challenge",
                              name: "Challenge question",
                              much: "2 questions",
                            },
                          ]
                        : []),
                    ]
                  : []
              }
              daily={day.from === 0 && !dailyDone}
              out={out}
              onDaily={() => start(DAILY)}
              onStart={start}
            />
          </div>
        )}
      </section>
      {planned && !whole && day.from === 0 && left === 0 && !out && (
        <MoreEndless
          quiet={!!ahead}
          onPlay={(section) => play({ kind: "endless", scope: { kind: "section", section } })}
        />
      )}
      {examLast && exam}
      {planned && !whole && <NextWorkshop where="foot" />}
    </div>
  );
}
