"use client";

// The payouts already sent, on Pay: each one's day, its sessions and its amount, and what they come to in each year.
import { useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { glass } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import { payoutYears, type Payout } from "@/lib/tutor-portal/pay";
import { money } from "./money";
import { useWhen } from "./useWhen";
import s from "./pay.module.css";

/** Shown before "Show all". */
const FIRST = 4;
const STATE = {
  sending: "On its way",
  stopped: "Not in your bank",
  failed: "Didn't go through",
} as const;

export function Payouts({ of }: { of: Payout[] | null }) {
  const { own, now: when } = useWhen();
  const [all, setAll] = useState(false);
  if (of?.length === 0) return null;
  const now = new Date(own(new Date(when).toISOString())).getFullYear();
  return (
    <section className={`${glass} ${s.payouts}`} aria-labelledby="payouts">
      <h2 id="payouts">Payouts</h2>
      {of === null ? (
        <Say tone="problem">Your payouts couldn&apos;t be read. Try again later.</Say>
      ) : (
        <>
          <ul>
            {(all ? of : of.slice(0, FIRST)).map((p) => {
              const d = new Date(own(p.at));
              return (
                <li key={p.id}>
                  <span>
                    <b>
                      {d.toLocaleDateString("en-US", {
                        month: "long",
                        day: "numeric",
                        year: d.getFullYear() === now ? undefined : "numeric",
                      })}
                    </b>
                    <small>
                      {p.sessions} {p.sessions === 1 ? "session" : "sessions"}
                      {p.state !== "paid" && `, ${STATE[p.state].toLowerCase()}`}
                    </small>
                  </span>
                  <span className={s.amount}>{money(p.amount)}</span>
                </li>
              );
            })}
          </ul>
          {of.length > FIRST && !all && (
            <button type="button" className={kit.quiet} onClick={() => setAll(true)}>
              Show all {of.length}
            </button>
          )}
          {of.some((p) => p.state === "stopped") && (
            <Say tone="problem">
              A payout hasn&apos;t reached your bank. Check your bank in Account, then write to
              Karman support.
            </Say>
          )}
          <dl>
            {payoutYears(of.map((p) => ({ ...p, at: own(p.at) }))).map((y) => (
              <div key={y.year}>
                <dt>Paid in {y.year}</dt>
                <dd>{money(y.amount)}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </section>
  );
}
