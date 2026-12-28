"use client";
// The one question screen every quiz uses (spec: docs/superpowers/specs/2026-10-27-quiz-engine-design.md).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { figureLeadsText } from "@/lib/figures/figure-order";
import { sectionStart } from "@/lib/quiz/workspace";
import { showsDots } from "@/lib/quiz/rewards";
import { toOriginal } from "@/lib/quiz/shuffle";
import { track } from "@/lib/analytics/client";
import { speedEndAfterPaint, speedStart } from "@/lib/analytics/speed";
import styles from "./quiz-shell.module.css";
import { AnnotationContext } from "./annotation-context";
import { BottomBar } from "./BottomBar";
import { CalculatorFrame } from "./CalculatorSlot";
import { FigureSlot } from "./FigureSlot";
import { ExitIcon } from "./icons";
import { TEXT_SIZES } from "./MoreMenu";
import { squaresFor } from "./Navigator";
import { PassageBlock } from "./PassageBlock";
import { LeadPane } from "./LeadPane";
import { panePlan } from "./pane-plan";
import { PencilContext } from "./pencil-context";
import { PencilStrip } from "./PencilStrip";
import { isLastQuestion, PrimaryAction } from "./PrimaryAction";
import { HintButton } from "./hints/HintButton";
import { HintCard } from "./hints/HintCard";
import { HintsContext, useHints } from "./hints/use-hints";
import { QuestionArea } from "./QuestionArea";
import { QuestionContent } from "./QuestionContent";
import { QuestionHeader } from "./QuestionHeader";
import { CrossModeContext } from "./cross-mode";
import type { QuizShellProps } from "./quiz-shell-props";
import { CheckPage, ShellDialogs, type ShellDialog } from "./ShellDialogs";
import { ShellSkeleton } from "./ShellSkeleton";
import { ShellTools, useShellTools } from "./ShellTools";
import { Timer } from "./Timer";
import { BarButton, TopBar } from "./TopBar";
import { QuizWorld } from "./QuizWorld";
import { usePinched } from "./use-pinched";
import "./pinched.css";
import { Explanation } from "./Explanation";
import { useAskAbout } from "./explain/ask-state";
import { useWorkCheck } from "./work/work-state";
import { ExplainedProvider, useExplainedQuestion } from "./explain/explained";
import { SendToTutor } from "./SendToTutor";
import { RunProgress } from "./RunProgress";
import { SecondChance } from "./SecondChance";
import { LevelUpCard } from "./LevelUpCard";
import { useQuizLayout, useUnmeasured } from "./use-quiz-layout";
import { useShellMotion } from "./motion";
import { useShellState } from "./use-shell-state";
import { useShortcuts } from "./use-shortcuts";
import { KEYS_SLOT_ID } from "./NumericEntry";
import { useAnswerRecord } from "./use-answer-record";
import { useSecondChance } from "./use-second-chance";
import { useTypedNote } from "./use-typed-note";
import { shownWorkspace, useShuffle } from "./use-shuffle";
import { traceMark, useGuard, type GuardEvent } from "./use-guard";
import { useQuizGuardOff } from "./guard-off";
import {
  useBarHeight,
  useEscape,
  useExplanationTurn,
  useMissHold,
  useNotice,
} from "./use-shell-effects";
import { MathFractions } from "../math-fractions-context";

export type { QuizShellProps } from "./quiz-shell-props";

