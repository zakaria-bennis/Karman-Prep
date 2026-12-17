/** Who may draw (spec: Pencil, Input routing). */
export type PointerKind = "pen" | "touch" | "mouse";
export type RoutingState = {
  pencilOn: boolean;
  /** The highlighter is on: a pen selects words to highlight, as a finger or a mouse does. */
  highlighting?: boolean;
  /** Set once any pen has touched the screen this session; fingers never draw after that. */
  penSeen: boolean;
  activePenId: number | null;
  screenReaderTouch: boolean;
};
export type PointerSample = {
  kind: PointerKind;
  id: number;
  width: number;
  height: number;
  touchCount: number;
};

export const TAP_MAX_MS = 250;
export const TAP_MAX_MOVE_PX = 6;
/** A contact wider or taller than this is a palm, not a finger. iPhone Safari reports a finger as
 *  twice UIKit's touch radius (WebKit: PointerEvent width = 2 * radiusX), in steps of about 10 px:
 *  a light touch is about 42 px and a firm one about 63 px, so a finger must pass well above that.
 *  A palm reads several hundred. (It was 40, which turned most iPhone fingers away: founder,
 *  2026-12-10, "touch when writing on mobile sometimes just doesn't register".) */
export const PALM_MIN_CONTACT_PX = 100;

export function route(state: RoutingState, p: PointerSample): "draw" | "native" {
  if (p.kind === "pen") return state.highlighting ? "native" : "draw";
  if (!state.pencilOn) return "native";
  if (p.kind === "mouse") return "draw";
  if (state.penSeen || state.activePenId !== null || state.screenReaderTouch) return "native";
  if (p.touchCount !== 1) return "native";
  if (p.width > PALM_MIN_CONTACT_PX || p.height > PALM_MIN_CONTACT_PX) return "native";
  return "draw";
}

export function nextRoutingState(state: RoutingState, p: PointerSample): RoutingState {
  return p.kind === "pen" && !state.penSeen ? { ...state, penSeen: true } : state;
}

/** Tells a tap (activates the control underneath) from a stroke (ink). */
export class TapClassifier {
  private x = 0;
  private y = 0;
  private t = 0;
  private travelled = false;
  down(x: number, y: number, t: number) {
    this.x = x;
    this.y = y;
    this.t = t;
    this.travelled = false;
  }
  move(x: number, y: number): "pending" | "stroke" {
    if (Math.hypot(x - this.x, y - this.y) >= TAP_MAX_MOVE_PX) this.travelled = true;
    return this.travelled ? "stroke" : "pending";
  }
  up(t: number): "tap" | "stroke" {
    return !this.travelled && t - this.t <= TAP_MAX_MS ? "tap" : "stroke";
  }
  /** Whether the pointer has gone far enough to be drawing, whatever the time. */
  get moved(): boolean {
    return this.travelled;
  }
}
