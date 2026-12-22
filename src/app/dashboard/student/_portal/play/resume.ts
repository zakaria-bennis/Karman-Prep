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
// Done, Back) or leaves the page. A reload runs none of those, so the memory survives it. It is
// cleared the moment it is read back to reopen (take), and written again only once the activity is on
// screen, so a reopen that crashes can never repeat on every reload.
import { z } from "zod";
import { scopeSchema, trialScopeSchema } from "@/lib/play/scope-schema";
import type { PlayRequest } from "./usePlay";

const KEY = "karman-play-open";
const VERSION = 2;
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
  /** The device's date then (YYYY-MM-DD): today's challenge and Daily 10 reopen on that day only. */
  day: string;
};

/** The device's own date, as YYYY-MM-DD. */
export const dayOf = (ms: number) => {
  const d = new Date(ms);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

// The whole shape is checked before anything reopens: a request kept by an older version of the
// portal could crash the quiz screen, and a crash there would come back on every reload.
const id = z.string().min(1).max(200);
const localQuestion = z.object({
  text: z.string(),
  passage: z.string().optional(),
  choices: z.array(z.string()).length(4),
  right: z.number().int().min(0).max(3),
  why: z.string(),
  subject: z.enum(["math", "reading", "reading_writing"]).optional(),
});
const requestSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("set"),
    skillId: id,
    skill: z.string(),
    aim: z.enum(["easier", "harder"]).optional(),
  }),
  z.object({ kind: z.literal("daily") }),
  z.object({ kind: z.literal("endless"), scope: scopeSchema }),
  z.object({
    kind: z.literal("review"),
    skillId: id.optional(),
    questionIds: z.array(id).max(200).optional(),
    setId: id.optional(),
  }),
  z.object({ kind: z.literal("trial"), scope: trialScopeSchema }),
  z.object({ kind: z.literal("challenge"), noWorld: z.boolean().optional() }),
  z.object({
    kind: z.literal("strategy"),
    skillId: id,
    skill: z.string(),
    questions: z.array(localQuestion).min(1).max(20),
  }),
]);
const reopenSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("run"), runId: z.string().uuid(), seed: z.string().max(200) }),
  z.object({ kind: z.literal("challenge") }),
  z.object({ kind: z.literal("local"), key: z.string().regex(/^[0-9a-f]{8}$/) }),
]);
const keptSchema = z.object({
  v: z.literal(VERSION),
  who: id,
  request: requestSchema,
  reopen: reopenSchema,
  at: z.number().finite(),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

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
  const kept: Kept = { v: VERSION, who, request, reopen, at: now, day: dayOf(now) };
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

/** The activity this tab had open, if it belongs to `who` and is still worth reopening. Anything
 *  else (another student's, too old, from another day, in a shape this version does not know,
 *  unreadable) is let go. */
export function recall(who: string | null | undefined, now = Date.now()): Kept | null {
  const s = store();
  // nobody known: nothing is decided, nothing let go
  if (!s || !who) return null;
  let raw: unknown = null;
  try {
    const text = s.getItem(KEY);
    if (!text) return null;
    raw = JSON.parse(text);
  } catch {
    raw = null;
  }
  const parsed = keptSchema.safeParse(raw);
  const kept = parsed.success ? (parsed.data as Kept) : null;
  const today = kept?.request.kind === "challenge" || kept?.request.kind === "daily";
  const good =
    !!kept &&
    kept.who === who &&
    now - kept.at >= 0 &&
    now - kept.at < KEEP_MS &&
    // yesterday's challenge or Daily 10 is not today's: the Library opens today's
    (!today || kept.day === dayOf(now));
  if (!good || !kept) {
    forget();
    return null;
  }
  return { ...kept, request: overTheWorld(kept.request) };
}

/** Reads the kept activity back to reopen it, and clears the mark at once (its local answers stay):
 *  it is written again only once the activity is on screen (PlayLayer), so a reopen that crashes
 *  the page lands on the portal on the next load instead of crashing again. */
export function take(who: string | null | undefined, now = Date.now()): Kept | null {
  waiting = false;
  const kept = recall(who, now);
  if (kept) release();
  return kept;
}

/** Puts back an activity taken to reopen, as it was: the server could not be reached, so it is
 *  tried again when the connection comes back (ResumePlay) or on the next load. */
export function putBack(kept: Kept) {
  waiting = true;
  try {
    store()?.setItem(KEY, JSON.stringify(kept));
  } catch {
    /* full storage: not kept */
  }
}

/** An activity was put back on this page and waits for the connection (reset by take). */
let waiting = false;
export const waitingToReopen = () => waiting;

/** Clears the mark only, keeping a local play's answers (it is being reopened). */
function release() {
  try {
    store()?.removeItem(KEY);
  } catch {
    /* nothing kept */
  }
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
  waiting = false;
}
