"use client";

// Code (affiliate tutors): the one code that puts students on Karman, its link, the seats it
// holds, the students on it (any of whom can be removed, which frees the seat), and the plan.
// What the tutors page promises: one code for up to TUTOR_AFFILIATE_PLAN.maxStudents students,
// Practice free for each while the plan is active, remove a student, see progress, assign work.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ROUTES } from "@/components/site/routes";
import { TUTOR_AFFILIATE_PLAN, formatPrice } from "@/lib/marketing/offer";
import {
  openBillingPortalAction,
  regenerateCodeAction,
  removeStudentAction,
} from "../affiliate-actions";
import { Meter } from "@/components/portal-kit/kit";
import { Empty, Head, Sheet } from "./Bits";
import { Mark } from "./marks";
import { Face, dayIn, useTutor } from "./tutorData";
import t from "./tutor.module.css";

/** The tutor plan's checkout, as on /for-tutors. */
const START = `${ROUTES.checkout}?plan=${TUTOR_AFFILIATE_PLAN.id}`;

const joinLink = (code: string) => `${window.location.origin}/join/${encodeURIComponent(code)}`;

function planLine(status: string | null, active: boolean, renews: string | null): string {
  if (!status) return "No tutor plan yet.";
  const until = renews ? dayIn(renews) : null;
  if (status === "trialing") return until ? `Free trial until ${until}.` : "Free trial.";
  if (status === "past_due")
    return active && until
      ? `The last payment failed. Update the card by ${until}.`
      : "The last payment failed, so the plan has ended.";
  if (active) return until ? `Renews ${until}.` : "Active.";
  return "The plan has ended. Students are on Free until it restarts.";
}

export default function Code() {
  const { seats, students, readOnly } = useTutor();
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ask, setAsk] = useState<null | "code" | { id: string; name: string }>(null);
  if (!seats) return null;
  const left = Math.max(0, seats.limit - seats.used);

  const copy = async () => {
    if (!seats.code) return;
    const link = joinLink(seats.code);
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches)
        await navigator.share({ url: link, title: "Join me on Karman" });
      else await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch (e) {
      // closing the share sheet is not a failure; a refused clipboard is, and says so
      if (!(e instanceof DOMException && e.name === "AbortError"))
        setError(`Copying isn't allowed here. Your link is ${link}`);
    }
  };
  const run = async (
    key: string,
    job: () => Promise<{ ok: boolean; error?: string; url?: string }>
  ) => {
    setBusy(key);
    setError(null);
    const res = await job();
    setBusy(null);
    if (!res.ok) setError(res.error ?? "That didn't work. Try again.");
    return res;
  };

  return (
    <div className={t.page}>
      <Head title="Code" />
      <div className={t.split}>
        <section className={t.glass} aria-labelledby="code">
          <h2 id="code">Your code</h2>
          {seats.code ? (
            <>
              <p className={t.code} aria-label={`Your code is ${seats.code.split("").join(" ")}`}>
                {seats.code}
              </p>
              <p className={t.mute} style={{ padding: "0 4px" }}>
                Students tap your link, or type the code in Settings.
              </p>
              <div className={t.actions}>
                <button type="button" className={t.go} onClick={copy}>
                  {copied ? "Link copied" : "Share link"}
                </button>
                {!readOnly && seats.active && (
                  <button type="button" className={t.soft} onClick={() => setAsk("code")}>
                    New code
                  </button>
                )}
              </div>
            </>
          ) : (
            <Empty
              art={<Mark name="code" size={44} />}
              title="No code yet"
              line="Your code appears here once the tutor plan is active."
            />
          )}
        </section>
        <section className={t.glass} aria-labelledby="seats">
          <h2 id="seats">
            Seats
            <small>
              {seats.used} of {seats.limit}
            </small>
          </h2>
          <Meter
            value={seats.limit ? seats.used / seats.limit : 0}
            label={`${seats.used} of ${seats.limit} seats used`}
          />
          <p className={t.mute} style={{ padding: "0 4px" }}>
            {left} {left === 1 ? "seat" : "seats"} left
          </p>
          {students.length > 0 && (
            <ul className={t.rows}>
              {students.map((s) => (
                <li key={s.id} className={t.row}>
                  <Face name={s.name} />
                  <span className={t.rowText}>
                    <b>{s.name}</b>
                  </span>
                  {!readOnly && (
                    <button
                      type="button"
                      className={t.plain}
                      onClick={() => setAsk({ id: s.id, name: s.first })}
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className={t.glass} aria-labelledby="plan">
          <h2 id="plan">Plan</h2>
          <p style={{ padding: "0 4px", fontWeight: 600 }}>
            {TUTOR_AFFILIATE_PLAN.name}, {formatPrice(TUTOR_AFFILIATE_PLAN.monthly)} a month
          </p>
          <p className={t.mute} style={{ padding: "0 4px" }}>
            {seats.unread
              ? "This didn't load. Check the connection and try again."
              : planLine(seats.status, seats.active, seats.renews)}
          </p>
          {/* nothing to press while the plan is unknown: a paying tutor must never be offered it */}
          {!readOnly && !seats.unread && (
            <div className={t.actions}>
              {!seats.status ? (
                // no plan yet: the plan's own checkout, the same link as /for-tutors
                <a className={t.go} href={START}>
                  Start the tutor plan
                </a>
              ) : (
                <button
                  type="button"
                  className={t.soft}
                  disabled={busy === "bill"}
                  onClick={async () => {
                    const res = await run("bill", openBillingPortalAction);
                    if (res.ok && res.url) window.location.assign(res.url);
                  }}
                >
                  {busy === "bill" ? "Opening" : "Billing"}
                </button>
              )}
            </div>
          )}
        </section>
        {error && (
          <p className={t.error} role="alert" style={{ padding: "0 6px" }}>
            {error}
          </p>
        )}
      </div>

      <Sheet
        open={ask !== null}
        title={ask === "code" ? "Make a new code?" : "Remove this student?"}
        onClose={() => setAsk(null)}
      >
        <p style={{ fontWeight: 500 }}>
          {ask === "code"
            ? "The old code stops working. Students already on it stay."
            : ask
              ? `${ask.name} moves to the Free plan and the seat opens. Open homework from you is taken back.`
              : ""}
        </p>
        <button
          type="button"
          className={t.go}
          disabled={busy !== null}
          onClick={async () => {
            const res =
              ask === "code"
                ? await run("code", regenerateCodeAction)
                : ask
                  ? await run("remove", () => removeStudentAction({ studentUserId: ask.id }))
                  : { ok: false };
            setAsk(null);
            if (res.ok) {
              router.refresh();
            }
          }}
        >
          {ask === "code" ? "Make a new code" : "Remove"}
        </button>
      </Sheet>
    </div>
  );
}
