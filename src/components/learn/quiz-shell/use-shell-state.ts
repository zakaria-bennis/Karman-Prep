"use client";
// Everything the shell remembers during one section: workspaces, pencil, highlights, markers.
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { RoutingState } from "@/lib/quiz/ink/routing";
import type { PenIndex } from "@/lib/quiz/ink/types";
import type { QuizMode } from "@/lib/quiz/mode";
import {
  loadWorkspaces,
  saveWorkspaces,
  workspaceReducer,
  type QuestionWorkspace,
  type WorkspaceAction,
  type HighlightColor,
} from "@/lib/quiz/workspace";
import type { StudentQuizQuestion } from "@/types/quiz";
import type { AnnotationContextValue } from "./annotation-context";
import type { PencilContextValue, PencilTool } from "./pencil-context";
import type { QuizShellProps } from "./quiz-shell-props";
import { TEXT_SIZES } from "./MoreMenu";

/** loadedFor: the attempt whose saved work has been read; nothing is saved before that. */
type State = { workspaces: Record<string, QuestionWorkspace>; loadedFor: string | null };
type Act =
  | { answers: Readonly<Record<string, string | null>> }
  | { questionId: string; action: WorkspaceAction }
  | { load: State["workspaces"]; key: string };
function reduce(state: State, act: Act): State {
  if ("load" in act) return { workspaces: act.load, loadedFor: act.key };
  if ("answers" in act) {
    const changed = Object.entries(act.answers).filter(
      ([id, answer]) => (state.workspaces[id]?.answer ?? null) !== answer
    );
    if (!changed.length) return state;
    const workspaces = changed.reduce(
      (all, [id, value]) => workspaceReducer(all, id, { type: "answer", value }),
      state.workspaces
    );
    return { ...state, workspaces };
  }
  return { ...state, workspaces: workspaceReducer(state.workspaces, act.questionId, act.action) };
}

const SIZE_KEY = "karman-quiz-text-size";
function readSize(): number {
  try {
    const n = Number(localStorage.getItem(SIZE_KEY));
    return (TEXT_SIZES as readonly number[]).includes(n) ? n : 100;
  } catch {
    return 100;
  }
}

