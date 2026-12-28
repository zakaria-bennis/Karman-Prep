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
import {
  actionExamEndBreak,
  actionExamSave,
  actionExamStart,
  actionExamState,
  type ExamActionResult,
} from "@/app/learn/exam-actions";
import type { SittingView, StartInfo } from "@/lib/exams/service";
import { examPath } from "@/lib/exams/placement";
import { ExamBreak } from "./ExamBreak";
import { ExamEnding } from "./ExamEnding";
import type { ExamStudent } from "./ExamNext";
import { ExamModule } from "./ExamModule";
import { ExamStart } from "./ExamStart";
import { browserZone } from "./format";
import { saveOutcome } from "./save-outcome";
import { SubmitRefused, sendSubmit } from "./send-submit";
import s from "./exam.module.css";

const BACK = { href: "/learn/tests", label: "Exams" };

/** The pages this tab has opened. The browser's Back shows a page again as it was first drawn, with
 *  the exam and the clock of that moment, so one opened before is read again before it is used. */
const opened = new Set<string>();

export function ExamFlow({
  form,
  start,
  initial,
  student,
}: {
  form: number;
  start: StartInfo | null;
  initial: SittingView | null;
  /** What the ending needs to know beside the exam: the goal, the weeks left, the plan. */
  student: ExamStudent;
}) {
  const page = initial ? `${initial.sittingId}:${initial.serverNow}` : `start:${form}`;
  // an old module or break: nothing of it is shown until the exam has been read again
  const [old, setOld] = useState(() => !!initial && initial.stage !== "done" && opened.has(page));
  const [view, setView] = useState<SittingView | null>(initial);
  const [busy, setBusy] = useState(false);
  // a save the checks refuse is logged once, not on every tick
  const toldRefused = useRef(false);
  const [error, setError] = useState<string | null>(null);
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
      try {
        const res = await work();
        if (res.ok) {
          if (res.value) setView(res.value);
          setOld(false);
        } else {
          setError(res.error);
          // another exam is running: the student goes back to it, and never has two clocks
          if (res.kind === "running" && res.form) router.replace(examPath(res.form));
        }
      } catch {
        setError("The connection dropped. Your saved answers are safe. Try again.");
      } finally {
        setBusy(false);
      }
    },
    [router]
  );

  // the review of its mistakes opens over the results. However it was left, what is still to fix is counted
  // again; if that cannot be read now, the page stays as it was
  const recount = () => {
    actionExamState({ form }).then(
      (r) => r.ok && r.value && setView(r.value),
      () => undefined
    );
  };
  const { layer, play } = usePlay(undefined, recount);

  const refresh = useCallback(() => void take(() => actionExamState({ form })), [form, take]);

  // the device's clock was set during a module or the break: the server's is read again
  const reread = useCallback(async () => {
    const r = await actionExamState({ form });
    if (r.ok && r.value) setView(r.value);
  }, [form]);

  // read once, as the page opens
  useEffect(() => {
    if (opened.has(page) && initial?.stage !== "done") refresh();
    opened.add(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  if (view?.stage === "module")
    return (
      <>
        {intro}
        <ExamModule
          key={`${view.sittingId}:${view.module.key}`}
          sittingId={view.sittingId}
          module={view.module}
          serverNow={view.serverNow}
          onSave={async (answers) => {
            const res = await actionExamSave({
              sittingId: view.sittingId,
              module: view.module.key,
              answers,
            });
            const outcome = saveOutcome(res);
            // Time ran out on the server: move on with what it kept.
            if (outcome === "late") refresh();
            // thrown, so the module keeps its answers to save again on the next tick
            if (outcome === "retry") throw new Error("Exam answers not saved");
            if (outcome === "invalid" && !toldRefused.current) {
              toldRefused.current = true;
              console.error("[exam] autosave refused by the checks; not sent again:", res);
            }
          }}
          onClockMoved={reread}
          onSubmit={async (answers, timeUp, signal) => {
            const res = await sendSubmit(
              { sittingId: view.sittingId, module: view.module.key, answers, timeUp },
              signal
            );
            if (res.ok) {
              const card = document.querySelector<HTMLElement>("[data-quiz-shell]");
              if (res.value.stage === "done" && card) {
                setLeaving({ card, view: res.value });
                setShards(card);
              } else setView(res.value);
              if (res.value.stage === "module" && res.value.module.key === view.module.key)
                return "open";
            } else {
              const again = await actionExamState({ form }).catch(() => null);
              if (again?.ok && again.value) setView(again.value);
              // thrown while the module is still open, so it keeps its answers and can be sent again
              const now = again?.ok ? again.value : view;
              if (now?.stage === "module" && now.module.key === view.module.key)
                throw new SubmitRefused(res.error);
            }
          }}
        />
      </>
    );

  return (
    <FlowStage back={BACK}>
      {intro}
      {view?.stage === "break" && (
        <ExamBreak
          endsAt={view.endsAt}
          serverNow={view.serverNow}
          busy={busy}
          onResume={() => void take(() => actionExamEndBreak({ sittingId: view.sittingId }))}
          onOver={refresh}
          onClockMoved={reread}
        />
      )}
      {view?.stage === "done" && (
        <ExamEnding
          result={view.result}
          student={student}
          left={view.left}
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
          onStart={() => void take(() => actionExamStart({ form, timeZone: browserZone() }))}
        />
      )}
      {error && view && <p className={`${s.pane} ${s.narrow} ${s.error}`}>{error}</p>}
    </FlowStage>
  );
}
