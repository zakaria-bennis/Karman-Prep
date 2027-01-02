"use client";

// The review queue's reader: generated questions one after another in the student's own quiz screen
// (QuizShell, as /dev/eval-question uses it), with a small piece of glass beside it for his decision.
// Answer a question as a student would to see its explanation, or press Show answer.
//   1 approve   2 needs fixing   3 reject   N note   U undo   arrows: previous and next question
// On a phone the card can be swiped: right approves, left rejects.
import { AnimatePresence, motion, useMotionValue, useTransform } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { QuizShell } from "@/components/learn/quiz-shell/QuizShell";
import { modeFor } from "@/lib/quiz/mode";
import { useStill } from "@/lib/painting/useStill";
import { Seg } from "@/app/admin/_portal/Seg";
import { buzz } from "@/app/dashboard/student/_portal/buzz";
import { POP, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import { DOUBLE_MS } from "../../_portal/client";
import { holdPage } from "../../_portal/hold";
import { useRoom } from "./useRoom";
import { Empty, Meter, Panel } from "@/components/portal-kit/kit";
import { outOf } from "@/components/portal-kit/format";
import { useDraft } from "../../_portal/draft";
import ui from "../../_portal/admin.module.css";
import rv from "./review.module.css";
import { decideGenerated, undoDecision } from "./actions";
import { LongText } from "../../_portal/long";

type Verdict = "approved" | "rejected" | "needs_fixing";
type Item = { question: StudentQuizQuestion; review: StudentQuizReview; level: number | null };

const WORD: Record<Verdict, string> = {
  approved: "Approved",
  needs_fixing: "Needs fixing",
  rejected: "Rejected",
};

/** The keyboard is in the card, or nowhere. */
const holdsKeys = (card: HTMLElement | null) => {
  const on = document.activeElement;
  return !on || on === document.body || !!card?.contains(on);
};

/** The quiz's finish has nothing to do here: the decision card carries the reader on. */
const finish = () => {};

const same = (a: string, b: string) =>
  a.trim().toLowerCase().replace(/\s+/g, "") === b.trim().toLowerCase().replace(/\s+/g, "");

export default function ReviewReader({
  skill,
  level,
  byLevel,
  items,
  progress,
  batch,
}: {
  skill: { id: string; name: string; section: string };
  level: number | null;
  byLevel: number[];
  items: Item[];
  progress: { reviewed: number; total: number };
  batch: number;
}) {
  const router = useRouter();
  const still = useStill();
  const [index, setIndex] = useState(0);
  const [reviews, setReviews] = useState<Record<string, StudentQuizReview>>({});
  const [decided, setDecided] = useState<Record<string, Verdict>>({});
  const [last, setLast] = useState<string | null>(null);
  const [noting, setNoting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const noteRef = useRef<HTMLTextAreaElement>(null);
  // one decision at a time, even for two presses in one moment
  const saving = useRef(false);
  // the next question takes this one's place: the second half of a double press is no decision on it
  const pressed = useRef(0);
  // what a press did, for a screen reader: the card only slides away
  const [told, setTold] = useState("");
  // the button that was pressed leaves with its card: the keyboard goes on from the card that comes
  const [room, cardHere] = useRoom();
  const card = useRef<HTMLElement | null>(null);
  const carry = useRef(false);
  const cardRef = useCallback(
    (el: HTMLElement | null) => {
      card.current = el;
      cardHere(el);
      if (!el || !carry.current) return;
      carry.current = false;
      el.focus({ preventScroll: true });
    },
    [cardHere]
  );
  const mode = useMemo(() => modeFor("skill", { hasTutor: false }), []);
  const questions = useMemo(() => items.map((i) => i.question), [items]);
  const q = items[index];
  // a note typed and not decided is there again when he comes back to its question
  const { words: note, change: setNote, reset } = useDraft(`review-note:${q?.question.id ?? ""}`);
  const doneCount = Object.keys(decided).length;
  const allDone = items.length > 0 && doneCount >= items.length;

  /* the quiz has the whole screen: the admin menu steps away, as it does for a student */
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-quiz-up", "");
    return () => root.removeAttribute("data-quiz-up");
  }, []);

  // nothing the quiz covers can be reached by the keyboard
  const all = useRef<HTMLDivElement>(null);
  const reading = items.length > 0;
  useEffect(() => (reading ? holdPage(all.current!) : undefined), [reading]);

  useEffect(() => {
    setNoting(false);
    setError(null);
  }, [index]);

  /** The note is put away with what was typed in it, and the keyboard goes back to the card. */
  const closeNote = useCallback(() => {
    setNoting(false);
    reset();
    setError(null);
    card.current?.focus({ preventScroll: true });
  }, [reset]);

  const nextOpen = useCallback(
    (from: number, done: Record<string, Verdict>) => {
      for (let k = 1; k <= items.length; k++) {
        const i = (from + k) % items.length;
        if (!done[items[i].question.id]) return i;
      }
      return from;
    },
    [items]
  );

  const decide = useCallback(
    (verdict: Verdict) => {
      if (!q || saving.current || Date.now() - pressed.current < DOUBLE_MS) return;
      if (verdict === "needs_fixing" && !note.trim()) {
        setNoting(true);
        setError("Say what needs fixing, then press it again.");
        window.setTimeout(() => noteRef.current?.focus(), 30);
        return;
      }
      const id = q.question.id;
      saving.current = true;
      pressed.current = Date.now();
      start(async () => {
        const r = await decideGenerated({
          questionId: id,
          verdict,
          note: note.trim() || undefined,
          skillId: skill.id,
        }).catch(() => ({ ok: false as const, error: "The decision could not be saved." }));
        saving.current = false;
        if (!r.ok) {
          setError(r.error);
          buzz(20);
          return;
        }
        reset();
        const done = { ...decided, [id]: verdict };
        const next = nextOpen(index, done);
        carry.current = holdsKeys(card.current);
        setDecided(done);
        setLast(id);
        setIndex(next);
        setTold(
          Object.keys(done).length >= items.length
            ? `${WORD[verdict]}. Set done.`
            : `${WORD[verdict]}. Now question ${next + 1} of ${items.length}.`
        );
      });
    },
    [q, note, reset, skill.id, decided, nextOpen, index, items.length]
  );

  const undo = useCallback(() => {
    if (!last || saving.current) return;
    const id = last;
    saving.current = true;
    start(async () => {
      const r = await undoDecision({ questionId: id }).catch(() => ({
        ok: false as const,
        error: "Could not undo.",
      }));
      saving.current = false;
      if (!r.ok) return setError(r.error);
      const back = items.findIndex((i) => i.question.id === id);
      carry.current = holdsKeys(card.current);
      setDecided((d) => {
        const n = { ...d };
        delete n[id];
        return n;
      });
      setIndex(back);
      setLast(null);
      setTold(`Undone. Back on question ${back + 1} of ${items.length}.`);
    });
  }, [last, items]);

  const reveal = useCallback(() => {
    if (!q) return;
    setReviews((r) => ({
      ...r,
      [q.question.id]: { ...q.review, isCorrect: true, studentAnswer: q.review.correct_answer },
    }));
    setTold("The answer is shown.");
    // its button goes away
    if (holdsKeys(card.current)) card.current?.focus({ preventScroll: true });
  }, [q]);

  /* keys: digits decide; they run before the quiz's own keys (capture), and never while typing */
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) {
        if (e.key === "Escape" && t === noteRef.current) {
          e.stopPropagation(); // it is for the note, not for the quiz behind it
          // with words in it the note stays: only "Cancel the note" throws them away
          if (note.trim()) card.current?.focus({ preventScroll: true });
          else closeNote();
        } else if (e.key === "Escape") t.blur();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const act = {
        "1": () => decide("approved"),
        "2": () => decide("needs_fixing"),
        "3": () => decide("rejected"),
      }[e.key];
      if (act) {
        e.preventDefault();
        e.stopPropagation();
        return act();
      }
      if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        e.stopPropagation();
        setNoting(true);
        window.setTimeout(() => noteRef.current?.focus(), 30);
      }
      if (e.key.toLowerCase() === "u") {
        e.preventDefault();
        e.stopPropagation();
        undo();
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [decide, undo, closeNote, note]);

  /* the card follows a finger sideways; let go far enough and it decides */
  const x = useMotionValue(0);
  const tilt = useTransform(x, [-160, 0, 160], [-6, 0, 6]);
  const green = useTransform(x, [0, 140], [0, 1]);
  const red = useTransform(x, [-140, 0], [1, 0]);

  /* The quiz screen is drawn once per question, not on every key typed in the note or every change of
     the decision card beside it (launch checklist, "Unnecessary React re-renders removed", 2026-12-10;
     reviewRenders.test.tsx). Everything it is given is therefore kept the same between draws. */
  const generated = useMemo(
    () => Object.fromEntries(questions.map((qq) => [qq.id, true as const])),
    [questions]
  );
  const navigate = useCallback(
    (i: number) => setIndex(Math.max(0, Math.min(items.length - 1, i))),
    [items.length]
  );
  const submit = useCallback(
    (id: string, answer: string) => {
      const it = items.find((i) => i.question.id === id);
      if (!it) return;
      setReviews((r) => ({
        ...r,
        [id]: {
          ...it.review,
          studentAnswer: answer,
          isCorrect: same(answer, it.review.correct_answer ?? ""),
        },
      }));
    },
    [items]
  );
  const exit = useCallback(() => router.push("/admin/bank/review"), [router]);
  const quiz = useMemo(
    () =>
      items.length === 0 ? null : (
        <QuizShell
          mode={mode}
          questions={questions}
          total={questions.length}
          attemptKey={`admin-review-${skill.id}-${level ?? "all"}-${items[0].question.id}`}
          index={index}
          section={skill.section === "Math" ? "Math" : "Reading and Writing"}
          topic={skill.name}
          reviews={reviews}
          hasCalculator={skill.section === "Math"}
          generated={generated}
          onNavigate={navigate}
          onSubmit={submit}
          onExit={exit}
          onFinish={finish}
        />
      ),
    [mode, questions, skill, level, items, index, reviews, generated, navigate, submit, exit]
  );

  const levelHref = (l: number | null) =>
    `/admin/bank/review?skill=${skill.id}${l ? `&level=${l}` : ""}`;

  if (items.length === 0) {
    return (
      <div className={ui.stack}>
        <Panel
          title={skill.name}
          action={
            <Link className={ui.link} href="/admin/bank/review">
              All skills
            </Link>
          }
        >
          <LevelChoice level={level} byLevel={byLevel} href={levelHref} />
          <Empty title="Nothing left to read here">
            Every generated question {level ? `at level ${level} ` : ""}in this skill has your
            decision.
          </Empty>
        </Panel>
      </div>
    );
  }

  return (
    <div ref={all}>
      <div className={rv.under} style={room}>
        {quiz}
      </div>
      <p className={ui.srOnly} role="status">
        {told}
      </p>
      <AnimatePresence mode="wait">
        <motion.aside
          key={allDone ? "done" : q?.question.id}
          ref={cardRef}
          tabIndex={-1}
          className={rv.card}
          data-noting={(!allDone && (noting || !!note)) || undefined}
          aria-label="Your decision"
          style={allDone ? undefined : { x, rotate: tilt }}
          drag={allDone || still ? false : "x"}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.6}
          dragSnapToOrigin
          onDragEnd={(_, info) => {
            if (info.offset.x > 120) decide("approved");
            else if (info.offset.x < -120) decide("rejected");
          }}
          initial={still ? false : { opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, transition: { duration: 0.12 } }}
          transition={still ? STILL : POP}
        >
          {!allDone && (
            <>
              <motion.span
                className={rv.wash}
                data-tone="good"
                style={{ opacity: green }}
                aria-hidden="true"
              />
              <motion.span
                className={rv.wash}
                data-tone="bad"
                style={{ opacity: red }}
                aria-hidden="true"
              />
            </>
          )}
          <div className={rv.top}>
            <div className={rv.where}>
              <b>{skill.name}</b>
              <small>
                {allDone ? `${doneCount} decided` : `${index + 1} of ${items.length} here`}
                {q?.level ? `, level ${q.level}` : ""}
              </small>
            </div>
            <LevelChoice level={level} byLevel={byLevel} href={levelHref} compact />
          </div>
          <Meter
            value={progress.total ? (progress.reviewed + doneCount) / progress.total : 0}
            label={`${outOf(progress.reviewed + doneCount, progress.total)} read in this skill`}
          />
          {allDone ? (
            <div className={rv.done}>
              <b>Set done</b>
              <span>
                {Object.values(decided).filter((v) => v === "approved").length} approved,{" "}
                {Object.values(decided).filter((v) => v === "needs_fixing").length} to fix,{" "}
                {Object.values(decided).filter((v) => v === "rejected").length} rejected.
              </span>
              <div className={ui.actions}>
                <button
                  type="button"
                  className={ui.btn}
                  data-kind="main"
                  onClick={() => router.refresh()}
                >
                  Next {batch}
                </button>
                <Link className={ui.btn} href="/admin/bank/review">
                  All skills
                </Link>
              </div>
              {last && (
                <div className={rv.small}>
                  <button type="button" onClick={undo} aria-disabled={pending || undefined}>
                    Undo the last one
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              {q && decided[q.question.id] && (
                <p className={rv.was}>{WORD[decided[q.question.id]]}. Pick again to change it.</p>
              )}
              {(noting || note) && (
                <LongText
                  ref={noteRef}
                  className={ui.textarea}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="What is wrong, or what to fix"
                  aria-label="Note"
                  rows={1}
                  most={2000}
                />
              )}
              {error && (
                <p className={ui.error} role="alert">
                  {error}
                </p>
              )}
              <div className={rv.choices}>
                <button
                  type="button"
                  className={rv.choice}
                  data-tone="bad"
                  aria-disabled={pending || undefined}
                  onClick={() => decide("rejected")}
                >
                  Reject <kbd>3</kbd>
                </button>
                <button
                  type="button"
                  className={rv.choice}
                  data-tone="warn"
                  aria-disabled={pending || undefined}
                  onClick={() => decide("needs_fixing")}
                >
                  Fix <kbd>2</kbd>
                </button>
                <button
                  type="button"
                  className={rv.choice}
                  data-tone="good"
                  aria-disabled={pending || undefined}
                  onClick={() => decide("approved")}
                >
                  Approve <kbd>1</kbd>
                </button>
              </div>
              <div className={rv.small}>
                {!reviews[q?.question.id ?? ""] && (
                  <button type="button" onClick={reveal}>
                    Show answer
                  </button>
                )}
                {(noting || note) && (
                  <button type="button" onClick={closeNote}>
                    Cancel the note
                  </button>
                )}
                {!noting && !note && (
                  <button
                    type="button"
                    onClick={() => (
                      setNoting(true),
                      window.setTimeout(() => noteRef.current?.focus(), 30)
                    )}
                  >
                    Add a note
                  </button>
                )}
                {last && (
                  <button type="button" onClick={undo} aria-disabled={pending || undefined}>
                    Undo
                  </button>
                )}
              </div>
            </>
          )}
        </motion.aside>
      </AnimatePresence>
    </div>
  );
}

function LevelChoice({
  level,
  byLevel,
  href,
  compact,
}: {
  level: number | null;
  byLevel: number[];
  href: (l: number | null) => string;
  compact?: boolean;
}) {
  const router = useRouter();
  if (compact)
    return (
      <select
        className={rv.level}
        value={level ?? ""}
        onChange={(e) => router.push(href(e.target.value ? Number(e.target.value) : null))}
        aria-label="Level"
      >
        <option value="">All levels</option>
        {byLevel.map((n, i) => (
          <option key={i} value={i + 1} disabled={n === 0}>
            Level {i + 1} ({n.toLocaleString("en-US")})
          </option>
        ))}
      </select>
    );
  return (
    <Seg label="Level">
      <Link href={href(null)} aria-current={level === null ? "page" : undefined}>
        All
      </Link>
      {byLevel.map((n, i) => (
        <Link key={i} href={href(i + 1)} aria-current={level === i + 1 ? "page" : undefined}>
          Level {i + 1} <small>{n}</small>
        </Link>
      ))}
    </Seg>
  );
}
