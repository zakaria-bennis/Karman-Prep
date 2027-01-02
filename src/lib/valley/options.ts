/* What a page tells the valley (engine.ts), and what it is told back. */
import type { Page } from "./village/way";

export interface FlightOptions {
  /** True while nothing may move by itself. */
  still: () => boolean;
  /** True in dark mode. */
  night: () => boolean;
  /** A picture is on the canvas: the first, and the first again after the graphics card gave it back. */
  onReady?: () => void;
  /** The graphics card took the canvas away: nothing is on it until onReady says so again. */
  onLost?: () => void;
  /** A place on the route (0 to 1) to rest at, whatever the scroll: the pages other than home. */
  rest?: number;
  /** The empty place the footer keeps for the word on the lake; its bottom edge is the water. Left out, the page
   *  has no lake. */
  room?: HTMLElement | null;
  /** The page is at our cabin: which one, and whether the camera flies there or is there from the start. */
  visit?: { page: Page; fly: boolean };
  /** The camera is coming in through the window: the words now lie on the room. */
  onInside?: () => void;
  /** The cabin is up (true), or it cannot be shown (false). */
  onCabin?: (drawn: boolean) => void;
  /** The lake is ready to draw (true), or this device cannot draw it (false). */
  onLake?: (drawn: boolean) => void;
  /** The word stands (true), or is no longer up (false). */
  onWord?: (stands: boolean) => void;
  /** How far down to the lake the camera is, 0 to 1, whenever it changes. */
  onDown?: (down: number) => void;
}
