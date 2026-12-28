"use client";

// The plan a family is reading about on the guarantee page: chosen once, on the points table or over the steps, and
// the whole page follows. #pro in the address (the refund policy links it) opens on Pro.
// Each plan has its own steps: the table's first column also holds Private 10's points, and its steps are the Cohort's.
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

/** The table's three columns, and the three plans over the lists and the steps: Cohort, Private, Pro. */
export const PLANS = ["group", "p20", "pro"] as const;
export type Plan = (typeof PLANS)[number];

const Choice = createContext<{ plan: Plan; pick: (p: Plan) => void }>({
  plan: "p20",
  pick: () => {},
});
export const useChoice = () => useContext(Choice);

export function PlanChoice({ children }: { children: ReactNode }) {
  // the headline's points are Private 20's, so its column is the one lit at first
  const [plan, pick] = useState<Plan>("p20");
  useEffect(() => {
    if (window.location.hash === "#pro") pick("pro");
  }, []);
  return <Choice.Provider value={{ plan, pick }}>{children}</Choice.Provider>;
}

/** Cohort, Private or Pro, beside the title of each part that differs by plan. */
export function PlanSwitch({ label, names }: { label: string; names: readonly string[] }) {
  const { plan, pick } = useChoice();
  return (
    <div className="gq-switch" role="group" aria-label={label}>
      {PLANS.map((p, i) => (
        <button type="button" key={p} aria-pressed={p === plan} onClick={() => pick(p)}>
          {names[i]}
        </button>
      ))}
    </div>
  );
}
