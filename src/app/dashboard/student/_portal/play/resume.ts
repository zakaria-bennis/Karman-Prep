// The activity open in this tab, kept so a reload brings the student back into it (founder's
// recording, 2026-12-08: Safari killed the tab a second after a pinch and reloaded the portal, and the
// quiz, the picked answer and the place were gone). A quiz is a layer with no address of its own, so
// nothing else reopens it.
//
// Kept in the tab's own storage (sessionStorage), which Safari keeps when it kills and reloads a tab's
// page. What is kept is only what reopens the activity: who it belongs to, what was asked, and for a
// run the server keeps, its id. The server stays the truth for a run (actionResumeRun: its questions,
// answers and finish); the quiz screen keeps each question's working state (the picked answer, crossed
// out choices, the review mark) and its clock under the run's own key (src/lib/quiz/workspace.ts).
//
// Remembered when the activity is on screen; forgotten when it reaches its ending, is closed (Exit,
// Done, Back) or leaves the page. A reload runs none of those, so the memory survives it.
import type { PlayRequest } from "./usePlay";

const KEY = "karman-play-open";
const VERSION = 1;
/** Older than this, a kept activity is let go: a tab can stay open for weeks. */
export const KEEP_MS = 12 * 60 * 60 * 1000;

/** How the activity reopens. */
export type Reopen =
  /** A run the server keeps (a skill set, the Daily 10, endless, a review, a time trial). */
  | { kind: "run"; runId: string; seed: string }
  /** Today's challenge: asked for again; the server knows which of its two are answered. */
  | { kind: "challenge" }
  /** Played in the browser only (a lesson's strategy quiz): its questions are in the request, and
   *  its answers and place are kept under `key` (localPlayState below). */
  | { kind: "local"; key: string };

export type Kept = {
  v: number;
  /** The signed-in student's id (the portal's `viewer`) the activity belongs to. */
  who: string;
  request: PlayRequest;
  reopen: Reopen;
  /** When it was last remembered (ms). */
  at: number;
};

function store(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null; // storage blocked: nothing is kept, a reload lands on the page as before
  }
}

/** Keeps the activity on screen. A made-up play (no student) is never kept. */
export function remember(who: string, request: PlayRequest, reopen: Reopen, now = Date.now()) {
  if (!who || request.kind === "demo") return;
  const kept: Kept = { v: VERSION, who, request, reopen, at: now };
  try {
    store()?.setItem(KEY, JSON.stringify(kept));
  } catch {
    /* full storage: this activity is not kept */
  }
}

/** Lets the activity go (ended, closed, or left). Its local answers go with it. */
export function forget() {
  const s = store();
  if (!s) return;
  try {
    const raw = s.getItem(KEY);
    const kept = raw ? (JSON.parse(raw) as Partial<Kept>) : null;
    if (kept?.reopen?.kind === "local") s.removeItem(LOCAL + kept.reopen.key);
  } catch {
    /* unreadable: removed below */
  }
  try {
    s.removeItem(KEY);
  } catch {
    /* nothing kept */
  }
}

const isReopen = (r: unknown): r is Reopen => {
  if (!r || typeof r !== "object") return false;
  const o = r as Record<string, unknown>;
  if (o.kind === "run") return typeof o.runId === "string" && typeof o.seed === "string";
  if (o.kind === "local") return typeof o.key === "string";
  return o.kind === "challenge";
};

/** The activity this tab had open, if it belongs to `who` and is still worth reopening. Anything
 *  else (another student's, too old, unreadable) is let go. */
export function recall(who: string | null | undefined, now = Date.now()): Kept | null {
  const s = store();
  // nobody known: nothing is decided, nothing let go
  if (!s || !who) return null;
  let kept: Kept | null = null;
  try {
    const raw = s.getItem(KEY);
    if (!raw) return null;
    kept = JSON.parse(raw) as Kept;
  } catch {
    kept = null;
  }
  const good =
    !!kept &&
    kept.v === VERSION &&
    kept.who === who &&
    typeof kept.at === "number" &&
    now - kept.at >= 0 &&
    now - kept.at < KEEP_MS &&
    !!kept.request &&
    typeof kept.request.kind === "string" &&
    kept.request.kind !== "demo" &&
    isReopen(kept.reopen);
  if (!good || !kept) {
    forget();
    return null;
  }
  return { ...kept, request: overTheWorld(kept.request) };
}

/** A reopened activity always has the moving landscape behind it. The Homework card's challenge
 *  plays see-through (`noWorld`) over the card's own city, which a reload does not bring back: kept
 *  see-through, whatever page lies under the layer would show behind the question (founder,
 *  2026-12-08: never a page behind a quiz). */
function overTheWorld(request: PlayRequest): PlayRequest {
  if (request.kind === "challenge" && request.noWorld) return { kind: "challenge" };
  return request;
}

const LOCAL = "karman-play-local:";

/** A local play's answers (each question's letter, by question id) and the question on screen. */
export type LocalState = { answers: Record<string, string>; index: number };

export function loadLocal(key: string): LocalState {
  try {
    const raw = store()?.getItem(LOCAL + key);
    const kept = raw ? (JSON.parse(raw) as LocalState) : null;
    if (kept && typeof kept.index === "number" && kept.answers && typeof kept.answers === "object")
      return kept;
  } catch {
    /* unreadable: starts again */
  }
  return { answers: {}, index: 0 };
}

export function saveLocal(key: string, state: LocalState) {
  try {
    store()?.setItem(LOCAL + key, JSON.stringify(state));
  } catch {
    /* full storage: kept for this page only */
  }
}

/** Only the first look at the portal after a load reopens anything: a page that lives on (a tab
 *  change, a refresh of its data) never pulls the student back in. */
let lookedOnPage = false;

/** Whether this is the page's first look (true once). */
export function firstLook(): boolean {
  if (lookedOnPage) return false;
  lookedOnPage = true;
  return true;
}

/** Forget the first look (tests). */
export function resetFirstLook() {
  lookedOnPage = false;
}
