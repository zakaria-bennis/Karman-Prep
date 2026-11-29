"use client";

import { useState } from "react";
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
}: {
  recommendation: Recommendation;
  /** Goes to the test, or to the plan's own next step. Signed out, the account comes first. */
  onContinue: (href: string) => void | Promise<void>;
  submitting: boolean;
  /** A parent is answering for their student: the test is the student's, so the parent sends them
   *  a link that makes the student's account and then opens the test. */
  parent?: boolean;
}) {
  const W = (parent ? FINDER_PARENT : FINDER).plan;
  const plan = planSummary(recommendation.planId);
  const [sent, setSent] = useState(false);
  /** The phone's own share sheet (Messages, mail) where there is one; otherwise the link is copied. */
  async function send() {
    const url = `${window.location.origin}/auth/sign-up?redirect_url=${encodeURIComponent(FREE_TEST)}`;
    try {
      if (navigator.share) return await navigator.share({ text: W.message, url });
      await navigator.clipboard.writeText(`${W.message} ${url}`);
      setSent(true);
    } catch {
      // the share sheet was closed, or copying is not allowed here: nothing was sent
    }
  }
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
        onClick={() => void (parent ? send() : onContinue(FREE_TEST))}
        data-busy={submitting || undefined}
        suppressHydrationWarning
      >
        <span className="lb">{submitting ? W.busy : parent ? W.send : W.start}</span>
      </button>
      {sent ? (
        <p className="ob-sent" role="status">
          {W.sent}
        </p>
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
