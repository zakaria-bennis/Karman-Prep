"use client";
// One full-length exam from the start page to the ending. The server keeps the exam's clock and state
// (src/lib/exams/service.ts); this screen shows whatever stage it is in and moves on with it.
import { Intro } from "@/app/dashboard/student/_portal/play/intro/Intro";
import { takeCard } from "@/app/dashboard/student/_portal/play/intro/introKit";
import { ResumeIfKept } from "@/app/dashboard/student/_portal/play/ResumeIfKept";
import { usePlay } from "@/app/dashboard/student/_portal/play/usePlay";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FlowStage, Go } from "@/components/quiz-flows/FlowStage";
import { actionExamSave, actionExamStart, type ExamActionResult } from "@/app/learn/exam-actions";
import type { ExamAnswerInput, SittingView, StartInfo } from "@/lib/exams/service";
import { forgetOnDevice } from "@/lib/quiz/kept-on-device";
import { lateWords } from "@/lib/quiz/late-words";
import { ledBackPath } from "@/lib/exams/placement";
import { ExamBreak } from "./ExamBreak";
import { prefersStill } from "@/lib/painting/motion";
import { ExamEnding } from "./ExamEnding";
import type { ExamStudent } from "./ExamNext";
import { ExamModule } from "./ExamModule";
import { ExamStart } from "./ExamStart";
import { browserZone } from "./format";
import { leftoverOf, sendLeftover } from "./leftover";
import { saveOutcome } from "./save-outcome";
import { SubmitRefused, endBreak, readExam, saveLeaving, sendSubmit } from "./send-submit";
import { uncounted } from "./uncounted";
import { useStageFocus } from "./use-stage-focus";
import s from "./exam.module.css";

const BACK = { href: "/learn/tests", label: "Exams" };

/** The pages this tab has opened. The browser's Back shows a page again as it was first drawn, with
 *  the exam and the clock of that moment, so one opened before is read again before it is used. */
const opened = new Set<string>();

/** How often the break asks whether Math was started on another device. */
const BREAK_LOOK_MS = 30_000;
/** Answers another device still had as this one handed the exam in change its result: it is read once more. A
 *  device sends an answer three seconds after it was given, so the first look has nearly always all of them (with
 *  only the later one, a score stood there 160 too low for 25 seconds: blind test, 2027-01-01). */
const RESULT_LOOKS_MS = [5_000, 25_000];
/** How long a student led back to a running exam is told why, beside its question. */
const LED_BACK_MS = 8000;
/** The module or the break an exam is in. */
const placeOf = (view: SittingView | null) =>
  view?.stage === "module" ? view.module.key : view?.stage;

