"use client";

// A parent with no student linked yet lands here: one clear way in. Send the student a link (the
// phone's share sheet; they make their account, connect it to this one and take the free test), or
// type the code from the student's own invite. A paid Cohort seat whose student is not connected
// yet is shown first: its own link to send while the student has no account, then that the student
// has been asked (paying connects nobody; the student says yes in their Settings), and billing for
// the parent who paid. The linking rules and their abuse limits are in src/lib/parent
// (student-invites.ts, invites.ts).
import { CANCEL_SEAT } from "@/lib/reserve/later-words";
import { useSearchParams } from "next/navigation";
import { PRIVATE_PACKAGES, PRO_PLAN } from "@/lib/marketing/offer";
import { useState, useTransition } from "react";
import { FINDER_PARENT } from "@/app/onboarding/_steps/shared";
import { sameStudent } from "@/lib/reserve/same-name";
import { seatLinkWaiting } from "@/lib/parent/view";
import { linkWithCodeAction, openSeatBillingAction } from "../actions";
import { ImTheStudent } from "@/components/parent/ImTheStudent";
import { kit } from "@/components/portal-kit/kit";
import type { ParentView } from "@/lib/parent/view";
import { Piece } from "./bits";
import { useParent } from "./context";
import { SeatReceipts } from "./SeatReceipts";
import { SendLink } from "./SendLink";
import { StillPaying } from "./StillPaying";
import styles from "./styles";

/** What goes with a paid seat's link: the seat, not the free test. */
const SEAT_MESSAGE = "Your seat in the Karman Cohort is paid. Make your account here to claim it:";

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
export function SeatBilling({ id, label = "Card and invoices" }: { id: string; label?: string }) {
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
      {label}
    </button>
  );
}

type Seat = ParentView["seats"][number];

/** One paid seat whose student is not connected: its link to send, where it stands, and billing for
 *  the parent who paid. Also on Account, for a parent who already follows another student. */
export function SeatLink({ seat }: { seat: Seat }) {
  const W = FINDER_PARENT.plan;
  const [state, setState] = useState<"idle" | "sent" | "copied" | "ready">("idle");
  const { name, path } = seat;
  const who = name ?? "your student";
  const { data, child } = useParent();
  // known for the child on the page only
  const here = !!child && sameStudent(child.firstName, name);
  const goesOn = here ? child.billing.renewing : true;
  // the seat is not on an account yet, even where a student of that name is connected
  const connected = data.children.some((c) => sameStudent(c.firstName, name));
  const paid = [
    seat.deposit || seat.toCome ? "The deposit is paid." : "Paid.",
    seat.toCome,
    seat.classWords,
  ]
    .filter(Boolean)
    .join(" ");
  if (!path)
    return (
      <Piece title={name ? `${name}'s seat` : "Seat"}>
        <p className={styles.lead}>
          {seat.asked
            ? `${paid} Waiting for ${who} to connect you. Karman asks them when they open it, and they tap Connect.`
            : `${paid} ${name ?? "Your student"} isn't connected to you. Send them a link below when they're ready.`}
        </p>
        {seat.billingId && <SeatReceipts id={seat.billingId} />}
        {seat.billingId && <SeatBilling id={seat.billingId} />}
        {seat.billingId && <p className={styles.small}>{CANCEL_SEAT}</p>}
      </Piece>
    );
  return (
    <Piece title={name ? `${name}'s seat` : "Seat"}>
      <p className={styles.lead}>{paid}</p>
      <p className={styles.lead}>
        {connected
          ? `Send ${who} their link. They open it to put the seat on their account.${goesOn ? ` Until they do, ${here ? `their ${PRO_PLAN.name}` : `a ${PRO_PLAN.name} plan they have`} goes on${here && child.billing.once ? "" : " and is billed as usual"}.` : ""}`
          : `Send ${who} their link. Once they have an account and connect you, this page fills in.`}
      </p>
      <button
        type="button"
        className={kit.go}
        onClick={async () => {
          const url = `${window.location.origin}${path}`;
          try {
            if (typeof navigator.share === "function") {
              await navigator.share({ text: SEAT_MESSAGE, url });
              setState("sent");
            } else {
              await navigator.clipboard.writeText(url);
              setState("copied");
            }
          } catch (error) {
            // the share sheet was closed: nothing went wrong. Anything else shows the link itself
            if ((error as Error)?.name !== "AbortError") setState("ready");
          }
        }}
      >
        Send {who} their link
      </button>
      {(state === "sent" || state === "copied") && (
        <p className={styles.small} role="status">
          {state === "sent" ? "Sent." : "Link copied."}
        </p>
      )}
      {state === "ready" && (
        <input
          className={styles.input}
          readOnly
          aria-label={W.link}
          value={`${window.location.origin}${path}`}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
      {seat.billingId && <SeatReceipts id={seat.billingId} />}
      {seat.billingId && <SeatBilling id={seat.billingId} />}
      {seat.billingId && <p className={styles.small}>{CANCEL_SEAT}</p>}
    </Piece>
  );
}

export function LinkFirst() {
  const { data } = useParent();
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
      {/* a request the student has not answered: said first, so the parent knows nothing is left to do. A
          paid seat says it itself */}
      {data.waiting
        .filter((w) => !data.seats.some((s) => s.asked && s.name === w.studentFirstName))
        .map((w) => (
          <Piece key={w.id} title="Request sent">
            <p className={styles.lead}>
              Waiting for {w.studentFirstName}. They tap Connect in their portal, and their week
              shows here.
            </p>
          </Piece>
        ))}
      {/* said here too: with nobody connected this is the page a parent waits on, not Account */}
      {data.refused.map((r) => (
        <Piece key={r.id} title={`${r.name ?? "Your student"} declined your request`}>
          <p className={styles.lead}>You can send them a new link.</p>
        </Piece>
      ))}
      {/* a seat's own link is the way in while it waits: this card's link has no seat with it */}
      {!seatLinkWaiting(data.seats) && (
        <Piece className={styles.firstPiece} label="Link your student">
          <h2 className={styles.firstTitle}>Your student</h2>
          <p className={styles.lead}>
            Send them a link. They make their account, connect it to yours and take the free test.
            Then their week shows here.
          </p>
          {asked === PRO_PLAN.id && (
            <p className={styles.small}>
              {PRO_PLAN.name} goes on your student&rsquo;s account, so connect them first.
            </p>
          )}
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
              <SendLink className={`${kit.go} ${styles.fill}`} />
              {waiting > 0 && (
                <p className={styles.small}>
                  {waiting === 1 ? "One request is" : `${waiting} requests are`} waiting. Each lasts
                  a week.
                </p>
              )}
              <CodeForm />
              {/* somebody who tapped "I'm a parent" by mistake lands here, and had no way out */}
              {data.seats.length === 0 && <ImTheStudent next="/onboarding" className={kit.quiet} />}
            </>
          )}
        </Piece>
      )}
      {/* a plan that goes on after a disconnect is said where the parent lands, not only in Account */}
      <StillPaying home />
    </div>
  );
}
