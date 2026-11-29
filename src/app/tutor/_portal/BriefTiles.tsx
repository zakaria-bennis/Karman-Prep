"use client";

// The brief as three tiles a tutor reads in ten seconds (founder, 2026-11-30):
//   ExamTile    the latest full-length exam: total, both sections, the change, what cost points,
//               where the student ran slow
//   MissedTile  what they missed most since the last session, flagged questions marked
//   PlanTile    "Teach today": the tutor's own ordered plan, started from the brief, saved as they
//               change it
import { useState } from "react";
import { SKILLS72 } from "@/lib/skills/ids72";
import {
  PLAN_MAX,
  addToPlan,
  movePlan,
  type ExamGlance,
  type MissedSkill,
  type PlanItem,
} from "@/lib/tutor-portal/brief";
import { Empty } from "./Bits";
import { actionSavePlan } from "./plan-actions";
import { dateLong, dayIn } from "./tutorData";
import t from "./tutor.module.css";

const DOMAINS = [...new Set(SKILLS72.map((s) => s.domain))];

function Change({ by }: { by: number | null }) {
  if (by === null || by === 0) return null;
  return (
    <span className={t.change} data-tone={by > 0 ? "good" : "warn"}>
      {by > 0 ? `+${by}` : by}
    </span>
  );
}

export function ExamTile({ exam, predicted }: { exam: ExamGlance | null; predicted: number }) {
  return (
    <section className={t.glass} aria-labelledby="exam">
      <h2 id="exam">
        Last exam
        {exam && <small>{dateLong(exam.at)}</small>}
      </h2>
      {!exam ? (
        <Empty
          title="No full-length exam yet"
          line={
            predicted > 0
              ? `Predicted ${predicted} from practice so far.`
              : "Their score and what cost points show here after one."
          }
        />
      ) : (
        <>
          <div className={t.total}>
            <b>{exam.total}</b>
            <Change by={exam.change} />
            {predicted > 0 && <span className={t.mute}>Predicted now {predicted}</span>}
          </div>
          <div className={t.gauges}>
            {(
              [
                ["Reading and Writing", exam.reading, "rw"],
                ["Math", exam.math, "math"],
              ] as const
            ).map(([name, s, tone]) => (
              <div key={name} className={t.gauge}>
                <span>{name}</span>
                <i data-tone={tone}>
                  <i style={{ width: `${((s.score - 200) / 600) * 100}%` }} />
                </i>
                <b>
                  {s.score}
                  <Change by={s.change} />
                </b>
              </div>
            ))}
          </div>
          {exam.costly.length > 0 && (
            <>
              <h3 className={t.small}>Cost the most points</h3>
              <div className={t.gauges}>
                {exam.costly.map((c) => (
                  <div key={c.name} className={t.gauge}>
                    <span>{c.name}</span>
                    <i data-tone="warn">
                      <i style={{ width: `${(c.points / exam.costly[0].points) * 100}%` }} />
                    </i>
                    <b>{c.points} pts</b>
                  </div>
                ))}
              </div>
            </>
          )}
          {exam.slow.count > 0 && (
            <p className={t.pace}>
              <b>
                Slow on {exam.slow.count} of {exam.slow.of}
              </b>
              {exam.slow.domains[0] ? `, most in ${exam.slow.domains[0].name}` : ""}
            </p>
          )}
        </>
      )}
    </section>
  );
}