export function ExamFlow({
  form,
  start,
  initial,
  student,
  ledBack = null,
}: {
  form: number;
  start: StartInfo | null;
  initial: SittingView | null;
  /** What the ending needs to know beside the exam: the goal, the weeks left, the plan. */
  student: ExamStudent;
  /** They asked for another exam while this one runs: why they are here. */
  ledBack?: string | null;
}) {
  const page = initial ? `${initial.sittingId}:${initial.serverNow}` : `start:${form}`;
  // an old module or break: nothing of it is shown until the exam has been read again
  const [old, setOld] = useState(() => !!initial && initial.stage !== "done" && opened.has(page));
  const [view, setView] = useState<SittingView | null>(initial);
  const [busy, setBusy] = useState(false);
  // a save the checks refuse is logged once, not on every tick
  const toldRefused = useRef(false);
  const [error, setError] = useState<string | null>(null);
  // another exam is running, and the student is on the way back to it: said calmly, nothing went wrong
  const [leading, setLeading] = useState<string | null>(null);
  // said where they land, once: not when Back shows this page again, nor on a reload (`back` leaves the address)
  const [told, setTold] = useState(() => (opened.has(page) ? null : ledBack));
  const why = placeOf(view) === placeOf(initial) ? told : null;
  // The last module is submitted: its screen is pulled into a point that bursts open into the
  // result (founder, 2026-11-28: the "jump to hyperspace" the Daily 10 ends on, not the shards). Until it lands, the module stays on screen and the result waits here.
  const [leaving, setLeaving] = useState<{ card: HTMLElement; view: SittingView } | null>(null);
  const [shards, setShards] = useState<HTMLElement | null>(null);
  const noRing = useRef<SVGSVGElement>(null);

  const router = useRouter();
  const take = useCallback(
    async (work: () => Promise<ExamActionResult<SittingView | null>>) => {
      setBusy(true);
      setError(null);
      let going = false;
      try {
        const res = await work();
        if (res.ok) {
          if (res.value) setView(res.value);
          else if (view) return router.replace("/learn/tests");
          setOld(false);
          return true;
        } else if (res.kind === "running" && res.form) {
          // another exam is running: the student goes back to it, and never has two clocks
          going = true;
          setLeading(res.error);
          router.replace(ledBackPath(res.form));
        } else if (res.kind === "missing" && view) return router.replace("/learn/tests");
        else setError(res.error);
      } catch {
        setError("The connection dropped. Your saved answers are safe. Try again.");
      } finally {
        // on the way to the other exam Start stays busy: a second press has nothing to start
        if (!going) setBusy(false);
      }
    },
    [router, view]
  );

  // the review of its mistakes opens over the results. However it was left, what is still to fix is counted
  // again; if that cannot be read now, the page stays as it was
  const recount = () => {
    readExam(form).then(
      (r) => r.ok && r.value && setView(r.value),
      () => undefined
    );
  };
  const { layer, play } = usePlay(undefined, recount);

  const refresh = useCallback(() => void take(() => readExam(form)), [form, take]);

  // A module handed in on another device while it is open here. The next one is never put in its place under the
  // student's finger (an answer meant for the old question landed on the new one): it is said first.
  const [elsewhere, setElsewhere] = useState<{
    title: string;
    lost: number;
    /** It may have been this page's own Submit, whose reply was lost. */
    own?: boolean;
    gone?: boolean;
  } | null>(null);
  /** When each answer Karman has from this page was given, by its module. */
  const saved = useRef<{ key: string; at: Record<string, string | null | undefined> } | null>(null);
  /** The module this page has sent in itself. A save still under way then is refused on a slow line: that is no
   *  other device (blind test, 2027-01-01: a student with one tab was told so). */
  const sentIn = useRef<string | null>(null);
  /** What it sent in with that module. */
  const sentWith = useRef<readonly ExamAnswerInput[]>([]);
  /** It was sent because its time was up. */
  const byClock = useRef(false);
  /** The module whose Submit got no reply: it may have arrived all the same. */
  const unheard = useRef<string | null>(null);
  const shown = useRef(placeOf(view));
  useEffect(() => void (shown.current = placeOf(view)));
  /** The exam is there no more: handed in on another device with nothing in it, and put away. This page took answers
   *  for it, showed them as given and then opened the list of exams without a word (blind test, 2027-01-01). */
  const sayGone = (
    from: Extract<SittingView, { stage: "module" }>,
    sent: readonly ExamAnswerInput[]
  ) => {
    forgetOnDevice(`${from.sittingId}:${from.module.key}`);
    const lost = sent.filter((a) => a.answer?.trim()).length;
    setElsewhere({
      title: from.module.title,
      lost,
      gone: true,
      own: unheard.current === from.module.key,
    });
  };
  /** The server takes no more answers for the module on screen: on to where the exam is now. */
  const moveOn = (from: Extract<SittingView, { stage: "module" }>, sent: ExamAnswerInput[]) =>
    void take(async () => {
      // heard with the save that was refused: not sent, and said, once more at the next visit
      forgetOnDevice(`${from.sittingId}:${from.module.key}`);
      const r = await readExam(form);
      const now = r.ok ? r.value : null;
      if (r.ok && !now) {
        sayGone(from, sent);
        return { ok: true, value: from };
      }
      // before its time was up, so not by its clock
      const early = !!now && Date.parse(now.serverNow) < Date.parse(from.module.deadline);
      if (now && early && placeOf(now) !== from.module.key) {
        const had = saved.current?.key === from.module.key ? saved.current.at : {};
        setElsewhere({ title: from.module.title, lost: uncounted(from, sent, had, now) });
      }
      return r;
    });

  // the device's clock was set during a module or the break: the server's is read again. One answered after
  // the exam has gone on is not used: it would take the student back
  const here = placeOf(view);
  useStageFocus(here);
  const reread = useCallback(async () => {
    const r = await readExam(form);
    const now = r.ok ? r.value : null;
    if (now) setView((shown) => (placeOf(shown) === here ? now : shown));
    // gone: the save that follows is told so
    return now ? placeOf(now) === here : !r.ok;
  }, [form, here]);

  // back on the break, which may have been ended on another device: Math is opened here too
  const resting = here === "break";
  useEffect(() => {
    if (!resting) return;
    const back = () =>
      !document.hidden &&
      void readExam(form)
        .then((r) => {
          const now = r.ok ? r.value : null;
          if (now) setView((shown) => (shown?.stage === "break" ? now : shown));
        })
        .catch(() => undefined);
    document.addEventListener("visibilitychange", back);
    // and while it lies in sight beside that device, its time running on under a break that is over
    const timer = setInterval(back, BREAK_LOOK_MS);
    return () => {
      document.removeEventListener("visibilitychange", back);
      clearInterval(timer);
    };
  }, [resting, form]);

  // the result as it stands once the other device was heard, and not the first one for good
  const justEnded = here === "done" && initial?.stage !== "done";
  const look = useRef(recount);
  useEffect(() => void (look.current = recount));
  useEffect(() => {
    if (!justEnded) return;
    const again = () => !document.hidden && look.current();
    const timers = RESULT_LOOKS_MS.map((ms) => setTimeout(again, ms));
    document.addEventListener("visibilitychange", again);
    return () => {
      timers.forEach(clearTimeout);
      document.removeEventListener("visibilitychange", again);
    };
  }, [justEnded]);

  /** Goes on to where the exam is now, through the transition when it is over. */
  const moveTo = (next: SittingView) => {
    // Submit pressed, and the module had been handed in elsewhere before these answers were given: they were gone
    // without a word (blind test, 2027-01-02)
    if (view?.stage === "module" && sentIn.current === view.module.key && !byClock.current) {
      const { key, title } = view.module;
      const had = saved.current?.key === key ? saved.current.at : {};
      const lost = next.ended?.[key] ? uncounted(view, sentWith.current, had, next) : 0;
      if (lost) {
        forgetOnDevice(`${view.sittingId}:${key}`);
        setElsewhere({ title, lost, own: unheard.current === key });
        return setView(next);
      }
    }
    const card = document.querySelector<HTMLElement>("[data-quiz-shell]");
    if (next.stage === "done" && card && !prefersStill()) {
      setLeaving({ card, view: next });
      setShards(card);
    } else setView(next);
  };
  /** Reads the exam again and goes on with it. True when this module is no longer the open one. */
  const isIn = async (key: string): Promise<boolean> => {
    const again = await readExam(form).catch(() => null);
    if (!again?.ok) return false;
    // it ended with no answer in it and was put away: back to the exams, where it can be started
    if (!again.value) {
      // unless this page had answers for it: then another device handed it in
      if (view?.stage === "module" && sentWith.current.some((a) => a.answer?.trim()))
        sayGone(view, sentWith.current);
      else router.replace("/learn/tests");
      return true;
    }
    moveTo(again.value);
    return !(again.value.stage === "module" && again.value.module.key === key);
  };

  // read once, as the page opens
  useEffect(() => {
    const again = opened.has(page) && initial?.stage !== "done";
    if (initial && leftoverOf(initial).length) {
      setOld(true);
      void sendLeftover(initial).then((late) => {
        setElsewhere(late);
        refresh();
      });
    } else if (again) refresh();
    opened.add(page);
    if (!ledBack) return;
    // a moment later: Next's router listens to replaceState only once the whole page's effects have run, and
    // before that it would lose its own history state and put `back` in the address again
    const plain = setTimeout(() => window.history.replaceState(null, "", window.location.pathname));
    return () => clearTimeout(plain);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // what could not be read for want of a connection is read again the moment it is back
  useEffect(() => {
    if (!error || (!old && view?.stage !== "break")) return;
    window.addEventListener("online", refresh);
    return () => window.removeEventListener("online", refresh);
  }, [error, old, view?.stage, refresh]);
  const beside = !!why && !old && view?.stage === "module";
  useEffect(() => {
    if (!beside) return;
    const timer = setTimeout(() => setTold(null), LED_BACK_MS);
    return () => clearTimeout(timer);
  }, [beside]);

  const intro = shards ? (
    <Intro
      kind="singularity"
      card={shards}
      target={noRing}
      onTaken={() => takeCard(shards)}
      onLanded={() => {
        if (leaving) setView(leaving.view);
        setLeaving(null);
      }}
      onGone={() => setShards(null)}
    />
  ) : null;

  if (old)
    return (
      <FlowStage back={BACK}>
        <section className={`${s.pane} ${s.narrow} ${s.center}`}>
          <p className={error ? s.error : s.lead} role={error ? "alert" : "status"}>
            {error ?? "One moment."}
          </p>
          {error && <Go onClick={refresh}>Try again</Go>}
        </section>
      </FlowStage>
    );

  if (elsewhere && view)
    return (
      <FlowStage back={BACK}>
        <section className={`${s.pane} ${s.narrow} ${s.center}`}>
          <p className={s.lead} role="alert">
            {elsewhere.own
              ? `${elsewhere.title} was already submitted.`
              : `You submitted ${elsewhere.title} on another page or device.`}
            {lateWords(elsewhere.lost)}
            {view.stage === "module" &&
              !elsewhere.gone &&
              " The clock of the next module is running."}
          </p>
          {/* read again: this page may have stood here for minutes, with the exam's clock running */}
          <Go
            busy={busy}
            onClick={() => void take(() => readExam(form)).then((ok) => ok && setElsewhere(null))}
          >
            Continue
          </Go>
          {error && (
            <p className={s.error} role="alert">
              {error}
            </p>
          )}
        </section>
      </FlowStage>
    );

  if (view?.stage === "module")
    return (
      <>
        {intro}
        <ExamModule
          key={`${view.sittingId}:${view.module.key}`}
          sittingId={view.sittingId}
          module={view.module}
          serverNow={view.serverNow}
          notice={why}
          onSave={async (answers) => {
            const res = await actionExamSave({
              sittingId: view.sittingId,
              module: view.module.key,
              answers,
            });
            const outcome = saveOutcome(res);
            const own = sentIn.current === view.module.key && unheard.current !== sentIn.current;
            if (outcome === "gone" && !own) sayGone(view, answers);
            // Time ran out on the server: move on with what it kept.
            if (outcome === "late") {
              const key = view.module.key;
              if (sentIn.current !== key) moveOn(view, answers);
              else if (shown.current === key) {
                // its Submit arrived and the reply did not: what was answered since then does not count, and
                // went without a word (blind test, 2027-01-02)
                if (unheard.current === key) sentWith.current = answers;
                await isIn(key);
              }
            }
            if (outcome === "saved")
              saved.current = {
                key: view.module.key,
                at: Object.fromEntries(answers.map((a) => [a.questionId, a.answeredAt])),
              };
            // thrown, so the module keeps its answers to save again on the next tick
            if (outcome === "retry") throw new Error("Exam answers not saved");
            if (outcome === "invalid" && !toldRefused.current) {
              toldRefused.current = true;
              console.error("[exam] autosave refused by the checks; not sent again:", res);
            }
          }}
          onLeaving={(answers) =>
            saveLeaving({ sittingId: view.sittingId, module: view.module.key, answers })
          }
          onClockMoved={async () => void (await reread())}
          onLook={reread}
          onAsk={() => isIn(view.module.key)}
          onSubmit={async (answers, timeUp, signal) => {
            sentIn.current = view.module.key;
            sentWith.current = answers;
            byClock.current = timeUp;
            const res = await sendSubmit(
              { sittingId: view.sittingId, module: view.module.key, answers, timeUp },
              signal
            ).catch((e: unknown) => {
              unheard.current = view.module.key;
              throw e;
            });
            if (res.ok) {
              moveTo(res.value);
              if (res.value.stage === "module" && res.value.module.key === view.module.key)
                return "open";
            } else if (!(await isIn(view.module.key)))
              // thrown while the module is still open, so it keeps its answers and can be sent again
              throw new SubmitRefused(res.error);
          }}
        />
      </>
    );

  // the transition has the place it had over the module: moved, it would play a second time over the result
  return (
    <>
      {intro}
      <FlowStage back={BACK}>
        {view?.stage === "break" && (
          <ExamBreak
            endsAt={view.endsAt}
            serverNow={view.serverNow}
            notice={why}
            busy={busy}
            onResume={() => void take(() => endBreak(view.sittingId))}
            onOver={refresh}
            onClockMoved={async () => void (await reread())}
          />
        )}
        {view?.stage === "done" && (
          <ExamEnding
            result={view.result}
            student={student}
            left={view.left}
            justEnded={justEnded}
            onFix={(from) => play({ kind: "review", exam: view.form }, from)}
          />
        )}
        {layer}
        {view?.stage === "done" && <ResumeIfKept examOnly onClosed={recount} />}
        {!view && start && (
          <ExamStart
            info={start}
            busy={busy}
            error={error}
            leading={leading}
            onStart={() => void take(() => actionExamStart({ form, timeZone: browserZone() }))}
          />
        )}
        {error && view && (
          <div className={`${s.pane} ${s.narrow} ${s.error}`} role="alert">
            {error}
          </div>
        )}
      </FlowStage>
    </>
  );
}
