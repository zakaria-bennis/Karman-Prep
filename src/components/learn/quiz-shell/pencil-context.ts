"use client";
import { createContext, useContext, type MutableRefObject } from "react";
import type { InkDocument, InkLook, InkOp, PenIndex } from "@/lib/quiz/ink/types";
import type { RoutingState } from "@/lib/quiz/ink/routing";

export type PencilTool = "pen" | "eraser";

export type PencilContextValue = {
  pencilOn: boolean;
  tool: PencilTool;
  pen: PenIndex;
  /** Session-wide routing memory: pen seen, active pen. */
  routing: MutableRefObject<RoutingState>;
  /** The current question's ink. */
  ink: InkDocument;
  apply(op: InkOp): void;
  /** How the writing is shown. */
  look: InkLook;
  /** For each pane, the strokes now shown as something the student did not draw (a neat letter, a
   *  squared-up shape), each with the strokes it changed with. */
  replaced: MutableRefObject<Record<string, ReadonlyMap<number, number[]>>>;
  /** Takes back the last stroke, erasing or clearing. The first Undo of a replaced letter or shape
   *  gives back what the student drew; the next takes that away. */
  undo(): void;
  /** Called when a finished stroke circles a choice's letter. */
  offerPick(letter: string): void;
  allowPick: boolean;
  setDrawing(drawing: boolean): void;
};

export const PencilContext = createContext<PencilContextValue | null>(null);
export const usePencil = () => useContext(PencilContext);
