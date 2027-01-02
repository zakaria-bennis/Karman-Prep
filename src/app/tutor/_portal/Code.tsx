"use client";

// Code (affiliate tutors): the one code that puts students on Karman, its link, the seats it
// holds, the students on it (any of whom can be removed, which frees the seat), and the plan.
// What the tutors page promises: one code for up to TUTOR_AFFILIATE_PLAN.maxStudents students,
// Pro free for each while the plan is active, remove a student, see progress, assign work.
// Laid out as Pay is (pay.module.css): the one thing at the left, the list at the right.
import { useState } from "react";
import { ROUTES } from "@/components/site/routes";
import { TUTOR_AFFILIATE_PLAN, formatPrice } from "@/lib/marketing/offer";
import {
  openBillingPortalAction,
  regenerateCodeAction,
  removeStudentAction,
} from "../affiliate-actions";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { Meter, glass } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import type { AffiliateSeats } from "@/lib/tutor-portal/types";
import { Empty, Head, Sheet } from "./Bits";
import type { Go } from "./go";
import { Face, useTutor } from "./tutorData";
import { failedLine } from "./PlanFailed";
import { useQuietRefresh } from "./useQuietRefresh";
import { useWhen } from "./useWhen";
import c from "./code.module.css";
import p from "./pay.module.css";
import t from "./tutor.module.css";

/** The tutor plan's checkout, as on /for-tutors. */
const START = `${ROUTES.checkout}?plan=${TUTOR_AFFILIATE_PLAN.id}`;

/** The plan is over for good: Stripe's billing page can't start it again, its checkout can. */
const OVER = new Set(["canceled", "incomplete_expired"]);

/** A payment failed: the card is what Stripe's billing page is opened for. */
const UNPAID = new Set(["past_due", "unpaid"]);

/** A share sheet nobody can have closed yet (ms). */
const NO_SHEET = 500;

type Day = (iso: string) => string;

const joinLink = (code: string) => `${window.location.origin}/join/${encodeURIComponent(code)}`;

function planLine({ status, active, renews, ends }: AffiliateSeats, day: Day): string {
  if (!status) return "No Tutor affiliate plan yet.";
  if (status === "paused")
    return "Your plan and your students' Pro are paused, because a payment is disputed at the bank.";
  const until = renews ? day(renews) : null;
  if (active && ends && status !== "past_due")
    return `Canceled. Your plan and your students' Pro stay on until ${day(ends)}.`;
  if (status === "trialing") return until ? `Free trial until ${until}.` : "Free trial.";
  if (UNPAID.has(status))
    return active
      ? `Your last payment failed. ${failedLine(renews, day)}`
      : "Your last payment failed. Your plan and your students' Pro are paused until it's paid.";
  if (active) return until ? `Renews ${until}.` : "Active.";
  return "The plan has ended. Students are on Free until it restarts.";
}

