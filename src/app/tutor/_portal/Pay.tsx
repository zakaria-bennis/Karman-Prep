"use client";

// Pay: what can be paid out now, the payouts already sent, and every session of the last three months with where its pay
// stands (src/lib/tutor-portal/pay.ts). A session's pay is made by sending its status, so one still
// owed says so and opens it. Payouts are set up in Account.
import { useEffect, useRef, useState } from "react";
import { calm } from "@/app/dashboard/student/_portal/homeworkMotion";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { glass } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import { PAY_STEP_WORDS, payAt, payMonths, type PayRow } from "@/lib/tutor-portal/pay";
import { AttendSheet, type AttendClass } from "./AttendSheet";
import { Empty, Head } from "./Bits";
import { WorkshopHeld } from "./WorkshopHeld";
import { markDone } from "./doneToday";
import type { Go } from "./go";
import { money } from "./money";
import { Payouts } from "./Payouts";
import { actionPayOut } from "./payout-actions";
import { clock, useTutor } from "./tutorData";
import { useQuietRefresh } from "./useQuietRefresh";
import { useWhen } from "./useWhen";
import s from "./pay.module.css";
import t from "./tutor.module.css";
import { onStill } from "@/lib/painting/motion";

/** What a refused payout means, in plain words. */
const WHY: Record<string, string> = {
  not_onboarded: "Set up payouts in Account first.",
  payouts_not_enabled: "Stripe is still checking your account.",
  no_eligible_sessions: "Nothing to pay out yet.",
  zero_amount: "Nothing to pay out yet.",
  payout_failed:
    "The money is in your Stripe balance, but Stripe couldn't send it to your bank. An admin has been told.",
  payout_unclear:
    "Stripe didn't say whether the money left for your bank. An admin has been told and is checking.",
  // on a school's staff too (lib/tutor-pay/school-staff.ts)
  school_staff: "Ask an admin about this payout.",
  viewing: "You're viewing as this tutor, so nothing can be changed.",
};

/** The amount runs to its new value, as when a payout leaves. It is right at once under reduced
 *  motion, and never counts up on opening. */
function useRun(to: number): number {
  const [shown, setShown] = useState(to);
  const at = useRef(to);
  useEffect(() => {
    const from = at.current;
    at.current = to;
    if (from === to) return;
    if (calm()) return setShown(to);
    let frame = 0;
    const begun = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - begun) / 700);
      setShown(p === 1 ? to : Math.round(from + (to - from) * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const off = onStill(() => {
      cancelAnimationFrame(frame);
      setShown(to);
    });
    return () => {
      off();
      cancelAnimationFrame(frame);
    };
  }, [to]);
  return shown;
}

