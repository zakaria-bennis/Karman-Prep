"use client";
// What follows an exam's numbers (founder, 2026-11-28): what to do next, said from the student's own
// result (the weakest skills, and the domains where the clock was the problem); the goal, said by the
// fox as a short talk that points at those same things; then one plan that fits, with every plan a
// pop-up away, so nobody is sent off the portal to read prices.
import Link from "next/link";
import { useRef } from "react";
import { Fox } from "@/components/portal/Fox";
import { Go } from "@/components/quiz-flows/FlowStage";
import type { ExamResult } from "@/lib/exams/result";
import { FREE_PLAN } from "@/lib/marketing/offer";
import {
  planSummary,
  recommendPlan,
  type RecommendedPlanId,
} from "@/lib/onboarding/recommend-plan";
import { ExamReach } from "./ExamReach";
import s from "./exam.module.css";
import e from "./ending.module.css";

/** What the page knows about the student beside the exam. */
export interface ExamStudent {
  /** The goal score they gave, or null. */
  goal: number | null;
  /** Weeks until their SAT, or null when no date is set. */
  weeks: number | null;
  /** On the Free plan: their practice is the 100 free questions, and a plan is offered. */
  free: boolean;
}

/** How badly something went, from its share of the worst: a red, an orange or a yellow tint. */
const severity = (share: number) => (share >= 0.8 ? "high" : share >= 0.5 ? "mid" : "low");

const PLANS: RecommendedPlanId[] = ["practice", "pro", "cohort", "private-10", "private-20"];
const skillHref = (id: string) => `/dashboard/student?page=library&skill=${encodeURIComponent(id)}`;

/** "A", "A and B", "A, B and C". */
const listed = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

export function ExamNext({ result, student }: { result: ExamResult; student: ExamStudent }) {
  const sheet = useRef<HTMLDialogElement>(null);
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
      ? `Reinforce ${listed(weak.map((w) => w.name))} first. That is where your points are.`
      : null,
    slow.length ? `Watch the clock in ${listed(slow.map((d) => d.name))}.` : null,
    "Then take your next exam and watch the number move.",
  ].filter((t): t is string => t !== null);

  return (
    <>
      {(weak.length > 0 || slow.length > 0) && (
        <div className={`${s.block} ${s.rise}`}>
          <h2 className={s.label}>What to do next</h2>
          <div className={e.next}>
            {weak.length > 0 && (
              <div className={e.card}>
                <h3>
                  {student.free
                    ? `Spend your ${FREE_PLAN.questionLimit} free questions here`
                    : "Reinforce these first"}
                </h3>
                <p>Your weakest skills, by the points they cost you.</p>
                <ul className={s.steps}>
                  {weak.map((skill) => (
                    <li key={skill.skillId}>
                      <Link
                        className={s.step}
                        data-sev={severity(skill.points / (weak[0]?.points || 1))}
                        href={skillHref(skill.skillId)}
                      >
                        <span className={s.stepName}>{skill.name}</span>
                        <span className={s.windowNote}>{skill.points} points</span>
                        <span className={s.stepGo}>Reinforce</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {slow.length > 0 && (
              <div className={e.card}>
                <h3>Where the clock got you</h3>
                <p>The domains where the most questions ran too slow.</p>
                <ul className={e.slow}>
                  {slow.map((d) => (
                    <li key={d.name} data-sev={severity(d.slow / d.total + 0.4)}>
                      <span>{d.name}</span>
                      <span className={e.meter} aria-hidden="true">
                        <i style={{ width: `${(d.slow / d.total) * 100}%` }} />
                      </span>
                      <b>
                        {d.slow} of {d.total} too slow
                      </b>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      <div className={`${e.talk} ${s.rise}`}>
        <div className={e.fox} aria-hidden="true">
          <Fox size={96} />
        </div>
        <div className={e.said}>
          <p className={e.big}>
            {goal ? (
              <>
                Hey. You&apos;re at <b>{result.total}</b> and you want <b>{goal}</b>.
              </>
            ) : (
              <>
                Hey. You&apos;re at <b>{result.total}</b>.
              </>
            )}
          </p>
          {goal ? (
            <>
              <div className={e.road} aria-hidden="true">
                <i style={{ width: `${((result.total - 400) / (goal - 400)) * 100}%` }} />
                <span>{result.total}</span>
                <span>{goal}</span>
              </div>
              <p className={e.line}>
                That&apos;s {goal - result.total} points
                {student.weeks ? ` in ${student.weeks} weeks` : ""}. Here&apos;s what I want you to
                do.
              </p>
            </>
          ) : (
            <p className={e.line}>Here&apos;s what I want you to do.</p>
          )}
          <ol className={e.todo}>
            {said.map((text, i) => (
              <li key={text} style={{ animationDelay: `${0.5 + i * 0.35}s` }}>
                <b>{i + 1}</b>
                <span>{text}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <ExamReach total={result.total} />

      {student.free && (
        <div className={`${e.offer} ${s.rise}`}>
          <div>
            <p className={s.label}>If you want us beside you</p>
            <h2>{rec.headline}</h2>
            <p>{rec.why}</p>
          </div>
          <div className={e.offerGo}>
            <Go href={plan.href}>{plan.action}</Go>
            <button type="button" className={s.quiet} onClick={() => sheet.current?.showModal()}>
              See every plan
            </button>
          </div>
        </div>
      )}

      <dialog ref={sheet} className={`${s.sheet} ${e.plans}`} aria-label="Every plan">
        <div className={s.sheetTop}>
          <strong>Every plan</strong>
          <button type="button" className={s.quiet} onClick={() => sheet.current?.close()}>
            Close
          </button>
        </div>
        <ul>
          {PLANS.map((id) => {
            const p = planSummary(id);
            return (
              <li key={id} data-best={id === rec.planId || undefined}>
                {id === rec.planId ? <em>Fits you best</em> : null}
                <strong>{p.name}</strong>
                <span>{p.price}</span>
                <a className={s.quiet} href={p.href}>
                  {p.action}
                </a>
              </li>
            );
          })}
        </ul>
      </dialog>
    </>
  );
}
