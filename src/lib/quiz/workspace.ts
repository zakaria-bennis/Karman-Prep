import { forgetOnDevice } from "./kept-on-device";
import { forgetOpenTimes } from "./open-times";
import { addHighlight } from "./annotations/ranges";
import { applyInkOp, invertInkOp } from "./ink/document";
import type { InkDocument, InkOp, InkStroke } from "./ink/types";

export type HighlightColor = 1 | 2 | 3;
export type AnnotationRange = { blockId: string; start: number; end: number };
export type Highlight = {
  id: number;
  range: AnnotationRange;
  color: HighlightColor;
  note?: string;
};

/** Session-only working state for one question (spec: Per-question workspace state). */
export type QuestionWorkspace = {
  answer: string | null;
  crossedOut: string[];
  ink: InkDocument;
  undo: InkOp[];
  redo: InkOp[];
  /** Undone and then written over: gone from redo, and still work the student did (Check my work). */
  undone?: InkStroke[];
  highlights: Highlight[];
};

export type WorkspaceAction =
  | { type: "answer"; value: string | null }
  | { type: "toggleCross"; letter: string }
  | { type: "inkOp"; op: InkOp }
  | { type: "undo" }
  /** Shows a stroke as the student drew it, in place of the shape it was squared up to. */
  | { type: "keepInk"; id: number }
  | { type: "redo" }
  | { type: "addHighlight"; highlight: Highlight }
  | { type: "updateNote"; id: number; note: string }
  | { type: "removeHighlight"; id: number }
  | { type: "recolorHighlight"; id: number; color: HighlightColor };

export function emptyWorkspace(): QuestionWorkspace {
  return {
    answer: null,
    crossedOut: [],
    ink: { strokes: [] },
    undo: [],
    redo: [],
    highlights: [],
  };
}

function reduceOne(ws: QuestionWorkspace, action: WorkspaceAction): QuestionWorkspace {
  switch (action.type) {
    case "answer":
      return { ...ws, answer: action.value };
    case "toggleCross": {
      const on = ws.crossedOut.includes(action.letter);
      return {
        ...ws,
        crossedOut: on
          ? ws.crossedOut.filter((l) => l !== action.letter)
          : [...ws.crossedOut, action.letter],
        answer: !on && ws.answer === action.letter ? null : ws.answer,
      };
    }
    case "inkOp":
    case "undo":
    case "redo":
      return reduceInk(ws, action);
    case "keepInk": {
      const strokes = ws.ink.strokes.map((s) => (s.id === action.id ? { ...s, keep: true } : s));
      return { ...ws, ink: { strokes } };
    }
    case "addHighlight":
      return { ...ws, highlights: addHighlight(ws.highlights, action.highlight) };
    case "updateNote":
      return {
        ...ws,
        highlights: ws.highlights.map((h) =>
          h.id === action.id ? { ...h, note: action.note } : h
        ),
      };
    case "recolorHighlight":
      return {
        ...ws,
        highlights: ws.highlights.map((h) =>
          h.id === action.id ? { ...h, color: action.color } : h
        ),
      };
    case "removeHighlight":
      return { ...ws, highlights: ws.highlights.filter((h) => h.id !== action.id) };
  }
}

/** Undone strokes kept for a question. */
const UNDONE = 200;

function reduceInk(ws: QuestionWorkspace, action: WorkspaceAction): QuestionWorkspace {
  if (action.type === "inkOp") {
    const lost = ws.redo.flatMap((op) => (op.kind === "add" ? [op.stroke] : []));
    return {
      ...ws,
      ink: applyInkOp(ws.ink, action.op),
      undo: [...ws.undo, action.op],
      redo: [],
      ...(lost.length ? { undone: [...(ws.undone ?? []), ...lost].slice(-UNDONE) } : {}),
    };
  }
  if (action.type === "undo") {
    const op = ws.undo.at(-1);
    if (!op) return ws;
    return {
      ...ws,
      ink: applyInkOp(ws.ink, invertInkOp(op)),
      undo: ws.undo.slice(0, -1),
      redo: [...ws.redo, op],
    };
  }
  if (action.type === "redo") {
    const op = ws.redo.at(-1);
    if (!op) return ws;
    return {
      ...ws,
      ink: applyInkOp(ws.ink, op),
      undo: [...ws.undo, op],
      redo: ws.redo.slice(0, -1),
    };
  }
  return ws;
}

export function workspaceReducer(
  state: Record<string, QuestionWorkspace>,
  questionId: string,
  action: WorkspaceAction
): Record<string, QuestionWorkspace> {
  const current = state[questionId] ?? emptyWorkspace();
  const next = reduceOne(current, action);
  return next === current && state[questionId] ? state : { ...state, [questionId]: next };
}