export default function Pay({ onGo }: { onGo: Go }) {
  const { pay, readOnly, setup } = useTutor();
  const refresh = useQuietRefresh();
  const { known, own } = useWhen();
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ tone: "done" | "problem"; text: string } | null>(null);
  /** Paid out on this page, before the next read. */
  const [sent, setSent] = useState<string[]>([]);
  /** The class whose attendance is being taken. */
  const [attend, setAttend] = useState<AttendClass | null>(null);
  /** The classes it was taken for on this page, before the next read. */
  const [taken, setTaken] = useState<string[]>([]);
  const rows = (pay?.rows ?? []).map((r) =>
    r.step === "ready" && sent.includes(r.id)
      ? { ...r, step: "sending" as const }
      : r.attend && taken.includes(r.id)
        ? { ...r, attend: false, why: "Attendance saved" }
        : r
  );
  const ready = payAt(rows, "ready");
  const shown = useRun(ready);
  if (!pay) return null;
  const waits = (["waiting", "held", "sending", "stopped"] as const)
    .map((step) => ({ step, amount: payAt(rows, step) }))
    .filter((w) => w.amount > 0);
  // newest first, so the first one owed is the latest session's
  const owed = rows.filter((r) => r.step === "status");
  const needsBank = setup !== null && !setup.payouts;

  const payOut = async () => {
    setBusy(true);
    setSaid(null);
    const r = await actionPayOut("standard").catch(() => ({ ok: false as const, code: "" }));
    setBusy(false);
    if (!r.ok) {
      // the money has left Karman, so it is no longer ready to pay out
      if (r.code === "payout_failed" || r.code === "payout_unclear") refresh();
      return setSaid({
        tone: "problem",
        text: WHY[r.code] ?? "The payout didn't go through. Try again later.",
      });
    }
    setSaid({
      tone: "done",
      text: `${money(r.value.net_amount)} is on its way. It arrives ${r.value.arrival_estimate}.`,
    });
    setSent(rows.filter((x) => x.step === "ready").map((x) => x.id));
    refresh();
  };

  return (
    <div className={t.page}>
      <Head title="Pay" />
      <div className={s.pay}>
        <div className={s.side}>
          <section className={`${glass} ${s.ready}`} aria-labelledby="ready">
            <h2 id="ready">Ready</h2>
            <p className={s.sum}>{money(shown)}</p>
            {needsBank ? (
              <button type="button" className={kit.go} onClick={() => onGo({ page: "account" })}>
                Set up payouts
              </button>
            ) : readOnly ? null : ready > 0 ? (
              <button
                type="button"
                className={kit.go}
                data-now
                disabled={busy}
                onClick={() => void payOut()}
              >
                {busy ? "Paying out" : "Pay out"}
              </button>
            ) : owed[0]?.bookingId ? (
              <button
                type="button"
                className={kit.go}
                onClick={() =>
                  onGo({ page: "chat", view: "statuses", status: owed[0].bookingId ?? undefined })
                }
              >
                Write status
              </button>
            ) : null}
            {said && <Say tone={said.tone}>{said.text}</Say>}
            <dl>
              {waits.map((w) => (
                <div key={w.step}>
                  <dt>{PAY_STEP_WORDS[w.step]}</dt>
                  <dd>{money(w.amount)}</dd>
                </div>
              ))}
              {owed.length > 0 && (
                <div>
                  <dt>Statuses owed</dt>
                  <dd>{owed.length}</dd>
                </div>
              )}
              <div>
                <dt>Your rate</dt>
                <dd>{pay.rate === null ? "Not set" : `${money(pay.rate)} an hour`}</dd>
              </div>
            </dl>
          </section>
          {known && <Payouts of={pay.payouts} />}
        </div>
        <section className={`${glass} ${s.sessions}`} aria-label="Sessions">
          {/* the days and months are the reader's own, so they are drawn once their clock is known */}
          {known &&
            payMonths(rows.map((r) => ({ ...r, start: own(r.start) }))).map((m) => (
              <div key={`${m.name}${m.rows[0].start}`} className={s.month}>
                <header>
                  <h2>{m.name}</h2>
                  <p>
                    {m.hours} {m.hours === 1 ? "hour" : "hours"}
                  </p>
                </header>
                <ul>
                  {m.rows.map((r, i) => (
                    <li key={r.id} style={{ animationDelay: `${Math.min(i, 8) * 0.03}s` }}>
                      <Row r={r} readOnly={readOnly} onGo={onGo} onAttend={() => setAttend(r)} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          {known && rows.length === 0 && (
            <Empty title="No sessions yet" line="Each session you teach shows here with its pay." />
          )}
        </section>
      </div>
      <AttendSheet
        of={attend}
        readOnly={readOnly}
        onClose={() => setAttend(null)}
        onSaved={() => {
          if (attend) {
            markDone({ id: `attend ${attend.id}`, kind: "attend" });
            setTaken((was) => [...was, attend.id]);
          }
          refresh();
        }}
      />
    </div>
  );
}

function Row({
  r,
  readOnly,
  onGo,
  onAttend,
}: {
  r: PayRow;
  readOnly: boolean;
  onGo: Go;
  onAttend: () => void;
}) {
  const d = new Date(r.start);
  const inside = (
    <>
      <span className={s.date}>
        <small>{d.toLocaleDateString("en-US", { weekday: "short" })}</small>
        <b>{d.getDate()}</b>
      </span>
      <span className={s.who}>
        <b>{r.who}</b>
        <small>
          {clock(r.start)}, {r.hours} {r.hours === 1 ? "hour" : "hours"}
          {r.missed && ", didn't come"}
        </small>
      </span>
      {r.sayHeld ? (
        <WorkshopHeld id={r.id} name={r.who} readOnly={readOnly} />
      ) : (
        <span className={s.step}>
          {r.bookingId ? "Send status" : (r.why ?? PAY_STEP_WORDS[r.step])}
        </span>
      )}
      <span className={s.amount}>{r.amount === null ? "" : money(r.amount)}</span>
    </>
  );
  const { bookingId } = r;
  return bookingId || r.attend ? (
    <button
      type="button"
      className={s.row}
      // theirs to do: a status to send, or an attendance to take
      data-step="status"
      onClick={() =>
        bookingId ? onGo({ page: "chat", view: "statuses", status: bookingId }) : onAttend()
      }
    >
      {inside}
    </button>
  ) : (
    <div className={s.row} data-step={r.step}>
      {inside}
    </div>
  );
}
