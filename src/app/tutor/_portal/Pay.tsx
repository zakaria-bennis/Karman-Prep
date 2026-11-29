"use client";

// Pay: the hours taught and what they pay, the last three months, from the sessions held and the
// tutor's rate. Payouts are set up in Account.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ping } from "@/app/dashboard/student/_portal/sound";
import { actionRequestPayout } from "./payout-actions";
import { useTutor } from "./tutorData";
import { Empty, Head } from "./Bits";
import { Mark } from "./marks";
import t from "./tutor.module.css";

const money = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const monthName = (key: string) =>
  new Date(`${key}-15T12:00:00`).toLocaleDateString("en-US", { month: "long" });

/** What a refused payout means, in plain words. */
const WHY: Record<string, string> = {
  not_onboarded: "Set up payouts in Account first.",
  payouts_not_enabled: "Stripe is still checking your account.",
  no_eligible_sessions: "Nothing to pay out yet.",
  zero_amount: "Nothing to pay out yet.",
};

export default function Pay() {
  const { pay, readOnly } = useTutor();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  if (!pay) return null;
  const months = [...pay.months].reverse();
  const top = Math.max(1, ...months.map((m) => m.hours));
  const now = months.at(-1)!;
  const any = months.some((m) => m.sessions > 0);
  return (
    <div className={t.page}>
      <Head title="Pay" />
      <div className={t.split}>
        <div>
          <section className={t.glass} aria-labelledby="month">
            <h2 id="month">{monthName(now.month)}</h2>
            <div className={t.facts}>
              <div className={t.fact}>
                <b>{now.hours}</b>
                <span>hours</span>
              </div>
              <div className={t.fact}>
                <b>{now.sessions}</b>
                <span>{now.sessions === 1 ? "session" : "sessions"}</span>
              </div>
              <div className={t.fact}>
                <b>{now.amount === null ? "No rate" : money(now.amount)}</b>
                <span>earned</span>
              </div>
            </div>
          </section>
          <section className={t.glass} aria-labelledby="hours">
            <h2 id="hours">Hours</h2>
            {any ? (
              <div
                className={t.bars}
                role="img"
                aria-label={months.map((m) => `${monthName(m.month)} ${m.hours} hours`).join(", ")}
              >
                {months.map((m) => (
                  <div key={m.month}>
                    <span style={{ color: "var(--ink)" }}>{m.hours}</span>
                    <i style={{ height: `${(m.hours / top) * 80}px` }} />
                    {monthName(m.month).slice(0, 3)}
                  </div>
                ))}
              </div>
            ) : (
              <Empty
                art={<Mark name="pay" size={40} />}
                title="No sessions held yet"
                line="Hours and pay fill in as you teach."
              />
            )}
          </section>
        </div>
        <div>
          <section className={t.glass} aria-labelledby="ready">
            <h2 id="ready">Ready to pay out</h2>
            <p className={t.code} style={{ fontSize: 30, padding: "0 4px" }}>
              {money(pay.ready)}
            </p>
            {pay.ready > 0 && !readOnly && (
              <button
                type="button"
                className={t.go}
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setSaid(null);
                  try {
                    const r = await actionRequestPayout("standard");
                    ping();
                    setSaid(`${money(r.net_amount)} is on its way. ${r.arrival_estimate}`);
                    router.refresh();
                  } catch (e) {
                    const code = e instanceof Error ? e.message : "";
                    setSaid(WHY[code] ?? "The payout didn't go through. Try again later.");
                  }
                  setBusy(false);
                }}
              >
                {busy ? "Paying out" : "Pay out"}
              </button>
            )}
            {said && (
              <p className={t.mute} role="status" style={{ padding: "0 4px" }}>
                {said}
              </p>
            )}
          </section>
          <section className={t.glass} aria-labelledby="rate">
            <h2 id="rate">Rate</h2>
            <p style={{ padding: "0 4px", fontWeight: 600 }}>
              {pay.rate === null
                ? "No rate set yet. Karman sets it."
                : `${money(pay.rate)} an hour`}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