export default function Code({ onGo }: { onGo: Go }) {
  const { seats, students, readOnly } = useTutor();
  const refresh = useQuietRefresh();
  const when = useWhen();
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ask, setAsk] = useState<null | "code" | { id: string; name: string }>(null);
  if (!seats) return null;

  const share = async () => {
    if (!seats.code) return;
    setError(null);
    const link = joinLink(seats.code);
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      const asked = Date.now();
      const opened = await navigator.share({ url: link, title: "Join me on Karman" }).then(
        () => true,
        // closing the sheet takes a moment; refused at once, there was no sheet, and the link is copied instead
        (e) => e instanceof DOMException && e.name === "AbortError" && Date.now() - asked > NO_SHEET
      );
      if (opened) return;
    }
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setError(`Copying isn't allowed here. Your link is ${link}`);
    }
  };
  const run = async (
    key: string,
    job: () => Promise<{ ok: boolean; error?: string; url?: string }>
  ) => {
    setBusy(key);
    setError(null);
    const res = await job().catch(() => ({ ok: false, error: undefined, url: undefined }));
    setBusy(null);
    if (!res.ok) setError(res.error ?? "That didn't work. Try again.");
    return res;
  };

  const close = () => {
    setAsk(null);
    setError(null);
  };

  const unpaid = !!seats.status && UNPAID.has(seats.status);
  const full = seats.used >= seats.limit;
  const plan = seats.unread
    ? "This didn't load. Check the connection and try again."
    : // the day is the reader's own, which the server can't know: it shows once the page is open
      when.known || !(seats.renews ?? seats.ends)
      ? planLine(seats, (iso) => when.dayIn(iso, when.now))
      : "\u00a0";

  return (
    <div className={t.page}>
      <Head title="Code" />
      <div className={p.pay}>
        <section className={`${glass} ${p.ready} ${p.side}`} aria-labelledby="code">
          <h2 id="code">Your code</h2>
          {seats.code ? (
            <>
              <p className={c.code} aria-label={`Your code is ${seats.code.split("").join(" ")}`}>
                {seats.code}
              </p>
              {/* a link that would turn the student away is not one to send */}
              {seats.active && (
                <button
                  type="button"
                  className={full || unpaid ? kit.quiet : kit.go}
                  onClick={() => void share()}
                >
                  {copied ? "Link copied" : "Share link"}
                </button>
              )}
              {(!seats.active || full) && (
                <p className={c.line}>
                  {seats.active
                    ? "Your group is full. New students can't join until you remove one."
                    : "Your code works again once your plan is active."}
                </p>
              )}
              {!readOnly && seats.active && (
                <button
                  type="button"
                  className={kit.quiet}
                  onClick={() => (setError(null), setAsk("code"))}
                >
                  New code
                </button>
              )}
            </>
          ) : (
            <p className={c.line}>
              Your code appears here once the Tutor affiliate plan is active.
            </p>
          )}
          {error && ask === null && <Say tone="problem">{error}</Say>}
          <div className={c.seats}>
            <p>
              <b>Seats</b>
              <span>
                {seats.used} of {seats.limit}
              </span>
            </p>
            <Meter
              value={seats.limit ? seats.used / seats.limit : 0}
              label={`${seats.used} of ${seats.limit} seats used`}
            />
          </div>
          <div className={c.seats}>
            <p>
              <b>{TUTOR_AFFILIATE_PLAN.name}</b>
              <span>{formatPrice(TUTOR_AFFILIATE_PLAN.monthly)} a month</span>
            </p>
            {unpaid ? <Say tone="problem">{plan}</Say> : <p className={c.line}>{plan}</p>}
          </div>
          {/* nothing to press while the plan is unknown: a paying tutor must never be offered it */}
          {!readOnly &&
            !seats.unread &&
            (!seats.status || OVER.has(seats.status) ? (
              // no plan yet, or one that ended: the plan's own checkout, the same link as /for-tutors
              <a className={kit.go} href={START}>
                Start the Tutor affiliate plan
              </a>
            ) : (
              <button
                type="button"
                className={unpaid ? kit.go : kit.quiet}
                disabled={busy === "bill"}
                onClick={async () => {
                  const res = await run("bill", openBillingPortalAction);
                  if (res.ok && res.url) window.location.assign(res.url);
                }}
              >
                {busy === "bill" ? "Opening" : unpaid ? "Update the card" : "Billing"}
              </button>
            ))}
        </section>
        <section className={`${glass} ${p.sessions}`} aria-labelledby="on">
          <div className={p.month}>
            <header>
              <h2 id="on">Students</h2>
            </header>
            {students.length === 0 ? (
              <Empty
                title="Nobody yet"
                line="Students open your link, or type the code in their Account."
              />
            ) : (
              <ul className={c.students}>
                {students.map((s, i) => (
                  <li
                    key={s.id}
                    className={c.student}
                    style={{ animationDelay: `${Math.min(i, 8) * 0.03}s` }}
                  >
                    <button type="button" onClick={() => onGo({ student: s.clerkId })}>
                      <Face name={s.name} />
                      <b>{s.name}</b>
                    </button>
                    {!readOnly && (
                      <button
                        type="button"
                        className={kit.quiet}
                        aria-label={`Remove ${s.name}`}
                        onClick={() => (setError(null), setAsk({ id: s.id, name: s.first }))}
                      >
                        Remove
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <Sheet
        open={ask !== null}
        title={ask === "code" ? "Make a new code?" : "Remove this student?"}
        asks
        onClose={close}
      >
        <p style={{ fontWeight: 500 }}>
          {ask === "code"
            ? "The old code stops working. Students already on it stay."
            : ask
              ? `${ask.name} moves to the Free plan and the seat opens. Open homework from you is taken back, and your coming sessions together are canceled.`
              : ""}
        </p>
        {/* said where it was pressed: the page's own line can be a long list away */}
        {error && <Say tone="problem">{error}</Say>}
        <button
          type="button"
          className={ask === "code" ? kit.go : kit.danger}
          disabled={busy !== null}
          onClick={async () => {
            const res =
              ask === "code"
                ? await run("code", regenerateCodeAction)
                : ask
                  ? await run("remove", () => removeStudentAction({ studentUserId: ask.id }))
                  : { ok: false };
            if (!res.ok) return;
            setAsk(null);
            refresh();
          }}
        >
          {ask === "code" ? "Make a new code" : "Remove"}
        </button>
      </Sheet>
    </div>
  );
}
