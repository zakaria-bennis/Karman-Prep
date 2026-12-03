"use client";
// Every plan, side by side in a pop-up, with the one that fits marked (the exam's result and the
// plan-finder's last step). Each plan's own way on: its checkout, a seat, or a call.
import { planSummary, type RecommendedPlanId } from "@/lib/onboarding/recommend-plan";
import { Sheet } from "./Sheet";
import s from "./sheet.module.css";

const PLANS: RecommendedPlanId[] = ["practice", "pro", "cohort", "private-10", "private-20"];

export function EveryPlan({
  best,
  open,
  onClose,
  onPick,
}: {
  /** The plan that fits, marked. */
  best: RecommendedPlanId;
  open: boolean;
  onClose: () => void;
  /** Where a plan's button goes, when the page has its own way on (the plan-finder: a call opens in
   *  its own pop-up, and an account comes first). Left out, the buttons are plain links. */
  onPick?: (id: RecommendedPlanId, href: string) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Every plan">
      <ul className={s.plans}>
        {PLANS.map((id) => {
          const p = planSummary(id);
          return (
            <li key={id} data-best={id === best || undefined}>
              {id === best ? <em>Fits you best</em> : null}
              <strong>{p.name}</strong>
              <span>{p.price}</span>
              {onPick ? (
                <button type="button" className={s.go} onClick={() => onPick(id, p.href)}>
                  {p.action}
                </button>
              ) : (
                <a className={s.go} href={p.href}>
                  {p.action}
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
