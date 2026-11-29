"use client";

import { useSendStudentLink } from "@/components/parent/useSendStudentLink";
import { planSummary, type Recommendation } from "@/lib/onboarding/recommend-plan";
import { FINDER, FINDER_PARENT } from "./shared";

/** Where the free full-length test is started: the portal's list of exams. */
export const FREE_TEST = "/learn/tests";

/** The plan-finder's last screen (founder, 2026-11-28): a free full-length test in the portal, given
 *  for the time the questions took. The plan that fits is named in one quiet line, without its price;
 *  the test's own result is where it is pitched. */
export function RecommendationStep({
  recommendation,
  onContinue,
  submitting,
  parent = false,
  signedIn = false,
}: {
  recommendation: Recommendation;
  /** Goes to the test, or to the plan's own next step. Signed out, the account comes first. */
  onContinue: (href: string) => void | Promise<void>;
  submitting: boolean;
  /** A parent is answering for their student: the test is the student's, so the parent sends them
   *  a link that makes the student's account, connects it to the parent's, and opens the test. */
  parent?: boolean;
  /** Signed out, a parent makes their account first (onContinue goes to sign-up and back here). */
  signedIn?: boolean;
}) {
  const W = (parent ? FINDER_PARENT : FINDER).plan;
  const plan = planSummary(recommendation.planId);
  const { state, send } = useSendStudentLink(W.message);
  const sending = parent && signedIn;
  return (
    <div className="ob-plan">
      <h1>{W.title}</h1>
      <p>{W.text}</p>
      <ul className="ob-gets">
        {W.gets.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <button
        type="button"
        className="btn"
        onClick={() => void (sending ? send() : onContinue(FREE_TEST))}
        data-busy={submitting || state.kind === "busy" || undefined}
        suppressHydrationWarning
      >
        <span className="lb">
          {submitting || state.kind === "busy" ? W.busy : parent ? W.send : W.start}
        </span>
      </button>
      {parent && !signedIn ? <p className="ob-sent">{W.first}</p> : null}
      {state.kind === "sent" || state.kind === "copied" || state.kind === "error" ? (
        <p className="ob-sent" role={state.kind === "error" ? "alert" : "status"}>
          {state.kind === "sent" ? W.shared : state.kind === "copied" ? W.sent : state.text}
        </p>
      ) : null}
      {state.kind === "ready" ? (
        <label className="ob-sent">
          {W.link}
          <input
            className="ob-link"
            readOnly
            value={state.url}
            onFocus={(e) => e.currentTarget.select()}
          />
        </label>
      ) : null}
      <p className="ob-also">
        {W.fits} <b>{plan.name}</b>.{" "}
        <button type="button" className="ob-quiet" onClick={() => void onContinue(plan.href)}>
          {plan.action}
        </button>
      </p>
      <p className="ob-ways">
        <a className="ob-quiet" href="/pricing">
          {W.all}
        </a>
      </p>
    </div>
  );
}