export function useShellState(
  {
    attemptKey,
    q,
    mode,
    locked,
  }: {
    attemptKey: string;
    q: StudentQuizQuestion | undefined;
    mode: QuizMode;
    locked: boolean;
  },
  { saved: initialSaved, answers }: Pick<QuizShellProps, "saved" | "answers"> = {}
) {
  const [state, dispatch] = useReducer(reduce, { workspaces: {}, loadedFor: null });
  const [saved, setSaved] = useState(initialSaved ?? {});
  const [pencilOn, setPencilOnState] = useState(false);
  const [highlighterOn, setHighlighterOnState] = useState(false);
  /* One tool at a time: turning one on turns the other off (founder, 2026-11-08). */
  const setPencilOn = (on: boolean) => {
    setPencilOnState(on);
    if (on) setHighlighterOnState(false);
  };
  const setHighlighterOn = (on: boolean) => {
    setHighlighterOnState(on);
    if (on) setPencilOnState(false);
  };
  const colorTurn = useRef(0);
  const [tool, setTool] = useState<PencilTool>("pen");
  const [pen, setPen] = useState<PenIndex>(1);
  const [drawing, setDrawing] = useState(false);
  const [penSeen, setPenSeen] = useState(false);
  const [pickOffer, setPickOffer] = useState<string | null>(null);
  const [textSize, setTextSizeState] = useState(100);
  const routing = useRef<RoutingState>({
    pencilOn: false,
    penSeen: false,
    activePenId: null,
    screenReaderTouch: false,
  });
  routing.current = { ...routing.current, pencilOn, highlighting: highlighterOn && !pencilOn };
  const highlightSerial = useRef(0);

  useEffect(() => dispatch({ load: loadWorkspaces(attemptKey), key: attemptKey }), [attemptKey]);
  // Saved markers can arrive after the first render (loaded by the host).
  useEffect(() => {
    if (initialSaved) setSaved((now) => ({ ...initialSaved, ...now }));
  }, [initialSaved]);
  useEffect(() => {
    if (state.loadedFor === attemptKey) saveWorkspaces(attemptKey, state.workspaces);
  }, [attemptKey, state.workspaces, state.loadedFor]);
  // the same questions answered on another device meanwhile (ExamModule.tsx)
  useEffect(() => {
    if (answers) dispatch({ answers });
  }, [answers]);
  useEffect(() => setTextSizeState(readSize()), []);
  useEffect(() => setPickOffer(null), [q?.id]);

  const ws = q ? state.workspaces[q.id] : undefined;
  const act = (action: WorkspaceAction) => q && dispatch({ questionId: q.id, action });

  useEffect(() => {
    if (!pickOffer) return;
    const t = setTimeout(() => setPickOffer(null), 4000);
    return () => clearTimeout(t);
  }, [pickOffer, ws?.ink]);

  /** The first Undo of a squared-up shape gives back what was drawn; the next takes that away. */
  const undoInk = () => {
    const last = ws?.undo.at(-1);
    const drawn =
      last?.kind === "add" ? ws?.ink.strokes.find((s) => s.id === last.stroke.id) : undefined;
    act(drawn?.shape && !drawn.keep ? { type: "keepInk", id: drawn.id } : { type: "undo" });
  };

  const pencil = useMemo<PencilContextValue>(
    () => ({
      pencilOn,
      tool,
      pen,
      routing,
      ink: ws?.ink ?? { strokes: [] },
      apply: (op) => q && dispatch({ questionId: q.id, action: { type: "inkOp", op } }),
      undo: undoInk,
      offerPick: setPickOffer,
      allowPick: !locked && q?.answer_format === "multiple_choice",
      setDrawing: (d) => {
        setDrawing(d);
        setPenSeen(routing.current.penSeen);
      },
    }),
    [pencilOn, tool, pen, ws?.ink, ws?.undo, q, locked] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const annotations = useMemo<AnnotationContextValue>(
    () => ({
      enabled: !pencilOn,
      highlighting: highlighterOn && !pencilOn,
      nextColor: () => {
        const c = ((colorTurn.current % 3) + 1) as HighlightColor;
        colorTurn.current++;
        return c;
      },
      highlights: ws?.highlights ?? [],
      add: (range, color) => {
        const id = Math.max(highlightSerial.current, Date.now()) + 1;
        highlightSerial.current = id;
        if (q)
          dispatch({
            questionId: q.id,
            action: { type: "addHighlight", highlight: { id, range, color } },
          });
        return id;
      },
      recolor: (id, color) =>
        q && dispatch({ questionId: q.id, action: { type: "recolorHighlight", id, color } }),
      note: (id, note) =>
        q && dispatch({ questionId: q.id, action: { type: "updateNote", id, note } }),
      remove: (id) => q && dispatch({ questionId: q.id, action: { type: "removeHighlight", id } }),
    }),
    [pencilOn, highlighterOn, ws?.highlights, q]
  );

  return {
    workspaces: state.workspaces,
    loadedFor: state.loadedFor,
    ws,
    act,
    saved,
    setSaved,
    pencilOn,
    setPencilOn,
    highlighterOn,
    setHighlighterOn,
    tool,
    setTool,
    pen,
    setPen,
    drawing,
    penSeen,
    pickOffer,
    pencil,
    routing,
    annotations,
    textSize,
    setTextSize(size: number) {
      setTextSizeState(size);
      try {
        localStorage.setItem(SIZE_KEY, String(size));
      } catch {
        /* A per-device convenience only. */
      }
    },
    canBookmark: mode.canBookmark,
  };
}
