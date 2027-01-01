"use client";

// The one screen between making the account and the level check (founder, 2026-12-22: "the next steps would
// be very simple, just starting your placement exam"). It comes in where the account step was, in the same
// frame, with no page loaded in between; while it is read, the account is finished and the level check is
// made ready (components/level-check/ahead.ts), so its button opens the first question.
import { useLevelCheckAhead } from "@/components/level-check/ahead";
import { okScore } from "@/lib/marketing/lead-rules";
import { saveAnswersAction } from "../answers-action";
import { Guide } from "./Guide";
import { FINDER, GO_NEXT, KEEP, NOT_SURE, READY } from "./shared";

const W = FINDER.ready;

/** The new account becomes a student's, and keeps the SAT date and the goal given before it existed. */
async function finishAccount() {
  let kept: { satDate?: string; goal?: string } | null = null;
  try {
    kept = JSON.parse(sessionStorage.getItem(KEEP) ?? "null");
  } catch {
    // nothing kept
  }
  await fetch("/api/auth/sync-user", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role: "student" }),
  });
  // saved already, before the page was loaded again
  if (!kept) return;
  const { satDate = "", goal = "" } = kept;
  const saved = await saveAnswersAction({
    satDate: satDate === NOT_SURE ? "" : satDate,
    goal: okScore(goal, 400) ? goal : "",
  });
  if (!saved.ok) return;
  try {
    sessionStorage.setItem(READY, "1");
    sessionStorage.removeItem(KEEP);
    sessionStorage.removeItem(GO_NEXT);
  } catch {
    // nothing kept, nothing to clear
  }
}

export function ReadyStep() {
  const { go, busy } = useLevelCheckAhead(true, finishAccount);
  return (
    <>
      <Guide say={W.say} />
      <div className="rs-start">
        <div className="ob-card rs-start">
          <div className="ob-plan">
            <h1>{W.title}</h1>
            <p>{W.text}</p>
            <button
              type="button"
              className="btn"
              data-busy={busy || undefined}
              onClick={() => void go()}
            >
              <span className="lb">{busy ? W.busy : W.start}</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