const key = (attemptKey: string) => `karman-quiz-ws:${attemptKey}`;

export function loadWorkspaces(attemptKey: string): Record<string, QuestionWorkspace> {
  try {
    const raw = sessionStorage.getItem(key(attemptKey));
    return raw ? (JSON.parse(raw) as Record<string, QuestionWorkspace>) : {};
  } catch {
    return {};
  }
}

export function saveWorkspaces(attemptKey: string, value: Record<string, QuestionWorkspace>) {
  try {
    sessionStorage.setItem(key(attemptKey), JSON.stringify(value));
  } catch {
    /* The screen keeps working from memory when storage is blocked. */
  }
}

const startKey = (attemptKey: string) => `karman-quiz-start:${attemptKey}`;
const leftKey = (attemptKey: string) => `karman-quiz-left:${attemptKey}`;

/** A clock that counts up is left: it stands still until the student is back (sectionStart). */
export function leaveSection(attemptKey: string, now = Date.now()) {
  try {
    if (sessionStorage.getItem(startKey(attemptKey)))
      sessionStorage.setItem(leftKey(attemptKey), String(now));
  } catch {
    /* Without storage the clock starts again when the screen opens. */
  }
}

/** When this section first started on this device; recorded on first call. Survives a reload, and the time
 *  away from a section that was left (leaveSection) is not counted. */
export function sectionStart(attemptKey: string, now = Date.now()): number {
  try {
    const stored = Number(sessionStorage.getItem(startKey(attemptKey)));
    const left = Number(sessionStorage.getItem(leftKey(attemptKey)));
    if (left > 0) sessionStorage.removeItem(leftKey(attemptKey));
    const start = stored > 0 ? stored + (left > 0 ? Math.max(0, now - left) : 0) : now;
    if (start === stored) return stored;
    sessionStorage.setItem(startKey(attemptKey), String(start));
    return start;
  } catch {
    /* Without storage the clock starts when the screen opens. */
  }
  return now;
}

/** Whether this section was begun in this tab. Starts nothing. */
export function sectionBegun(attemptKey: string): boolean {
  try {
    return Number(sessionStorage.getItem(startKey(attemptKey))) > 0;
  } catch {
    return false;
  }
}

/** Moves the section's start on by a wait that was not the student's, and returns it. */
export function moveSectionStart(attemptKey: string, ms: number): number {
  const start = sectionStart(attemptKey) + ms;
  try {
    sessionStorage.setItem(startKey(attemptKey), String(start));
  } catch {
    /* Without storage the screen still has it from the host. */
  }
  return start;
}

const atKey = (attemptKey: string) => `karman-quiz-at:${attemptKey}`;

/** The question a free-moving section (a time trial) was on in this tab, so a reload reopens there
 *  and not on question 1. `fresh` when nothing is kept or it is out of range: another device, say. */
export function keptIndex(attemptKey: string, count: number, fresh = 0): number {
  try {
    const kept = sessionStorage.getItem(atKey(attemptKey));
    const at = Number(kept);
    return kept !== null && Number.isInteger(at) && at >= 0 && at < count ? at : fresh;
  } catch {
    return fresh;
  }
}

export function keepIndex(attemptKey: string, index: number) {
  try {
    sessionStorage.setItem(atKey(attemptKey), String(index));
  } catch {
    /* Without storage a reload opens on question 1. */
  }
}

const feedbackKey = (attemptKey: string) => `karman-quiz-feedback:${attemptKey}`;

/** The question whose feedback was on screen in this tab (answered, Next not pressed yet), so a
 *  reload reopens on it with its explanation rather than past it. Null when none. */
export function keptFeedback(attemptKey: string): string | null {
  try {
    return sessionStorage.getItem(feedbackKey(attemptKey));
  } catch {
    return null;
  }
}

export function keepFeedback(attemptKey: string, questionId: string | null) {
  try {
    if (questionId) sessionStorage.setItem(feedbackKey(attemptKey), questionId);
    else sessionStorage.removeItem(feedbackKey(attemptKey));
  } catch {
    /* Without storage a reload opens on the next question. */
  }
}

export function clearWorkspaces(attemptKey: string) {
  forgetOnDevice(attemptKey);
  try {
    sessionStorage.removeItem(feedbackKey(attemptKey));
    sessionStorage.removeItem(atKey(attemptKey));
    sessionStorage.removeItem(startKey(attemptKey));
    sessionStorage.removeItem(leftKey(attemptKey));
    sessionStorage.removeItem(key(attemptKey));
    forgetOpenTimes(attemptKey);
  } catch {
    /* Nothing stored. */
  }
}