export function QuizShell(props: QuizShellProps) {
  const { mode, index, attemptKey } = props;
  // With a seed the questions are drawn with their choices shuffled, re-lettered by place, and
  // their reviews to match (use-shuffle.ts). What the shell keeps and hands back stays in each
  // question's own letters.
  const { questions, reviews, mapFor } = useShuffle(
    props.shuffleSeed,
    props.questions,
    props.reviews
  );
  const layout = useQuizLayout();
  const unmeasured = useUnmeasured();
  const q = questions[index];
  const total = props.total ?? questions.length;
  const review = q ? reviews[q.id] : undefined;
  // forward only (the daily challenge): never back, never skipping ahead
  const go = (i: number) => (!props.forwardOnly || i === index + 1) && props.onNavigate(i);
  const shuffled = q ? mapFor(q.id) : null;
  // the explanation, shared by the passage's marks, the choices and the pane, once it may be shown
  const explanation = useExplainedQuestion(q?.id ?? "", q, mode.grading === "end" ? null : review);
  const ask = useAskAbout(q?.id, props.onAsk);
  const locked = mode.grading === "locked" || (mode.grading === "instant" && !!review);
  const s = useShellState({ attemptKey, q, mode, locked, saved: props.saved });
  const work = useWorkCheck({
    questionId: q?.id,
    attemptKey,
    ws: q ? s.workspaces[q.id] : undefined,
    missed: q?.subject === "math" && review?.isCorrect === false,
    host: props.onCheckWork,
  });
  const typed = useTypedNote(q, (q && s.workspaces[q.id]?.answer) || null);
  // the host's promise goes back to the button, which says it is working until the grade is in
  const submit = (id: string, picked: string) =>
    typed.send(id, picked, () => {
      work.remember();
      return props.onSubmit?.(id, picked);
    });
  const [dialog, setDialog] = useState<ShellDialog>(null);
  const [checking, setChecking] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  // A phone's cross-out switch (cross-mode.tsx), off again on each new question.
  const [crossFor, setCrossFor] = useState<string | null>(null);
  const crossMode = useMemo(
    () =>
      layout === "compact" && q && !locked && q.answer_format !== "numeric_entry"
        ? { on: crossFor === q.id, toggle: () => setCrossFor((v) => (v === q.id ? null : q.id)) }
        : null,
    [layout, q, locked, crossFor]
  );
  // The record of how each question is answered (use-answer-record.ts), for the host to save.
  const working = q ? s.workspaces[q.id] : undefined;
  // the order the choices were shown in, in the question's own letters (a tutor can rebuild it)
  const letters = useMemo(
    () =>
      shuffled
        ? [...shuffled.order]
        : q?.answer_format === "multiple_choice"
          ? q.answer_choices.map((c) => c.letter)
          : [],
    [q, shuffled]
  );
  const noteRecord = useAnswerRecord({
    attemptKey,
    mode: mode.grading,
    enabled: !props.loading && mode.grading !== "locked",
    question: q ? { id: q.id, order: letters } : undefined,
    answer: working?.answer ?? null,
    crossedOut: working?.crossedOut ?? [],
    // the bookmark is the student's mark to come back to (founder, 2026-12-18)
    marked: !!(q && s.saved[q.id]),
    calculatorOpen: calcOpen,
    answered: mode.grading === "instant" && !!review,
    onSignals: props.onSignals,
  });
  // Keeping the question from being lifted off the screen (use-guard.ts). A preview or a
  // finished question that is only being looked at is not guarded, nor is an account the server
  // lets off (guard-off.tsx).
  const guardOff = useQuizGuardOff();
  const guarded = !guardOff && !props.loading && mode.grading !== "locked";
  const onGuard = useCallback((event: GuardEvent) => noteRecord({ type: event }), [noteRecord]);
  const masked = useGuard({ enabled: guarded, onEvent: onGuard });
  // pinched bigger: drawn plainer so Safari's memory stays small (pinched.css)
  const pinched = usePinched();
  const mark = useMemo(
    () => (guarded ? traceMark(attemptKey, new Date()) : undefined),
    [guarded, attemptKey]
  );
  // Analytics: which questions were seen (skips and time to first answer, with the answer tables).
  useEffect(() => {
    if (q && !props.loading) {
      track("question_viewed", { questionId: q.id, mode: mode.grading });
      // speed: the quiz's first question, or the next one, is on screen
      speedEndAfterPaint("quiz_start");
      speedEndAfterPaint("next_question");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q?.id, props.loading]);
  // The host's server start time wins; otherwise the first start this session (survives reloads).
  // Nothing is recorded while the host is still loading (its attempt key is not real yet).
  const startedAt = useMemo(
    () => (props.loading ? Date.now() : (props.startedAtMs ?? sectionStart(attemptKey))),
    [attemptKey, props.loading, props.startedAtMs]
  );
  // Restored answers (after a reload) are reported to the host once, so it submits what is shown.
  const reported = useRef<string | null>(null);
  useEffect(() => {
    if (s.loadedFor !== attemptKey || reported.current === attemptKey) return;
    reported.current = attemptKey;
    for (const [id, ws] of Object.entries(s.workspaces))
      if (ws.answer) props.onSelectAnswer?.(id, ws.answer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.loadedFor, attemptKey]);
  const { header, barH } = useBarHeight();
  const lastIndex = useRef(index);
  const direction: 1 | -1 = index >= lastIndex.current ? 1 : -1;
  useEffect(() => {
    lastIndex.current = index;
    setChecking(false);
  }, [index]);
  const instant = mode.grading === "instant";
  // A miss graded in front of the student (not one opened again later) holds Next for three
  // seconds while the button fills, a nudge toward the explanation (founder, 2026-11-17).
  const qid = q?.id;
  const missed = instant && !!review && !review.isCorrect;
  const holding = useMissHold(qid, !!review, missed);
  // The explanation is never under the answers (founder, 2026-11-17). Once a question is graded
  // it has a page of its own: at the right on a wide screen; on a phone or a tablet it comes up
  // from the bottom and the question draws up into the top half, each scrolling on its own. An
  // open calculator slides away first (use-shell-effects.ts).
  const explained = instant && !!review;
  const { reduced } = useShellMotion();
  const asideTurn = useExplanationTurn({
    qid,
    explained,
    calculatorOpen: calcOpen,
    reduced,
    closeCalculator: () => setCalcOpen(false),
  });

  /** A pick comes in as the letter shown; it is kept and handed on as the question's own. */
  const answerWith = (value: string | null) => {
    if (!q || locked) return;
    const own = toOriginal(shuffled, value);
    s.act({ type: "answer", value: own });
    props.onSelectAnswer?.(q.id, own);
  };
  /** Crosses a choice out, or brings it back. Crossing out the one picked clears the answer, for the
   *  host too: what is on screen is what is graded. */
  const cross = (letter: string) => {
    if (!q || locked) return;
    const own = toOriginal(shuffled, letter);
    const now = s.workspaces[q.id];
    s.act({ type: "toggleCross", letter: own });
    if (now?.answer === own && !now.crossedOut.includes(own)) props.onSelectAnswer?.(q.id, null);
  };
  const [saveNotice, setSaveNotice] = useNotice(5000);
  const [toolTip, setHint] = useNotice(3200);
  const chance = useSecondChance({
    q,
    review,
    instant,
    questions,
    rescue: props.rescue,
    rescued: props.rescued,
    onFail: () => setSaveNotice("That did not go through. Try again."),
  });
  const tools = useShellTools({
    s,
    q,
    mode,
    setCalcOpen,
    setDialog,
    setHint,
    setSaveNotice,
    onToggleBookmark: props.onToggleBookmark,
  });
  const { toggleHighlighter, toggleBookmark, togglePencil, openReference } = tools;
  const [moreOpen, setMoreOpen] = useState(false);
  const hints = useHints({
    q,
    mode,
    review,
    opened: props.hintsOpen,
    onHint: props.onHint,
    onFail: () => setSaveNotice("That did not go through. Try again."),
  });
  useEscape({
    active: s.pencilOn || s.highlighterOn || calcOpen,
    calculatorOpen: calcOpen,
    blocked: !!dialog || !!props.asking,
    putAway: () => {
      s.setPencilOn(false);
      s.setHighlighterOn(false);
      setCalcOpen(false);
    },
    closeCalculator: () => setCalcOpen(false),
  });
  const last = index + 1 >= total;
  const goNext = () => {
    if (!last) {
      speedStart("next_question");
      return go(index + 1);
    }
    if (mode.grading === "end") return setChecking(true);
    props.onFinish?.();
  };
  const canNext = !!q && (mode.grading !== "instant" || !!review);
  const exit = () =>
    mode.grading === "end" && props.asking === undefined ? setDialog("exit") : props.onExit?.();

  useShortcuts({
    pick: (letter) => {
      if (q?.answer_format !== "multiple_choice" || checking || locked) return false;
      if (!q.answer_choices.some((c) => c.letter === letter)) return false;
      if (!s.workspaces[q.id]?.crossedOut.includes(toOriginal(shuffled, letter)))
        answerWith(letter);
      return true;
    },
    bookmark: toggleBookmark,
    pencil: togglePencil,
    eraser: () => {
      s.setPencilOn(true);
      s.setTool("eraser");
    },
    undo: s.pencil.undo,
    redo: () => s.act({ type: "redo" }),
    back: () => (checking ? setChecking(false) : index > 0 && go(index - 1)),
    next: () => canNext && !checking && !holding && goNext(),
    highlight: toggleHighlighter,
    calculator: () =>
      document
        .querySelector<HTMLButtonElement>("[data-quiz-shell] [data-calculator-trigger]")
        ?.click(),
    reference: () => q?.subject === "math" && openReference(),
    // the answer the keyboard is on is crossed out, or brought back
    crossOut: () => {
      const el = document.activeElement?.closest<HTMLElement>(
        "[data-quiz-shell] [data-ink-choice], [data-quiz-shell] [data-figure-choice]"
      );
      const letter = el?.dataset.inkChoice ?? el?.dataset.figureChoice;
      if (letter) cross(letter);
    },
    submit: () => {
      if (!q || checking) return;
      const picked = s.workspaces[q.id]?.answer;
      if (mode.grading === "instant" && !review) {
        if (picked) void submit(q.id, picked);
        return;
      }
      if (canNext && !holding) goNext();
    },
    textSize: (step) => {
      const i = TEXT_SIZES.indexOf(s.textSize as (typeof TEXT_SIZES)[number]);
      const nextSize = TEXT_SIZES[Math.min(TEXT_SIZES.length - 1, Math.max(0, i + step))];
      if (nextSize) s.setTextSize(nextSize);
    },
    help: () => setDialog((d) => (d === "shortcuts" ? null : "shortcuts")),
  });

  if (props.loading || !q) return <ShellSkeleton layout={layout} />;
  const ws = s.ws;
  const plan = panePlan(q, layout);
  const answer = ws?.answer ?? null;
  const squares = squaresFor(
    total,
    questions,
    s.workspaces,
    reviews,
    s.saved,
    mode,
    chance.isPutRight
  );
  const math = q.subject === "math";
  // Send to tutor closes the explanation, for a tutored student only (founder, 2026-12-18). Sent,
  // the question is also bookmarked; undone, it stays bookmarked.
  const tutorAsk =
    mode.showTutorFlag && props.onFlagForTutor ? (
      <SendToTutor
        sent={s.saved[q.id] === "tutor_flag"}
        onSend={() => {
          s.setSaved((all) => ({ ...all, [q.id]: "tutor_flag" }));
          void props.onFlagForTutor?.(q.id, "");
        }}
        onUndo={() => {
          s.setSaved((all) => ({ ...all, [q.id]: "bookmark" }));
          void props.onRemoveTutorFlag?.(q.id);
        }}
      />
    ) : null;
  // the run of dots (Endless: hearts, a strip of ten that scrolls, and the run's length)
  const progress =
    props.progress ??
    (instant && (props.endless || showsDots(total)) ? (
      <RunProgress
        questions={questions}
        reviews={reviews}
        index={index}
        total={total}
        endless={props.endless}
        putRight={chance.isPutRight}
        onOpen={() => !props.forwardOnly && setDialog("nav")}
        onGo={go}
      />
    ) : undefined);

  const strip = (
    <PencilStrip
      tool={s.tool}
      pen={s.pen}
      canUndo={!!ws?.undo.length}
      canRedo={!!ws?.redo.length}
      canClear={!!ws?.ink.strokes.length}
      onTool={s.setTool}
      onPen={s.setPen}
      onUndo={s.pencil.undo}
      onRedo={() => s.act({ type: "redo" })}
      onClear={() => ws && s.act({ type: "inkOp", op: { kind: "clear", removed: ws.ink.strokes } })}
    />
  );

  const primary = (
    <PrimaryAction
      checking={checking}
      submitting={props.submitting}
      unit={props.unit}
      grading={mode.grading}
      graded={!!review}
      answer={answer}
      holding={holding}
      last={isLastQuestion(index, total, props.endless)}
      onSubmitSection={() => props.onFinish?.()}
      onSubmit={(picked) => submit(q.id, picked)}
      onNext={goNext}
    />
  );

  const content = checking ? (
    <CheckPage
      squares={squares}
      onJump={(i) => {
        setChecking(false);
        go(i);
      }}
    >
      {props.feedback}
    </CheckPage>
  ) : null;

  return (
    <MathFractions.Provider value={math}>
      <PencilContext.Provider value={s.pencil}>
        <AnnotationContext.Provider value={s.annotations}>
          <CrossModeContext.Provider value={crossMode}>
            <div
              data-quiz-shell
              data-layout={layout}
              data-unmeasured={unmeasured || undefined}
              data-drawing={s.drawing || undefined}
              data-pencil={s.pencilOn || undefined}
              data-highlighter={s.highlighterOn || undefined}
              data-masked={masked || undefined}
              data-calc={calcOpen || undefined}
              data-no-world={props.noWorld || undefined}
              data-pinched={pinched || undefined}
              data-finger-draw={(s.pencilOn && !s.penSeen) || undefined}
              className={`figure-glass ${styles.shell} ${styles[layout]}`}
              style={
                {
                  "--quiz-text-scale": s.textSize / 100,
                  "--quiz-bar-h": `${barH}px`,
                } as React.CSSProperties
              }
            >
              {!props.noWorld && <QuizWorld />}
              {mark && (
                <div
                  className={styles.trace}
                  style={{ backgroundImage: mark }}
                  aria-hidden="true"
                />
              )}
              {/* the bars and the question: a docked calculator moves all of it over as one card */}
              <div className={styles.stage} data-calculator-dock-shift="">
                <div ref={header} className={styles.barGroup}>
                  <TopBar
                    section={props.section}
                    topic={props.topic}
                    exit={
                      props.onExit && (
                        <BarButton
                          icon={<ExitIcon size={18} />}
                          word="Exit"
                          flow="row"
                          data-quiz-exit=""
                          className={styles.exit}
                          disabled={props.exiting}
                          aria-busy={props.exiting || undefined}
                          // Safari does not focus a pressed button, and the window that asks gives
                          // the keyboard back to what had it: Exit, so Enter asks again
                          onClick={(e) => {
                            e.currentTarget.focus({ preventScroll: true });
                            exit();
                          }}
                        />
                      )
                    }
                    centre={
                      mode.clock.kind !== "none" &&
                      !props.hideClock && (
                        <Timer
                          clock={mode.clock}
                          startedAtMs={startedAt}
                          heldAt={props.clockHeldAt}
                          accommodation={props.accommodation}
                          onExpire={() => props.onFinish?.("time")}
                        />
                      )
                    }
                    tools={
                      <>
                        <ShellTools
                          s={s}
                          q={q}
                          mode={mode}
                          math={math}
                          dialog={dialog}
                          bookmarkHere={layout === "wide"}
                          moreOpen={moreOpen}
                          setMoreOpen={setMoreOpen}
                          onShortcuts={() => setDialog("shortcuts")}
                          tools={tools}
                          onReportProblem={props.onReportProblem}
                        />
                      </>
                    }
                  />
                  {s.pencilOn && layout !== "compact" && strip}
                </div>
                <div className={styles.body}>
                  {content ?? (
                    <QuestionArea
                      layout={layout}
                      questionKey={q.id}
                      direction={direction}
                      aside={
                        asideTurn && review ? (
                          <ExplainedProvider value={explanation}>
                            <Explanation
                              q={q}
                              review={review}
                              beside
                              ask={ask}
                              work={work.check}
                              twice={props.missedBefore}
                              after={props.explanationAfter}
                              footer={tutorAsk}
                              action={
                                <SecondChance
                                  state={chance.state}
                                  left={chance.left}
                                  onUse={chance.use}
                                />
                              }
                            />
                          </ExplainedProvider>
                        ) : null
                      }
                      asideTop={explanation?.top}
                      wrap={(c) => (
                        <CalculatorFrame
                          enabled={!!props.hasCalculator && math && mode.grading !== "locked"}
                          attemptKey={attemptKey}
                          questionId={q.id}
                          remember={!!s.saved[q.id]}
                          open={calcOpen}
                          onOpenChange={(open) => {
                            setCalcOpen(open);
                            if (open) {
                              // the calculator has the screen: nothing else is in hand
                              s.setPencilOn(false);
                              s.setHighlighterOn(false);
                              setDialog((d) => (d === "reference" ? null : d));
                            }
                            if (open) track("calculator_opened", q ? { questionId: q.id } : {});
                          }}
                          dockTop={12}
                        >
                          <ExplainedProvider value={explanation}>
                            <HintsContext.Provider value={hints}>{c}</HintsContext.Provider>
                          </ExplainedProvider>
                        </CalculatorFrame>
                      )}
                      passage={
                        plan.kind === "passage" ? (
                          <>
                            {/* stacked on one page (a phone, an iPad upright): the number heads the
                              page, above the passage (founder, 2026-12-20) */}
                            {layout !== "wide" && (
                              <QuestionHeader
                                number={index + 1}
                                generated={props.generated?.[q.id] === true ? q.id : undefined}
                                mode={mode}
                                bookmarked={!!s.saved[q.id]}
                                bookmarkInBar={false}
                                onToggleBookmark={toggleBookmark}
                              />
                            )}
                            {figureLeadsText(q.subject) && <FigureSlot q={q} calculator={false} />}
                            <PassageBlock q={q} />
                            {!figureLeadsText(q.subject) && <FigureSlot q={q} calculator={false} />}
                          </>
                        ) : plan.kind === "lead" ? (
                          <LeadPane q={q} plan={plan} calculator={!!props.hasCalculator} />
                        ) : null
                      }
                      question={
                        <>
                          <QuestionContent
                            q={q}
                            number={index + 1}
                            mode={mode}
                            ws={shownWorkspace(ws, shuffled)}
                            review={review}
                            generated={props.generated?.[q.id] === true}
                            bookmarked={!!s.saved[q.id]}
                            bookmarkInBar={layout === "wide"}
                            headerAbove={plan.kind === "passage" && layout !== "wide"}
                            figureHere={plan.kind === "single"}
                            stemPart={plan.kind === "lead" && plan.text ? "ask" : "all"}
                            hasCalculator={!!props.hasCalculator}
                            pickOffer={s.pickOffer}
                            explanationAside={explained}
                            explanationFooter={tutorAsk}
                            explanationAsk={ask}
                            explanationWork={work.check}
                            hints={hints?.open.length ? <HintCard hints={hints} /> : null}
                            missedBefore={props.missedBefore}
                            explanationAfter={props.explanationAfter}
                            typedNote={typed.note}
                            onTyped={typed.heard}
                            onAnswer={answerWith}
                            onCross={cross}
                            onToggleBookmark={toggleBookmark}
                          />
                          {props.feedback}
                        </>
                      }
                    />
                  )}
                  <div className={styles.barGroup}>
                    {props.levelUp && (
                      <LevelUpCard
                        skill={props.levelUp.skill}
                        before={props.levelUp.before}
                        after={props.levelUp.after}
                        onDone={() => props.onLevelUpDone?.()}
                      />
                    )}
                    {((s.highlighterOn && toolTip) || props.notice) && (
                      <p role="status" className={styles.saveNotice} data-tone="hint">
                        {(s.highlighterOn && toolTip) || props.notice}
                      </p>
                    )}
                    {saveNotice && (
                      <p role="alert" className={styles.saveNotice}>
                        {saveNotice}
                      </p>
                    )}
                    {s.pencilOn && layout === "compact" && strip}
                    {/* a phone's keys for a typed answer are put here, low on the screen */}
                    <div id={KEYS_SLOT_ID} className={styles.keysSlot} />
                    {instant && review && !checking && (
                      // Nothing is shown about an answer but the answer itself (founder, 2026-11-17:
                      // no updates during a quiz). A screen reader is still told.
                      <p
                        key={q.id}
                        role="status"
                        aria-label="Answer result"
                        className={styles.srOnly}
                      >
                        {review.isCorrect ? "Correct." : "Not quite."}
                      </p>
                    )}
                    <BottomBar
                      index={index}
                      total={total}
                      canBack={checking || (index > 0 && !props.forwardOnly)}
                      onBack={() => (checking ? setChecking(false) : go(index - 1))}
                      onOpenNavigator={() => !props.forwardOnly && setDialog("nav")}
                      centre={checking ? <span aria-hidden="true" /> : progress}
                      primary={
                        hints ? (
                          // side by side: the bar spreads what stands on its own (founder, 2026-12-25)
                          <div className={styles.barEnd}>
                            <HintButton key={q.id} hints={hints} />
                            {primary}
                          </div>
                        ) : (
                          primary
                        )
                      }
                    />
                  </div>
                </div>
              </div>

              <ShellDialogs
                dialog={dialog}
                compact={layout === "compact"}
                section={props.section}
                unit={props.unit}
                squares={squares}
                index={index}
                math={math}
                onClose={() => setDialog(null)}
                onJump={(i) => {
                  setDialog(null);
                  go(i);
                }}
                leaving={props.exiting}
                onLeave={() => props.onExit?.()}
              />
              {props.asking}
            </div>
          </CrossModeContext.Provider>
        </AnnotationContext.Provider>
      </PencilContext.Provider>
    </MathFractions.Provider>
  );
}
