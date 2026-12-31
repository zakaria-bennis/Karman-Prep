"use client";

// Right after paying for private tutoring (founder, 2026-12-30): pick the day and time of the call. Who to call is
// known already, from the payment, so only the time is asked. Once it is booked their portal opens, which says
// when the call is until there is a tutor.
import { useState } from "react";
import { bookFreeCall } from "@/app/(site)/call-actions";
import { track } from "@/lib/analytics/client";
import { sayCall } from "@/lib/calls/times";
import type { PRIVATE_ORDER } from "@/lib/marketing/private-order-copy";
import type { CallWords } from "./CallForm";
import SlotPicker from "./SlotPicker";
import { useCallDays } from "./useCallDays";

export default function CallAfterPay({
  today,
  w,
  say,
  badge,
  who,
  plan,
  next,
}: {
  today: string;
  w: CallWords;
  say: (typeof PRIVATE_ORDER)["call"];
  /** "Private 20 is paid", or null when they come back later to pick. */
  badge: string | null;
  who: { name: string; email: string; phone: string };
  /** "Private 20", for the founder's note. */
  plan: string;
  /** Their portal. */
  next: string;
}) {
  const slot = useCallDays(today);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");

  async function book() {
    if (busy) return;
    if (slot.at === null) return setBad(w.errors.slot);
    setBusy(true);
    setBad("");
    const done = await bookFreeCall({
      ...who,
      at: slot.at,
      zone: slot.zone,
      plan: plan as "",
      company: "",
    }).catch(() => null);
    if (done?.ok) {
      track("form_step", { form: "call", step: "after-pay", kind: "next" });
      return window.location.assign(next);
    }
    setBusy(false);
    if (done && "error" in done && done.error === "taken") {
      void slot.refresh();
      return setBad(w.errors.taken);
    }
    setBad(done ? w.errors["error" in done ? done.error : "server"] : w.errors.network);
  }

  return (
    <div className="cf-kept">
      {badge ? (
        <p className="pw-badge cf-paid">
          <b>{badge}</b>
        </p>
      ) : null}
      <h1 id="call-h">{say.title}</h1>
      <div className="cf">
        <div className="cf-when">
          <SlotPicker
            days={slot.days}
            day={slot.day}
            time={slot.at}
            zone={slot.zone}
            onDay={slot.show}
            onTime={(at) => {
              slot.pick(at);
              setBad("");
            }}
            w={w}
          />
          <p className="cf-sum" aria-live="polite">
            {slot.at === null ? "" : sayCall("{day}, {time}", slot.at, slot.zone)}
          </p>
        </div>
      </div>
      {bad ? (
        <p className="cf-msg" role="alert">
          {bad}
        </p>
      ) : null}
      <div className="cf-ways">
        <button className="btn" type="button" aria-busy={busy || undefined} onClick={book}>
          <span className="lb">{busy ? w.sending : w.button}</span>
        </button>
        <a className="lk" href={next}>
          {say.later}
        </a>
      </div>
    </div>
  );
}
