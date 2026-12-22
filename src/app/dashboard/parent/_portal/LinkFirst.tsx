"use client";

// A parent with no student linked yet lands here: one clear way in. Send the student a link (the
// phone's share sheet; they make their account, connect it to this one and take the free test), or
// type the code from the student's own invite. A paid Cohort seat whose student is not connected
// yet is shown first: its own link to send while the student has no account, then that the student
// has been asked (paying connects nobody; the student says yes in their Settings), and billing for
// the parent who paid. The linking rules and their abuse limits are in src/lib/parent
// (student-invites.ts, invites.ts).
import { useSearchParams } from "next/navigation";
import { PRIVATE_PACKAGES } from "@/lib/marketing/offer";
import { motion } from "framer-motion";
import { useState, useTransition } from "react";
import { useSendStudentLink } from "@/components/parent/useSendStudentLink";
import { FINDER_PARENT } from "@/app/onboarding/_steps/shared";
import { STUDENT_INVITE_LIMITS } from "@/lib/parent/student-invite-model";
import { seatLinkWaiting } from "@/lib/parent/view";
import { linkWithCodeAction, openSeatBillingAction } from "../actions";
import { kit } from "@/components/portal-kit/kit";
import { Piece } from "./bits";
import { useParent } from "./context";
import styles from "./styles";

/** Two lights joined by a line that draws itself: the parent and the student, connected. */
function Joined() {
  const { still } = useParent();
  const draw = still
    ? { duration: 0 }
    : { duration: 1.4, ease: [0.16, 1, 0.3, 1] as const, delay: 0.2 };
  return (
    <svg className={styles.joined} viewBox="0 0 240 90" aria-hidden="true">
      <motion.path
        d="M40 60 C 90 6, 150 6, 200 60"
        pathLength={1}
        initial={still ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={draw}
      />
      <motion.circle
        cx="40"
        cy="60"
        r="13"
        initial={still ? false : { scale: 0 }}
        animate={{ scale: 1 }}
        transition={still ? { duration: 0 } : { type: "spring", stiffness: 400, damping: 16 }}
      />
      <motion.circle
        cx="200"
        cy="60"
        r="13"
        data-far
        initial={still ? false : { scale: 0 }}
        animate={{ scale: 1 }}
        transition={
          still ? { duration: 0 } : { type: "spring", stiffness: 400, damping: 16, delay: 1.3 }
        }
      />
    </svg>
  );
}

/** The code from a student's "Invite a parent" email. */
export function CodeForm() {
  const { say, refresh } = useParent();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [answer, setAnswer] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  if (!open)
    return (
      <button type="button" className={kit.quiet} onClick={() => setOpen(true)}>
        I have a code
      </button>
    );
  return (
    <form
      className={styles.code}
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await linkWithCodeAction(code).catch(() => ({
            ok: false as const,
            text: "That didn't go through. Try again in a minute.",
          }));
          setAnswer(r);
          if (r.ok) {
            say("Sent to your student");
            refresh();
          }
        });
      }}
    >
      <label>
        <span>Code from your student&rsquo;s invite</span>
        <input
          className={styles.input}
          value={code}
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={12}
          placeholder="K7Q2-MP4X"
          onChange={(e) => setCode(e.target.value.toUpperCase())}
        />
      </label>
      <button
        type="submit"
        className={kit.go}
        aria-busy={busy || undefined}
        disabled={busy || code.replace(/[^A-Z0-9]/g, "").length < 8}
      >
        Link
      </button>
      {answer && (
        <p
          className={styles.small}
          role={answer.ok ? "status" : "alert"}
          data-bad={!answer.ok || undefined}
        >
          {answer.text}
        </p>
      )}
    </form>
  );
}

/** Card and invoices for the parent who paid, whether or not the student has connected. */
function SeatBilling({ id }: { id: string }) {
  const { say } = useParent();
  const [opening, start] = useTransition();
  return (
    <button
      type="button"
      className={kit.quiet}
      aria-busy={opening || undefined}
      disabled={opening}
      onClick={() =>
        start(async () => {
          const r = await openSeatBillingAction(id).catch(() => null);
          if (r?.ok && r.url) window.location.assign(r.url);
          else say(r?.text ?? "Stripe couldn't open billing. Try again in a minute.", false);
        })
      }
    >
      Card and invoices
    </button>
  );
}

type Seat = { name: string | null; path: string | null; asked: boolean; billingId: string | null };

