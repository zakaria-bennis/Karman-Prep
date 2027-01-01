"use client";

// The one screen between making the account and the level check (founder, 2026-12-22: "the next steps would
// be very simple, just starting your placement exam"). It comes in where the account step was, in the same
// frame, with no page loaded in between; while it is read, the account is finished and the level check is
// made ready (components/level-check/ahead.ts), so its button opens the first question.
import { useEffect, useRef } from "react";
import { useLevelCheckAhead } from "@/components/level-check/ahead";
import { useWho } from "@/lib/auth/who";
import { okScore } from "@/lib/marketing/lead-rules";
import { saveAnswersAction } from "../answers-action";
import { Guide } from "./Guide";
import { forgetKept, keep, readKept, type Kept } from "./kept";
import { FINDER, GO_NEXT, KEEP, NOT_SURE, READY } from "./shared";

const W = FINDER.ready;

/** The new account becomes a student's, and keeps the SAT date and the goal given before it existed. */
async function finishAccount(account: () => string | undefined) {
  let kept: Kept | null = null;
  try {
    // saved already, before the page was loaded again
    if (!sessionStorage.getItem(READY)) kept = readKept(null);
  } catch {
    // nothing kept
  }
  await fetch("/api/auth/sync-user", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role: "student" }),
  });
  if (!kept) return;
  const { satDate = "", goal = "" } = kept;
  const saved = await saveAnswersAction({
    satDate: satDate === NOT_SURE ? "" : satDate,
    goal: okScore(goal, 400) ? goal : "",
  });
  if (!saved.ok) return;
  try {
    sessionStorage.setItem(READY, "1");
    sessionStorage.removeItem(GO_NEXT);
    // left before the first question, the answers open again for this account, in any tab; the press lets them go
    const id = account();
    if (id) keep(id, kept);
    sessionStorage.removeItem(KEEP);
  } catch {
    // nothing kept, nothing to clear
  }
}

export function ReadyStep() {
  const { user } = useWho();
  // right after Google or Microsoft the account is known to the page only a moment later
  const id = useRef(user?.id);
  id.current = user?.id;
  const { go, busy } = useLevelCheckAhead(true, () => finishAccount(() => id.current));
  // the form that was here is gone: the keyboard and a screen reader go on from this screen's title
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  return (
    <>
      <Guide say={W.say} />
      <div className="rs-start">
        <div className="ob-card rs-start">
          <div className="ob-plan">
            <h1 ref={title} tabIndex={-1}>
              {W.title}
            </h1>
            <p>{W.text}</p>
            <button
              type="button"
              className="btn"
              data-busy={busy || undefined}
              onClick={() => {
                try {
                  forgetKept();
                } catch {
                  // storage refused: nothing was kept
                }
                void go();
              }}
            >
              <span className="lb">{busy ? W.busy : W.start}</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
