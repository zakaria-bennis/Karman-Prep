// One finger at a time for the portal's drags: the phone bar's lens (useBar.ts) and the Library's
// split sky (seamDrag.ts). Both surfaces let a pinch through (touch-action: pan-y pinch-zoom), so a
// second finger lands on them and the browser then takes the gesture over with pointercancel. Neither
// may count as a drag let go: a student pinching to read must never switch a tab or open a section
// (review of PR 389, 2026-12-04).

/** What a pointer event brings that a press needs. */
export interface PointerLike {
  pointerId: number;
  isPrimary: boolean;
  clientX: number;
  clientY: number;
  timeStamp: number;
  /** "mouse", "touch" or "pen"; absent in older tests. */
  pointerType?: string;
  /** The buttons held during the event (0: none). */
  buttons?: number;
}

/** A mouse moving with no button held: its press was let go somewhere this element never heard
 *  about, so the press is over (fourth review of PR 389). Touch and pen report no buttons on some
 *  browsers, so only a mouse counts. */
export function letGoUnseen(e: PointerLike) {
  return e.pointerType === "mouse" && e.buttons === 0;
}

export interface Press {
  id: number;
  x: number;
  y: number;
  t: number;
  /** It has moved past the first 10 px, so it is a drag. */
  moved: boolean;
  /** A second finger came down during it: it can no longer act. */
  spoiled: boolean;
}

/** A finger comes down. Only a first finger starts a press; any other spoils the press under way.
 *  A first finger (or the same pointer) arriving while a press is still held means that press was
 *  never ended: a mouse let go outside the element sends no pointerup there. It is dropped and a
 *  new press starts, so one lost release never jams the drag (third review of PR 389). The caller
 *  sees a different press come back and puts back whatever the old one had moved. */
export function pressDown(p: Press | null, e: PointerLike): Press | null {
  if (p && !e.isPrimary && e.pointerId !== p.id) {
    p.spoiled = true;
    return p;
  }
  if (!e.isPrimary) return null;
  return {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    t: e.timeStamp,
    moved: false,
    spoiled: false,
  };
}

/** True when the event is the press's own finger and the press still counts. */
export function ownFinger(p: Press | null, e: PointerLike): p is Press {
  return p !== null && !p.spoiled && e.pointerId === p.id;
}

/** How a press ends when a finger lifts (`cancelled` false) or the browser takes over (true).
 *  `over`: the press is finished. `act`: "drop" lets the drag go where it was carried, "back" puts
 *  back whatever it moved without acting, null nothing to do. */
export function pressEnd(
  p: Press | null,
  e: PointerLike,
  cancelled: boolean
): { over: boolean; act: "drop" | "back" | null } {
  if (!p) return { over: true, act: null };
  // another finger lifting: the press goes on, still spoiled
  if (!cancelled && e.pointerId !== p.id) return { over: false, act: null };
  if (!p.moved) return { over: true, act: null };
  return { over: true, act: cancelled || p.spoiled ? "back" : "drop" };
}
