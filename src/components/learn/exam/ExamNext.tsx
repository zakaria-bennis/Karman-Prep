"use client";
// What follows an exam's numbers (founder, 2026-11-28): what to do next, said from the student's own
// result (the domains where the clock was the problem; the skills are above it, ExamEnding.tsx); the goal, said by the
// fox as a short talk that points at those same things; then one plan that fits, with every plan a
// pop-up away, so nobody is sent off the portal to read prices.
import { useState } from "react";
import { EveryPlan } from "@/components/plans/EveryPlan";
import { useGiver } from "@/components/quiz-flows/given-by";
import { Fox } from "@/components/portal/Fox";
import { Go } from "@/components/quiz-flows/FlowStage";
import type { PriceProps } from "@/components/site/deal/pricing-data";
import type { ExamResult } from "@/lib/exams/result";
import { planSummary, recommendPlan } from "@/lib/onboarding/recommend-plan";
import { ExamReach } from "./ExamReach";
import { Mirror } from "./Mirror";
import s from "./exam.module.css";
import e from "./ending.module.css";

/** What the page knows about the student beside the exam. */
export interface ExamStudent {
  /** The goal score they gave, or null. */
  goal: number | null;
  /** Weeks until their SAT, or null when no date is set. */
  weeks: number | null;
  /** On the Free plan: their practice is the 50 free questions, and a plan is offered. */
  free: boolean;
  /** Free's questions are used up. */
  out: boolean;
  /** This exam's total is the guarantee's starting score: the placement exam, with no earlier
   *  official start (a score report that counts). Only then are the promised gains shown. */
  setsStart: boolean;
  /** Every plan, as the Pricing page shows them (worked out on the server), for the "Every plan" card:
   *  only on the Free plan, where it is offered. */
  plans: PriceProps | null;
}

/** How badly something went, from its share of the worst: red, orange or yellow. */
const severity = (share: number) => (share >= 0.8 ? "high" : share >= 0.5 ? "mid" : "low");

/** "A", "A and B", "A, B and C". */
const listed = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

export function ExamNext({ result, student }: { result: ExamResult; student: ExamStudent }) {
  const [plans, setPlans] = useState(false);
  const giver = useGiver();
  const weak = result.reinforce.slice(0, 3);
  const slow = result.pacing.domains ?? [];
  const goal = student.goal !== null && student.goal > result.total ? student.goal : null;
  const rec = recommendPlan({
    weeksToTest: student.weeks,
    goalScore: goal ?? Math.min(1600, result.total + 200),
    baselineScore: result.total,
    hoursPerWeek: 5,
    independence: "with_checkins",
    pace: "average",
    priorPrep: "first_time",
  });
  const plan = planSummary(rec.planId);
  const said = [
    weak.length
      ? `Reinforce ${listed(weak.map((w) => w.name))} first. That is where most of your points were lost.`
      : null,
    slow.length
      ? `Complete at least 50 questions in each of the following domains: ${listed(slow.map((d) => d.name))}.`
      : null,
  ].filter((t): t is string => t !== null);

  return (
    <>
      {slow.length > 0 && (
        <div className={`${s.block} ${s.rise}`}>
          <h2 className={s.label}>What to do next</h2>
          <div className={e.card} data-part="card">
            <h3>Where the clock got you</h3>
            <p>The domains where the most questions ran too slow.</p>
            <ul className={e.slow}>
              {slow.map((d) => (
                <li key={d.name} className={e.glass} data-sev={severity(d.slow / d.total + 0.4)}>
                  <Mirror />
                  <span>{d.name}</span>
                  <span className={e.cost}>
                    <b>{d.slow}</b> of {d.total} too slow
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className={`${e.talk} ${s.rise}`} data-part="talk">
        <div className={e.fox} aria-hidden="true">
          <Fox size={96} />
        </div>
        <div className={e.said}>
          <p className={e.big}>
            {goal ? (
              <>
                You&apos;re at a <b>{result.total}</b> and want a <b>{goal}</b>
              </>
            ) : (
              <>
                You&apos;re at a <b>{result.total}</b>
              </>
            )}
          </p>
          <p className={e.line}>
            {goal
              ? `That's ${goal - result.total} points${student.weeks ? ` in ${student.weeks} weeks` : ""}. Here is what you should do next.`
              : "Here is what you should do next."}
          </p>
          <ul className={e.todo}>
            {said.map((text, i) => (
              <li key={text} style={{ animationDelay: `${0.5 + i * 0.35}s` }}>
                {text}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* the promised gains are the Cohort's and Private's: not named to someone sold nothing */}
      <ExamReach total={result.total} promise={student.setsStart && !giver} />

      {student.free && !giver && (
        <div className={`${e.offer} ${s.rise}`} data-part="offer">
          <i className={e.orbit} aria-hidden="true" />
          <div>
            <p className={s.label}>If you want us beside you</p>
            <h2>{rec.headline}</h2>
            <p>{rec.why}</p>
          </div>
          <div className={e.offerGo}>
            <Go href={plan.href}>{plan.action}</Go>
            <button type="button" className={s.quiet} onClick={() => setPlans(true)}>
              See every plan
            </button>
          </div>
        </div>
      )}

      {student.plans && !giver && (
        <EveryPlan
          plans={student.plans}
          best={rec.planId}
          open={plans}
          onClose={() => setPlans(false)}
          portal
        />
      )}
    </>
  );
}
