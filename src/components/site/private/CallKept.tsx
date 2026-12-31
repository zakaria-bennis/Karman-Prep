"use client";

// One booked free call, opened from the family's own link (/call?c=...): when it is, move it, or cancel it. The
// link is all they need, so nobody makes an account to change a phone call.
import { useEffect, useRef, useState } from "react";
import { cancelFreeCall, moveFreeCall } from "@/app/(site)/call-actions";
import { Arrow } from "@/components/site/parts";
import { sayCall } from "@/lib/calls/times";
import type { CallWords } from "./CallForm";
import SlotPicker from "./SlotPicker";
import { useCallDays } from "./useCallDays";

type State = "on" | "moving" | "sure" | "canceled" | "gone" | "trouble";

export default function CallKept({
  today,
  w,
  at,
  zone = "",
  trouble = false,
  callKey,
}: {
  today: string;
  w: CallWords;
  /** When it is, as a moment. Null: canceled already, passed, or not a call's link. */
  at: number | null;
  /** The zone it was booked in, as the emails say it. */
  zone?: string;
  /** It could not be read just now: it may well be there. */
  trouble?: boolean;
  callKey: string;
}) {
  const [when, setWhen] = useState(at);
  const [state, setState] = useState<State>(trouble ? "trouble" : at === null ? "gone" : "on");
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  const slot = useCallDays(today, when, zone);
  const head = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else head.current?.focus();
  }, [state, when]);

  async function send(to: number | null) {
    if (busy) return;
    if (state === "moving" && to === null) return setBad(w.errors.slot);
    setBusy(true);
    setBad("");
    const done = await (to === null ? cancelFreeCall(callKey) : moveFreeCall(callKey, to)).catch(
      () => ({ ok: false as const, error: "network" as const })
    );
    setBusy(false);
    if (done.ok) {
      if (to !== null) setWhen(to);
      return setState(to === null ? "canceled" : "on");
    }
    if (done.error === "gone") return setState("gone");
    // signed out since the page opened: it loads again, by way of sign-in
    if (done.error === "signed-out") return window.location.reload();
    if (done.error === "taken") void slot.refresh();
    setBad(w.errors[done.error]);
  }
  const go = (next: State) => {
    setBad("");
    setState(next);
  };

  const line =
    state === "canceled"
      ? w.kept.canceled
      : state === "trouble"
        ? w.kept.trouble
        : state === "gone" || when === null
          ? w.kept.gone
          : sayCall(w.done, when, slot.zone);
  const over = state === "canceled" || state === "gone";

  return (
    <div className="cf-kept" data-state={state}>
      <h1 id="call-h" ref={head} tabIndex={-1}>
        {line}
      </h1>
      {state === "moving" ? (
        <div className="cf">
          <div className="cf-when">
            <SlotPicker
              days={slot.days}
              day={slot.day}
              time={slot.at}
              zone={slot.zone}
              onDay={slot.show}
              onTime={(to) => {
                slot.pick(to);
                setBad("");
              }}
              w={w}
            />
            <p className="cf-sum" aria-live="polite">
              {slot.at === null ? "" : sayCall("{day}, {time}", slot.at, slot.zone)}
            </p>
          </div>
        </div>
      ) : null}
      {bad ? (
        <p className="cf-msg" role="alert">
          {bad}
        </p>
      ) : null}
      <div className="cf-ways">
        {state === "trouble" ? (
          <button className="btn" type="button" onClick={() => window.location.reload()}>
            <span className="lb">{w.kept.again}</span>
          </button>
        ) : over ? (
          <a className="btn" href="/call">
            <span className="lb">{w.button}</span>
            <span className="go">
              <Arrow />
            </span>
          </a>
        ) : state === "sure" ? (
          <>
            <button className="btn" type="button" onClick={() => go("on")}>
              <span className="lb">{w.kept.keep}</span>
            </button>
            <button
              className="lk"
              type="button"
              aria-busy={busy || undefined}
              onClick={() => void send(null)}
            >
              {w.kept.sure}
            </button>
          </>
        ) : (
          <>
            <button
              className="btn"
              type="button"
              aria-busy={busy || undefined}
              onClick={() => (state === "moving" ? void send(slot.at) : go("moving"))}
            >
              <span className="lb">{busy ? w.sending : w.kept.move}</span>
            </button>
            <button
              className="lk"
              type="button"
              onClick={() => go(state === "moving" ? "on" : "sure")}
            >
              {state === "moving" ? w.kept.keep : w.kept.cancel}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
