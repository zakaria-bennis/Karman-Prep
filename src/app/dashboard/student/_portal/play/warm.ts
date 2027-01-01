"use client";
// The activity a student is likely to open next, made ready before they press it (founder, 2026-12-22: "we
// need to be able to predict that ... so that it's never the case that we encounter the loading screens").
// The page says what is likely (useWarm: the next thing on Today, the skill on screen, the button under the
// pointer); the start is asked for through POST /api/play/start, and the press then takes that same answer.
//
// Nothing is used up by a guess that was wrong: an open run with no answer counts for nothing, the next
// start of the same thing takes it up again, and a time trial's clock waits for Start.
import { useEffect } from "react";
import type { StartAhead } from "@/app/api/play/start/route";
import { dailyMix, forgetDailyMix } from "./dailyMix";
import { runOpened, type Opening, type StartAnswer } from "./openActivity";
import { postStart } from "./postStart";
import { useClerkWho } from "./useClerkWho";
import type { PlayRequest } from "./usePlay";

/** How long one made ready is good for: another tab may have moved it on since. */
const FRESH_MS = 10 * 60_000;
/** Starts are limited to 8 a minute (pace-guard.ts): guesses never take more than half of them. */
const MOST = { count: 4, windowMs: 60_000 };
/** The page's own reads go first. */
const SETTLE_MS = 700;

const held = new Map<string, { at: number; opening: Opening }>();
let asked: number[] = [];

/** What is asked of the server; null for what cannot be made ready (a curated set, picked mistakes, an exam's). */
export function aheadOf(request: PlayRequest): StartAhead | null {
  switch (request.kind) {
    case "set":
      return { kind: "set", skillId: request.skillId, aim: request.aim };
    case "domain":
      return { kind: "domain", domainId: request.domainId };
    case "endless":
    case "trial":
      return { kind: request.kind, scope: request.scope } as StartAhead;
    case "review":
      return request.setId || request.questionIds || request.exam
        ? null
        : {
            kind: "review",
            skillId: request.skillId,
            homeworkId: request.homeworkId,
            classWork: request.classWork,
          };
    default:
      return null;
  }
}
const keyOf = (ahead: StartAhead, who: string | null | undefined) =>
  `${who ?? "-"}|${JSON.stringify(ahead)}`;

/** Makes the request ready, once. Quiet: a guess that fails is asked again by the press itself. */
export function warm(request: PlayRequest, who: string | null | undefined): void {
  if (request.kind === "daily") {
    dailyMix(who).catch(() => undefined);
    return;
  }
  // a tutor's mistake set is chosen when it is started, from the mistakes there are then, and a class's
  // homework made ready would read as started on the teacher's page
  if (request.kind === "domain") return;
  if (request.kind === "review" && (request.homeworkId || request.classWork)) return;
  const ahead = aheadOf(request);
  if (!ahead) return;
  const key = keyOf(ahead, who);
  const now = Date.now();
  const had = held.get(key);
  if (had && now - had.at < FRESH_MS) return;
  asked = asked.filter((at) => now - at < MOST.windowMs);
  if (asked.length >= MOST.count) return;
  asked.push(now);
  const opening = runOpened(postStart(ahead) as Promise<StartAnswer>);
  const mine = { at: now, opening };
  held.set(key, mine);
  const drop = () => held.get(key) === mine && held.delete(key);
  opening.then((r) => "error" in r && drop(), drop);
}

/** The one made ready for this request, handed over once; null when there is none. */
export function takeWarm(request: PlayRequest, who: string | null | undefined): Opening | null {
  const ahead = aheadOf(request);
  if (!ahead) return null;
  const key = keyOf(ahead, who);
  const had = held.get(key);
  held.delete(key);
  return had && Date.now() - had.at < FRESH_MS ? had.opening : null;
}

/** An activity was played: levels and what was seen have moved, so what was made ready is asked again. */
export function forgetWarm(): void {
  held.clear();
  forgetDailyMix();
}
/** Tests only: the count of the last minute too. */
export function resetWarm(): void {
  held.clear();
  asked = [];
}

const saving = () =>
  (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/** Keeps the page's likeliest next activities ready, first ones first. Pass null where there is no student
 *  (the design pages) or nothing they may open. */
export function useWarm(likely: readonly PlayRequest[] | null): (request: PlayRequest) => void {
  const { ready, who } = useClerkWho(!!likely);
  const key = JSON.stringify(likely ?? []);
  useEffect(() => {
    const list = JSON.parse(key) as PlayRequest[];
    if (!ready || !list.length || saving()) return;
    const timer = window.setTimeout(() => list.forEach((r) => warm(r, who)), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [key, ready, who]);
  // the button under the pointer or the finger: a moment earlier than its press
  return (request) => {
    if (likely && ready) warm(request, who);
  };
}
