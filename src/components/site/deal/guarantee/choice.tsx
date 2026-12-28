"use client";

// The plan a family is reading about on the guarantee page: chosen once, on the points table or over the steps, and
// the whole page follows. #pro in the address (the refund policy links it) opens on Pro.
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

/** The table's three columns. The first two share everything but their points. */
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