export function MissedTile({
  missed,
  since,
  first,
  plan,
  onAdd,
  onReview,
}: {
  missed: MissedSkill[];
  since: string | null;
  first: string;
  plan: PlanItem[];
  onAdd: ((m: MissedSkill) => void) | null;
  onReview: (() => void) | null;
}) {
  return (
    <section className={t.glass} aria-labelledby="missed">
      <h2 id="missed">
        Struggling with
        <small>{since ? `Since ${dayIn(since)}` : "Last two weeks"}</small>
      </h2>
      {missed.length === 0 ? (
        <Empty
          title="Nothing missed"
          line={`What ${first} gets wrong in practice shows here, most missed first.`}
        />
      ) : (
        <ul className={t.missed}>
          {missed.map((m) => {
            const inPlan = plan.some((p) => p.skill === m.skill);
            return (
              <li key={m.skill}>
                <span className={t.missedName}>
                  <b>{m.skill}</b>
                  <span>
                    Missed {m.missed} of {m.all}
                    {m.flagged > 0 ? `, ${m.flagged} flagged` : ""}
                  </span>
                </span>
                <i className={t.dots} aria-hidden>
                  {Array.from({ length: Math.min(m.all, 8) }, (_, i) => (
                    <i key={i} data-miss={i < Math.min(m.missed, 8) ? "" : undefined} />
                  ))}
                </i>
                {onAdd && (
                  <button
                    type="button"
                    className={t.add}
                    disabled={inPlan || plan.length >= PLAN_MAX}
                    aria-label={inPlan ? `${m.skill} is in the plan` : `Add ${m.skill} to the plan`}
                    onClick={() => onAdd(m)}
                  >
                    {inPlan ? "In plan" : "Add"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {onReview && missed.length > 0 && (
        <button type="button" className={t.plain} onClick={onReview}>
          Go through the questions
        </button>
      )}
    </section>
  );
}

export function PlanTile({
  plan,
  promised,
  readOnly,
  save,
  children,
}: {
  plan: PlanItem[];
  promised: string | null;
  readOnly: boolean;
  save: (next: PlanItem[]) => void;
  children?: React.ReactNode;
}) {
  const [adding, setAdding] = useState("");
  return (
    <section className={t.glass} aria-labelledby="plan">
      <h2 id="plan">
        Teach today
        <small>
          {plan.length} of {PLAN_MAX}
        </small>
      </h2>
      {promised && (
        <p className={t.promise}>
          <b>You said you&apos;d cover</b>
          {promised}
        </p>
      )}
      {plan.length === 0 ? (
        <Empty title="Nothing planned" line="Add a skill below, or from what they missed." />
      ) : (
        <ol className={t.focus}>
          {plan.map((p, i) => (
            <li key={p.skill} data-covered={p.covered ? "" : undefined}>
              <i>{i + 1}</i>
              <div>
                <b>{p.skill}</b>
                <span>{p.covered ? "Covered" : p.why}</span>
              </div>
              {!readOnly && (
                <span className={t.planTools}>
                  <button
                    type="button"
                    aria-label={`Move ${p.skill} up`}
                    disabled={i === 0}
                    onClick={() => save(movePlan(plan, i, -1))}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${p.skill} down`}
                    disabled={i === plan.length - 1}
                    onClick={() => save(movePlan(plan, i, 1))}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    aria-label={`Take ${p.skill} off the plan`}
                    onClick={() => save(plan.filter((_, k) => k !== i))}
                  >
                    ×
                  </button>
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
      {!readOnly && plan.length < PLAN_MAX && (
        <label className={t.addSkill}>
          <span>Add a skill</span>
          <select
            value={adding}
            onChange={(e) => {
              const skill = e.target.value;
              setAdding("");
              if (skill) save(addToPlan(plan, skill, "Your pick"));
            }}
          >
            <option value="">Choose one of the 72</option>
            {DOMAINS.map((d) => (
              <optgroup key={d} label={d}>
                {SKILLS72.filter((s) => s.domain === d).map((s) => (
                  <option key={s.id} value={s.name} disabled={plan.some((p) => p.skill === s.name)}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      )}
      {children && <div className={t.actions}>{children}</div>}
    </section>
  );
}

/** Keeps a plan in state and saves each change; a failed save puts the last saved plan back. */
export function usePlan(
  start: PlanItem[],
  where: { studentClerkId: string } | { cohortId: string }
): [PlanItem[], (next: PlanItem[]) => void, string | null] {
  const [plan, setPlan] = useState(start);
  const [error, setError] = useState<string | null>(null);
  const save = (next: PlanItem[]) => {
    const before = plan;
    setPlan(next);
    setError(null);
    void actionSavePlan({ ...where, items: next }).then((r) => {
      if (!r.ok) {
        setPlan(before);
        setError(r.error);
      }
    });
  };
  return [plan, save, error];
}
