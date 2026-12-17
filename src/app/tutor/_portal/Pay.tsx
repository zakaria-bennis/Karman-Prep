"use client";

// Pay: the hours taught and what they pay, the last three months, from the sessions held and the
// tutor's rate. Payouts are set up in Account.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { actionPayOut } from "./payout-actions";
import { DayBars, Stat, Stats } from "@/components/portal-kit/kit";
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
  viewing: "You're viewing as this tutor, so nothing can be changed.",
};

export default function Pay() {
  const { pay, readOnly } = useTutor();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  if (!pay) return null;
  const months = [...pay.months].reverse();
  const now = months.at(-1)!;
  const any = months.some((m) => m.sessions > 0);
  return (
    <div className={t.page}>
      <Head title="Pay" />
      <div className={t.split}>
        <section className={t.glass} aria-labelledby="month">
          <h2 id="month">{monthName(now.month)}</h2>
          <Stats n={3}>
            <Stat value={now.hours} label="hours" />
            <Stat value={now.sessions} label={now.sessions === 1 ? "session" : "sessions"} />
            <Stat value={now.amount === null ? "No rate" : money(now.amount)} label="earned" />
          </Stats>
          {any ? (
            <DayBars
              tall
              label="Hours each month"
              bars={months.map((m) => ({
                name: monthName(m.month).slice(0, 3),
                value: m.hours,
                say: String(m.hours),
              }))}
            />
          ) : (
            <Empty
              art={<Mark name="pay" size={40} />}
              title="No sessions held yet"
              line="Hours and pay fill in as you teach."
            />
          )}
        </section>
        <section className={t.glass} aria-labelledby="ready">
          <h2 id="ready">Payout</h2>
          <Stat hero value={money(pay.ready)} label="Ready" />
          {pay.ready > 0 && !readOnly && (
            <button
              type="button"
              className={t.go}
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setSaid(null);
                const r = await actionPayOut("standard").catch(() => ({
                  ok: false as const,
                  code: "",
                }));
                if (r.ok) {
                  setSaid(
                    `${money(r.value.net_amount)} is on its way. It arrives ${r.value.arrival_estimate}.`
                  );
                  router.refresh();
                } else setSaid(WHY[r.code] ?? "The payout didn't go through. Try again later.");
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
          <p className={t.mute} style={{ padding: "0 4px", marginTop: "auto" }}>
            {pay.rate === null ? "No rate set yet. Karman sets it." : `${money(pay.rate)} an hour`}
          </p>
        </section>
      </div>
    </div>
  );
}
