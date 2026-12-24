"use client";

// What a row on Today opens to: what he needs to know, and the buttons that settle it there. One main
// button a row. Everything goes through settleNeed (today-actions.ts), which checks he is the admin.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { kit } from "@/components/portal-kit/kit";
import type { Fact, Need } from "@/lib/admin/portal/needs-types";
import { PRO_GUARANTEE } from "@/lib/marketing/offer";
import { formatPhone } from "@/lib/marketing/lead-rules";
import { op, useLeave, usePress } from "../_portal/opens";
import ui from "../_portal/admin.module.css";
import QuestionHere from "../bank/QuestionHere";
import ProClaimDecision from "../claims/ProClaimDecision";
import { markHandled, sendReply } from "../messages/actions";
import { keepOut, letThrough } from "../moderation/actions";
import { StartSet } from "../people/[id]/StartSet";
import { proClaimToDecide, settleNeed, type ProClaimToDecide } from "../today-actions";
import WorkshopFields from "../workshops/WorkshopFields";
import { roleWords } from "./words";
import { Avatar } from "../_portal/ui";

type Of<K extends Need["kind"]> = Extract<Need, { kind: K }>;
/** Said at the foot of the list once a row has gone, with a way back when there is one. */
export type Gone = { said: string; undo?: string };
type Done = (gone: Gone) => void;

