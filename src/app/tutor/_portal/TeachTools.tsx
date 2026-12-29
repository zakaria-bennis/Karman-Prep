"use client";

// The quiz's own tools on a question the two of them work through (founder, 2026-12-29): the calculator (Math
// only), the highlighter and the pencil, with the quiz's drawings, words and rules. One at a time; Esc or the
// same button puts it away. What is drawn, highlighted, picked and crossed out stays with its question for as
// long as this tab is open, and only on this screen: the student's own quiz is never touched.
import { useMemo, useState } from "react";
import { CalculatorBeside } from "@/app/dashboard/student/_portal/CalculatorBeside";
import type { Asked } from "@/app/dashboard/student/_portal/mistakeLogData";
import { makeQuestionKey } from "@/components/calculator/question-key";
import { HighlightIcon, PenIcon } from "@/components/learn/quiz-shell/icons";
import { PencilStrip } from "@/components/learn/quiz-shell/PencilStrip";
import quiz from "@/components/learn/quiz-shell/quiz-shell.module.css";
import { useShellTools } from "@/components/learn/quiz-shell/ShellTools";
import { BarButton } from "@/components/learn/quiz-shell/TopBar";
import { useQuizLayout } from "@/components/learn/quiz-shell/use-quiz-layout";
import { useEscape, useNotice } from "@/components/learn/quiz-shell/use-shell-effects";
import { useShellState } from "@/components/learn/quiz-shell/use-shell-state";
import { useShortcuts } from "@/components/learn/quiz-shell/use-shortcuts";
import { modeFor } from "@/lib/quiz/mode";
import { quizQuestionOf } from "./quizQuestionOf";
import s from "./session.module.css";

const MODE = modeFor("skill", { hasTutor: false });

export type TeachTools = ReturnType<typeof useTeachTools>;

/** `sitting` names what is being gone through: one student's booking, or their review. */
export function useTeachTools(asked: Asked | undefined, sitting: string, shown: boolean) {
  const q = useMemo(() => asked && quizQuestionOf(asked), [asked]);
  const state = useShellState({ attemptKey: sitting, q, mode: MODE, locked: shown });
  /** The question the calculator is open on: another question starts with it closed. */
  const [calcFor, setCalcFor] = useState<string | null>(null);
  const calcOpen = !!q && calcFor === q.id;
  const setCalcOpen = (open: boolean) => setCalcFor(open && q ? q.id : null);
  const [hint, setHint] = useNotice(3200);
  const tools = useShellTools({
    s: state,
    q,
    mode: MODE,
    setCalcOpen,
    setDialog: () => {},
    setHint,
    setSaveNotice: () => {},
  });
  const openCalculator = (open: boolean) => {
    setCalcOpen(open);
    if (!open) return;
    state.setPencilOn(false);
    state.setHighlighterOn(false);
  };
  useEscape({
    active: state.pencilOn || state.highlighterOn || calcOpen,
    calculatorOpen: calcOpen,
    blocked: false,
    putAway: () => {
      state.setPencilOn(false);
      state.setHighlighterOn(false);
      setCalcOpen(false);
    },
    closeCalculator: () => setCalcOpen(false),
  });
  useShortcuts({
    pencil: tools.togglePencil,
    eraser: () => {
      setCalcOpen(false);
      state.setPencilOn(true);
      state.setTool("eraser");
    },
    highlight: tools.toggleHighlighter,
    undo: state.pencil.undo,
    redo: () => state.act({ type: "redo" }),
  });
  return {
    state,
    q,
    calcOpen,
    openCalculator,
    hint: state.highlighterOn ? hint : null,
    toggleHighlighter: tools.toggleHighlighter,
    togglePencil: tools.togglePencil,
    sitting,
    layout: useQuizLayout(),
  };
}

/** The three buttons, in the quiz's order. */
export function ToolButtons({
  tools,
  place,
}: {
  tools: TeachTools;
  /** The list of mistakes: a wide screen's calculator takes its place, beside the question. */
  place: HTMLElement | null;
}) {
  const { state, q, layout } = tools;
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  if (!q) return null;
  return (
    <div className={`${quiz.shell} ${quiz[layout]} ${s.toolbar}`} role="toolbar" aria-label="Tools">
      <div className={quiz.tools}>
        {q.subject === "math" && <span ref={setSlot} className={quiz.slot} />}
        <BarButton
          icon={<HighlightIcon />}
          word="Highlight"
          hover="draw"
          aria-pressed={state.highlighterOn}
          active={state.highlighterOn}
          // Keeps the selection: pressing a button would otherwise clear it first.
          onPointerDown={(e) => e.preventDefault()}
          onClick={tools.toggleHighlighter}
        />
        <BarButton
          icon={
            <PenIcon state={state.pencilOn ? "on" : "off"} tip={`var(--quiz-pen-${state.pen})`} />
          }
          word="Pencil"
          hover="draw"
          aria-pressed={state.pencilOn}
          active={state.pencilOn}
          onClick={tools.togglePencil}
        />
      </div>
      {slot && q.subject === "math" && (
        <CalculatorBeside
          questionKey={makeQuestionKey(tools.sitting, q.id)}
          open={tools.calcOpen}
          onOpenChange={tools.openCalculator}
          slot={slot}
          place={place}
        />
      )}
    </div>
  );
}

/** What the tool in hand needs: the pencil's own tray (pen or eraser, the five inks, undo and redo), or, for a
 *  moment on a phone or a tablet, how the highlighter works (a wide screen says it in the bar). */
export function ToolTray({ tools: { state, layout, hint } }: { tools: TeachTools }) {
  if (hint && layout !== "wide")
    return (
      <p role="status" className={`${quiz.shell} ${quiz.glass} ${s.hint}`}>
        {hint}
      </p>
    );
  if (!state.pencilOn) return null;
  const { ws } = state;
  return (
    <div className={`${quiz.shell} ${quiz[layout]} ${s.tray}`} data-layout={layout}>
      <PencilStrip
        tool={state.tool}
        pen={state.pen}
        canUndo={!!ws?.undo.length}
        canRedo={!!ws?.redo.length}
        canClear={!!ws?.ink.strokes.length}
        onTool={state.setTool}
        onPen={state.setPen}
        onUndo={state.pencil.undo}
        onRedo={() => state.act({ type: "redo" })}
        onClear={() =>
          ws && state.act({ type: "inkOp", op: { kind: "clear", removed: ws.ink.strokes } })
        }
      />
    </div>
  );
}
