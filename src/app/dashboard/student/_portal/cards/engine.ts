// The 3D cards' engine, fetched from public/skill-cards only when cards are first shown in 3D. It is built from
// scripts/art/skill-cards (`npm run cards:build`), outside the app's own bundle: with its worker it draws every card.
import { CARD_FILES } from "./card";

/** Where a card is on the canvas, in its pixels: its middle from the top left, and its height. */
export interface Pose {
  x: number;
  y: number;
  h: number;
  yaw: number;
  pitch: number;
  /** 1 is fully lit. */
  dim?: number;
}

/** One card's change of level, or a level put at risk or saved, and the one it follows on the screen. */
export interface Change {
  id: string;
  from: number;
  to: number;
  /** With `from` and `to` the same: the level is at risk now, or safe again. */
  risk?: "at" | "saved";
  before?: Omit<Change, "before">;
}

export interface CardEngine {
  /** Seconds until a change has landed, and until it is over. */
  beats: Record<"up" | "down" | "risk" | "saved", { land: number; over: number }>;
  begin(width: number, height: number): void;
  want(id: string, level: number, full?: boolean, front?: boolean): Promise<boolean>;
  forget(): void;
  card(id: string, level: number, pose: Pose, time: number): void;
  prepareChange(id: string, from: number, to: number, full?: boolean): Promise<boolean>;
  /** How far from the top the skill's name ends, in the canvas's pixels, with `under` of them kept free below it for a
   *  sentence. An engine a browser kept from before December 28, 2026 does not have it. */
  nameFoot?(id: string, width: number, height: number, under: number): number;
  change(change: Change, t: number, width: number, height: number, under?: number): boolean;
  dispose(): void;
}

type Options = { base: string; keep?: number; onReady?: () => void };
type Module = { createCards(canvas: HTMLCanvasElement, options: Options): CardEngine };

let loading: Promise<Module> | null = null;

/** A new engine on this canvas. Throws where the browser has no WebGL 2 (the 2D cards show instead). */
export async function createCards(
  canvas: HTMLCanvasElement,
  options: Omit<Options, "base"> = {}
): Promise<CardEngine> {
  const url = `${CARD_FILES}engine.js`;
  loading ??= import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url) as Promise<Module>;
  try {
    return (await loading).createCards(canvas, { base: CARD_FILES, ...options });
  } catch (e) {
    loading = null;
    throw e;
  }
}