function Facts({ facts, children }: { facts: Fact[]; children?: ReactNode }) {
  if (!facts.length && !children) return null;
  return (
    <dl className={op.facts}>
      {facts.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
      {children}
    </dl>
  );
}

function Reach({ email, phone }: { email: string | null; phone?: string | null }) {
  return (
    <>
      {phone && (
        <div>
          <dt>Phone</dt>
          <dd>
            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
              {phone.startsWith("+") ? phone : formatPhone(phone)}
            </a>
          </dd>
        </div>
      )}
      {email && (
        <div>
          <dt>Email</dt>
          <dd>
            <a href={`mailto:${email}`}>{email}</a>
          </dd>
        </div>
      )}
    </>
  );
}

/** The press that settles a row: it leaves the list, and the foot says what was done. */
function useSettle(need: Need, onGone: Done) {
  const leave = useLeave();
  const { busy, problem, press } = usePress();
  const gone = (g: Gone) => leave(() => onGone(g));
  const settle = (how: { do: string } & Record<string, unknown>, said: string, undo = false) =>
    press(
      how.do,
      () => settleNeed({ id: need.id, title: need.title, how }),
      (message) => gone({ said: message ?? said, undo: undo ? need.id : undefined })
    );
  return { busy, problem, press, settle, gone };
}

const Problem = ({ children }: { children: string | null }) =>
  children ? <Say tone="problem">{children}</Say> : null;

export default function NeedBody({ need, onGone }: { need: Need; onGone: Done }) {
  switch (need.kind) {
    case "call":
    case "school":
      return <CallBody need={need} onGone={onGone} />;
    case "payment":
      return <PaymentBody need={need} onGone={onGone} />;
    case "message":
      return <MessageBody need={need} onGone={onGone} />;
    case "claim":
      return <ClaimBody need={need} onGone={onGone} />;
    case "pro":
      return <ProBody need={need} />;
    case "score":
      return <ScoreBody need={need} onGone={onGone} />;
    case "start":
      return <StartSet who={need.who} choices={need.choices} open />;
    case "seat":
      return <SeatBody need={need} onGone={onGone} />;
    case "workshop":
      return <WorkshopBody need={need} onGone={onGone} />;
    case "question":
      return <QuestionBody need={need} onGone={onGone} />;
    case "remix":
      return <RemixBody need={need} onGone={onGone} />;
    case "tutor":
      return <TutorBody need={need} onGone={onGone} />;
    case "apply":
      return (
        <>
          <Facts facts={need.facts}>
            <Reach email={need.email} />
          </Facts>
          <div className={op.buttons}>
            <Link className={kit.go} href={need.page}>
              Watch the video
            </Link>
          </div>
        </>
      );
    case "chat":
      return <ChatBody need={need} onGone={onGone} />;
    case "broken":
      return <BrokenBody need={need} onGone={onGone} />;
    case "people":
      return <PeopleBody need={need} onGone={onGone} />;
  }
}

function CallBody({ need, onGone }: { need: Of<"call" | "school">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  const [note, setNote] = useState("");
  const school = need.kind === "school";
  return (
    <>
      <Facts facts={need.facts}>
        <Reach email={need.email} phone={need.phone} />
      </Facts>
      <label className={ui.field}>
        <span>How it went</span>
        <textarea
          className={ui.textarea}
          rows={2}
          value={note}
          maxLength={2000}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          aria-busy={busy === "done" || undefined}
          onClick={() =>
            settle(
              { do: "done", note: note.trim() || undefined, email: need.email },
              `Called ${need.title}.`,
              true
            )
          }
        >
          Called
        </button>
        <Link className={kit.quiet} href={need.page}>
          {school ? "Make the school" : "Their card"}
        </Link>
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}

function PaymentBody({ need, onGone }: { need: Of<"payment">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  return (
    <>
      {need.lines.length > 0 && <p className={op.quote}>{need.lines.join("\n")}</p>}
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          aria-busy={busy === "done" || undefined}
          onClick={() => settle({ do: "done" }, "Taken off the list.", true)}
        >
          Done
        </button>
        {need.email && (
          <a className={kit.quiet} href={`mailto:${need.email}`}>
            Write to them
          </a>
        )}
        {need.stripe && (
          <a className={kit.quiet} href={need.stripe} target="_blank" rel="noreferrer">
            Open in Stripe
          </a>
        )}
        {need.person && (
          <Link className={kit.quiet} href={`/admin/people/${need.person}`}>
            Their page
          </Link>
        )}
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}

function MessageBody({ need, onGone }: { need: Of<"message">; onGone: Done }) {
  const { busy, problem, press, gone } = useSettle(need, onGone);
  const [reply, setReply] = useState("");
  const who = { parentId: need.parentId, studentId: need.studentId };
  return (
    <>
      <p className={op.quote}>{need.said}</p>
      <label className={ui.field}>
        <span>Your reply</span>
        <textarea
          className={ui.textarea}
          rows={3}
          value={reply}
          maxLength={4000}
          onChange={(e) => setReply(e.target.value)}
        />
      </label>
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          disabled={!reply.trim()}
          aria-busy={busy === "send" || undefined}
          onClick={() =>
            press(
              "send",
              () => sendReply({ ...who, body: reply }),
              () => gone({ said: `Sent to ${need.title}.` })
            )
          }
        >
          Send
        </button>
        <button
          type="button"
          className={kit.quiet}
          aria-busy={busy === "handled" || undefined}
          onClick={() =>
            press(
              "handled",
              () => markHandled(who),
              () => gone({ said: "Marked handled." })
            )
          }
        >
          No reply needed
        </button>
        <Link className={kit.quiet} href={need.page}>
          Whole conversation
        </Link>
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}

function ClaimBody({ need, onGone }: { need: Of<"claim">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  const [note, setNote] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const short = note.trim().length < 3;
  if (need.decided)
    return (
      <>
        <Facts facts={need.facts} />
        <div className={op.buttons}>
          <Link className={kit.go} href={need.page}>
            Send the money
          </Link>
        </div>
      </>
    );
  return (
    <>
      <Facts facts={need.facts} />
      {(need.needsNote || rejecting) && (
        <label className={ui.field}>
          <span>{rejecting ? "Why (the student sees this)" : "What you checked by hand"}</span>
          <textarea
            className={ui.textarea}
            rows={2}
            value={note}
            maxLength={2000}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
      )}
      <div className={op.buttons}>
        {rejecting ? (
          <>
            <button
              type="button"
              className={kit.danger}
              disabled={short || busy !== null}
              onClick={() =>
                settle({ do: "reject", claimId: need.claimId, reason: note }, "Rejected.")
              }
            >
              Reject it
            </button>
            <button type="button" className={kit.quiet} onClick={() => setRejecting(false)}>
              Back
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={kit.go}
              disabled={need.needsNote && short}
              aria-busy={busy === "approve" || undefined}
              onClick={() =>
                settle(
                  { do: "approve", claimId: need.claimId, note },
                  "Approved. The refund is next, on their claim."
                )
              }
            >
              Approve
            </button>
            <button type="button" className={kit.quiet} onClick={() => setRejecting(true)}>
              Reject
            </button>
            <a className={kit.quiet} href={need.report} target="_blank" rel="noreferrer">
              See the report
            </a>
            <Link className={kit.quiet} href={need.page}>
              Whole claim
            </Link>
          </>
        )}
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}

function ProBody({ need }: { need: Of<"pro"> }) {
  // the refund is read from Stripe, so it is asked for only once the row is opened
  const [claim, setClaim] = useState<ProClaimToDecide | null | "reading">("reading");
  useEffect(() => {
    let on = true;
    proClaimToDecide({ claimId: need.claimId }).then(
      (c) => on && setClaim(c),
      () => on && setClaim(null)
    );
    return () => {
      on = false;
    };
  }, [need.claimId]);
  return (
    <>
      <Facts facts={need.facts} />
      {claim === "reading" ? (
        <div className={op.wait} role="status" aria-label="Loading" />
      ) : claim ? (
        <ProClaimDecision
          id={claim.id}
          who={claim.who}
          remedy={claim.remedy}
          months={PRO_GUARANTEE.freeProMonths}
          auto={claim.auto}
        />
      ) : (
        <Say tone="problem">
          This claim didn&rsquo;t load. <Link href={need.page}>Open it in Claims</Link>.
        </Say>
      )}
    </>
  );
}

function ScoreBody({ need, onGone }: { need: Of<"score">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  const judge = (verdict: "real" | "fake") =>
    settle(
      { do: "score", reportId: need.reportId, verdict, shownTotal: need.total },
      `Marked ${verdict}.`
    );
  return (
    <>
      <Facts facts={need.facts} />
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          disabled={busy !== null}
          onClick={() => judge("real")}
        >
          It&rsquo;s real
        </button>
        <button
          type="button"
          className={kit.quiet}
          disabled={busy !== null}
          onClick={() => judge("fake")}
        >
          It&rsquo;s fake
        </button>
        {need.link && (
          <a className={kit.quiet} href={need.link} target="_blank" rel="noreferrer">
            See the report
          </a>
        )}
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}

function SeatBody({ need, onGone }: { need: Of<"seat">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  const [pick, setPick] = useState(need.classes[0]?.id ?? "");
  const userId = need.userId;
  if (!userId)
    return (
      <p className={op.quote}>
        They paid but have not made their account yet. Nothing to do so far.
      </p>
    );
  if (!need.classes.length)
    return (
      <div className={op.buttons}>
        <Link className={kit.go} href="/admin/cohorts">
          Make a class
        </Link>
      </div>
    );
  return (
    <>
      <label className={ui.field}>
        <span>Class</span>
        <select className={ui.select} value={pick} onChange={(e) => setPick(e.target.value)}>
          {need.classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}, {c.left} {c.left === 1 ? "seat" : "seats"} left
            </option>
          ))}
        </select>
      </label>
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          aria-busy={busy === "place" || undefined}
          onClick={() => settle({ do: "place", userId, cohortId: pick }, "Placed.")}
        >
          Place
        </button>
        <Link className={kit.quiet} href={`/admin/people/${userId}`}>
          Their page
        </Link>
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}

function WorkshopBody({ need, onGone }: { need: Of<"workshop">; onGone: Done }) {
  const leave = useLeave();
  const router = useRouter();
  return (
    <WorkshopFields
      which={need.which}
      title={need.topic}
      hostId={need.hostId}
      joinUrl={need.joinUrl}
      hosts={need.hosts}
      onSaved={(ready) => {
        if (ready) leave(() => onGone({ said: "Ready." }));
        else router.refresh();
      }}
    >
      <Link className={kit.quiet} href="/admin/workshops">
        All workshops
      </Link>
    </WorkshopFields>
  );
}

function QuestionBody({ need, onGone }: { need: Of<"question">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  return (
    <>
      <QuestionHere id={need.questionId} />
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          aria-busy={busy === "question" || undefined}
          onClick={() => settle({ do: "question", reportId: need.reportId }, "Dealt with.")}
        >
          Dealt with
        </button>
        <Link className={kit.quiet} href={`/admin/bank/${need.questionId}`}>
          Open its page
        </Link>
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}

function RemixBody({ need, onGone }: { need: Of<"remix">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  return (
    <>
      {need.stem && (
        <p className={op.quote} data-clamp>
          {need.stem}
        </p>
      )}
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          disabled={busy !== null}
          onClick={() => settle({ do: "done" }, "It stays out.", true)}
        >
          Keep it out
        </button>
        <button
          type="button"
          className={kit.quiet}
          disabled={busy !== null}
          onClick={() =>
            settle({ do: "remix-back", remixId: need.remixId }, "Students can get it again.")
          }
        >
          Put it back
        </button>
        <Link className={kit.quiet} href={need.page}>
          See both
        </Link>
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}

function TutorBody({ need, onGone }: { need: Of<"tutor">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  return (
    <>
      <Facts facts={need.facts}>
        <Reach email={need.email} />
      </Facts>
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          aria-busy={busy === "done" || undefined}
          onClick={() =>
            settle({ do: "done" }, `Taken off until ${need.title} has a new one.`, true)
          }
        >
          I told them
        </button>
        <Link className={kit.quiet} href={`/admin/people/${need.person}`}>
          Their page
        </Link>
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}

function ChatBody({ need, onGone }: { need: Of<"chat">; onGone: Done }) {
  const { busy, problem, press, gone } = useSettle(need, onGone);
  const it = { kind: need.from, id: need.messageId };
  return (
    <>
      <p className={op.quote}>{need.said || "No words, only a picture."}</p>
      {need.why && <Facts facts={[["Held because", need.why]]} />}
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          disabled={busy !== null}
          onClick={() =>
            press(
              "let",
              () => letThrough(it),
              (m) => gone({ said: m ?? "Delivered." })
            )
          }
        >
          Let it through
        </button>
        <button
          type="button"
          className={kit.quiet}
          disabled={busy !== null}
          onClick={() =>
            press(
              "keep",
              () => keepOut(it),
              (m) => gone({ said: m ?? "Kept out." })
            )
          }
        >
          Keep it out
        </button>
        <Link className={kit.quiet} href="/admin/moderation">
          All held messages
        </Link>
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}

function BrokenBody({ need, onGone }: { need: Of<"broken">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  return (
    <>
      <p className={op.quote} data-clamp>
        {need.said}
      </p>
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          aria-busy={busy === "done" || undefined}
          onClick={() => settle({ do: "done" }, "Taken off the list.", true)}
        >
          Done
        </button>
        <Link className={kit.quiet} href={need.page}>
          Everything that failed
        </Link>
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}

function PeopleBody({ need, onGone }: { need: Of<"people">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  return (
    <>
      <ul className={op.names}>
        {need.people.map((p) => (
          <li key={p.id}>
            <Link href={`/admin/people/${p.id}`}>
              <Avatar name={p.name} role={p.role} />
              <span>
                <b>{p.name}</b>
                <small>{roleWords(p.role)}</small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          aria-busy={busy === "done" || undefined}
          onClick={() => settle({ do: "done" }, "Seen.", true)}
        >
          Seen
        </button>
        <Link className={kit.quiet} href="/admin/people?sort=new">
          {need.all > need.people.length ? `All ${need.all}` : "Open People"}
        </Link>
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}