/** One paid seat whose student is not connected: its link to send, where it stands, and billing for
 *  the parent who paid. Also on Account, for a parent who already follows another student. */
export function SeatLink({ seat }: { seat: Seat }) {
  const W = FINDER_PARENT.plan;
  const [state, setState] = useState<"idle" | "sent" | "copied">("idle");
  const { name, path } = seat;
  const who = name ?? "your student";
  if (!path)
    return (
      <Piece title={name ? `${name}'s seat` : "Seat"}>
        <p className={styles.lead}>
          {seat.asked
            ? `Paid. Waiting for ${who} to connect you. They tap Connect in their Settings, under Parent, tutor and class.`
            : `Paid. ${name ?? "Your student"} hasn't connected you. Send them a link below when they're ready.`}
        </p>
        {seat.billingId && <SeatBilling id={seat.billingId} />}
      </Piece>
    );
  return (
    <Piece title={name ? `${name}'s seat` : "Seat"}>
      <p className={styles.lead}>
        Paid. Send {who} their link. Once they have an account and connect you, this page fills in.
      </p>
      <button
        type="button"
        className={kit.go}
        onClick={async () => {
          const url = `${window.location.origin}${path}`;
          try {
            if (typeof navigator.share === "function") {
              await navigator.share({ text: W.message, url });
              setState("sent");
            } else {
              await navigator.clipboard.writeText(url);
              setState("copied");
            }
          } catch {
            /* the share sheet was closed */
          }
        }}
      >
        Send {who} their link
      </button>
      {state !== "idle" && (
        <p className={styles.small} role="status">
          {state === "sent" ? "Sent." : "Link copied."}
        </p>
      )}
      {seat.billingId && <SeatBilling id={seat.billingId} />}
    </Piece>
  );
}

export function LinkFirst() {
  const { data, refresh } = useParent();
  const W = FINDER_PARENT.plan;
  const { state, send } = useSendStudentLink(W.message);
  // links this parent sent; a student who was asked on a paid seat is not a link (the seat says so)
  const waiting = data.invites.filter((i) => i.status === "waiting").length;
  // sent here by checkout: a package is bought for a connected student (for-student.ts)
  const asked = useSearchParams().get("buy");
  const buying = PRIVATE_PACKAGES.some((p) => p.id === asked) ? asked : null;
  return (
    <div className={styles.first}>
      {data.seats.map((s, i) => (
        <SeatLink key={s.path ?? `${s.name}-${i}`} seat={s} />
      ))}
      {/* a seat's own link is the way in while it waits: this card's link has no seat with it */}
      {!seatLinkWaiting(data.seats) && (
        <Piece className={styles.firstPiece} label="Link your student">
          <Joined />
          <h2 className={styles.firstTitle}>Your student</h2>
          <p className={styles.lead}>
            Send them a link. They make their account, connect it to yours and take the free test.
            Then their week shows here.
          </p>
          {buying && (
            <p className={styles.small}>
              Private hours go on your student&rsquo;s account, so connect them first.{" "}
              <a href={`/call?plan=${buying}`}>Or book a call</a>
            </p>
          )}
          {data.parent.isAdmin ? (
            <p className={styles.small}>An admin account can&rsquo;t be linked to a student.</p>
          ) : (
            <>
              <button
                type="button"
                className={`${kit.go} ${styles.fill}`}
                aria-busy={state.kind === "busy" || undefined}
                disabled={state.kind === "busy"}
                onClick={() => void send().then(refresh)}
              >
                {W.send}
              </button>
              {(state.kind === "sent" || state.kind === "copied" || state.kind === "error") && (
                <p className={styles.small} role={state.kind === "error" ? "alert" : "status"}>
                  {state.kind === "sent" ? W.shared : state.kind === "copied" ? W.sent : state.text}
                </p>
              )}
              {state.kind === "ready" && (
                <input
                  className={styles.input}
                  readOnly
                  aria-label={W.link}
                  value={state.url}
                  onFocus={(e) => e.currentTarget.select()}
                />
              )}
              {waiting > 0 && (
                <p className={styles.small}>
                  {waiting === 1 ? "One link is" : `${waiting} links are`} waiting. Each works once,
                  for {STUDENT_INVITE_LIMITS.ttlDays} days.
                </p>
              )}
              <CodeForm />
            </>
          )}
        </Piece>
      )}
    </div>
  );
}
