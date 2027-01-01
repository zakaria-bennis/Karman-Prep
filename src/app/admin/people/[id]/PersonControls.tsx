"use client";

// The few things the founder does for one person, each a small form on their page. Every action is
// checked again on the server (actions.ts, plan-actions.ts, impersonation-actions.ts).
import { useState } from "react";
import { actionImpersonateUser } from "../../impersonation-actions";
import { Confirm, Toast, useAction } from "../../_portal/client";
import ui from "../../_portal/admin.module.css";
import {
  addNote,
  assignTutor,
  giveRetake,
  linkFamily,
  placeInClass,
  setRole,
  takeOutOfClass,
  unlinkFamily,
} from "../actions";
import { actionChangePlan, actionCompPlan, actionEndComp } from "../plan-actions";
import type { BillingTerm } from "@/lib/integrations/stripe/prices";
import { PRO_DEFAULT_TERM } from "@/lib/marketing/offer";

export function PlanControls({
  userId,
  comps,
  subscription,
}: {
  userId: string;
  comps: Array<{ id: string; label: string }>;
  /** The person's Pro subscription: the one plan whose term can change. */
  subscription: { id: string; term: BillingTerm } | null;
}) {
  const { run, pending, said } = useAction();
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState<"practice" | "pro">("pro");
  const [endsOn, setEndsOn] = useState("");
  const [reason, setReason] = useState("");
  const [term, setTerm] = useState<BillingTerm>(subscription?.term ?? PRO_DEFAULT_TERM);
  return (
    <div className={ui.stack}>
      <div className={ui.actions}>
        <button
          type="button"
          className={ui.btn}
          data-kind="small"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          Give a plan
        </button>
        {comps.map((c) => (
          <Confirm
            key={c.id}
            sure="End it now?"
            disabled={pending}
            onConfirm={() => run(() => actionEndComp({ grantId: c.id }))}
          >
            End {c.label}
          </Confirm>
        ))}
      </div>
      {open && (
        <form
          className={ui.stack}
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => actionCompPlan({ userId, planId: plan, endsOn, reason }),
              (r) => {
                if (r.ok) {
                  setOpen(false);
                  setReason("");
                }
              }
            );
          }}
        >
          <div className={ui.seg} role="group" aria-label="Plan">
            {(["practice", "pro"] as const).map((p) => (
              <button key={p} type="button" aria-pressed={plan === p} onClick={() => setPlan(p)}>
                {p === "pro" ? "Pro" : "Pro from a school or tutor"}
              </button>
            ))}
          </div>
          <label className={ui.field}>
            <span>Ends on (leave empty to keep it until you end it)</span>
            <input
              className={ui.input}
              type="date"
              value={endsOn}
              onChange={(e) => setEndsOn(e.target.value)}
            />
          </label>
          <label className={ui.field}>
            <span>Why</span>
            <input
              className={ui.input}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="A tester, a friend, a refund made good"
              maxLength={200}
            />
          </label>
          {comps.length > 0 && (
            <p className={ui.note}>
              It takes the place of what you gave before: {comps.map((c) => c.label).join(", ")}.
            </p>
          )}
          <button className={ui.btn} data-kind="main" disabled={pending}>
            {pending ? "Saving" : "Give the plan"}
          </button>
        </form>
      )}
      {subscription && (
        <form
          className={ui.actions}
          onSubmit={(e) => {
            e.preventDefault();
            run(() => actionChangePlan({ subscriptionId: subscription.id, planId: "pro", term }));
          }}
        >
          <select
            className={ui.select}
            style={{ width: "auto" }}
            value={term}
            onChange={(e) => setTerm(e.target.value as BillingTerm)}
            aria-label="Pro billing"
          >
            <option value="year">Pro, for 12 months</option>
            <option value="quarter">Pro, every 3 months</option>
            <option value="month">Pro, monthly</option>
          </select>
          <button className={ui.btn} data-kind="small" disabled={pending}>
            Change term
          </button>
        </form>
      )}
      <Toast said={said} />
    </div>
  );
}

export function ClassControls({
  userId,
  current,
  classes,
}: {
  userId: string;
  current: string | null;
  classes: Array<{ id: string; name: string; seats: number; filled: number }>;
}) {
  const { run, pending, said } = useAction();
  const open = classes.filter((c) => c.id !== current && c.filled < c.seats);
  const [picked, setPick] = useState(open[0]?.id ?? "");
  // the list changes once they are placed: what is sent is always what the menu shows
  const pick = open.some((c) => c.id === picked) ? picked : (open[0]?.id ?? "");
  return (
    <div className={ui.actions}>
      {open.length > 0 && (
        <>
          <select
            className={ui.select}
            // a long class name must not push the button out of its column
            style={{ width: 0, flex: 1, minWidth: 0 }}
            value={pick}
            onChange={(e) => setPick(e.target.value)}
            aria-label="Class"
          >
            {open.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.seats - c.filled} open)
              </option>
            ))}
          </select>
          <button
            type="button"
            className={ui.btn}
            data-kind="small"
            disabled={pending || !pick}
            onClick={() => run(() => placeInClass({ userId, cohortId: pick }))}
          >
            {current ? "Move" : "Place"}
          </button>
        </>
      )}
      {open.length === 0 && !current && <p className={ui.note}>No class has an open seat.</p>}
      {current && (
        <Confirm
          disabled={pending}
          sure="Take out?"
          onConfirm={() => run(() => takeOutOfClass({ userId, cohortId: current }))}
        >
          Take out
        </Confirm>
      )}
      <Toast said={said} />
    </div>
  );
}

export function TutorControls({
  userId,
  current,
  tutors,
}: {
  userId: string;
  current: string | null;
  tutors: Array<{ id: string; name: string; calendar: boolean }>;
}) {
  const { run, pending, said } = useAction();
  const others = tutors.filter((t) => t.id !== current);
  const [picked, setPick] = useState(others[0]?.id ?? "");
  const pick = others.some((t) => t.id === picked) ? picked : (others[0]?.id ?? "");
  if (others.length === 0)
    return current ? null : <p className={ui.note}>No tutors yet. Make someone a tutor first.</p>;
  return (
    <div className={ui.actions}>
      <select
        className={ui.select}
        style={{ width: 0, flex: 1, minWidth: 0 }}
        value={pick}
        onChange={(e) => setPick(e.target.value)}
        aria-label="Tutor"
      >
        {others.map((t) => (
          <option key={t.id} value={t.id}>
            {t.calendar ? t.name : `${t.name} (calendar not connected)`}
          </option>
        ))}
      </select>
      <button
        type="button"
        className={ui.btn}
        data-kind="small"
        disabled={pending || !pick}
        onClick={() => run(() => assignTutor({ userId, tutorId: pick }))}
      >
        {current ? "Change tutor" : "Give tutor"}
      </button>
      <Toast said={said} />
    </div>
  );
}

export function FamilyControls({ userId, other }: { userId: string; other: "parent" | "student" }) {
  const { run, pending, said } = useAction();
  const [email, setEmail] = useState("");
  return (
    <form
      className={ui.actions}
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => linkFamily({ userId, email }),
          (r) => {
            if (r.ok) setEmail("");
          }
        );
      }}
    >
      <input
        className={ui.input}
        style={{ flex: 1, minWidth: 0 }}
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder={`The ${other}'s email`}
        aria-label={`Link a ${other} by email`}
      />
      <button className={ui.btn} data-kind="small" disabled={pending || !email}>
        Link
      </button>
      <Toast said={said} />
    </form>
  );
}

export function UnlinkButton({ parentId, studentId }: { parentId: string; studentId: string }) {
  const { run, pending, said } = useAction();
  return (
    <>
      <Confirm
        disabled={pending}
        sure="Unlink?"
        onConfirm={() => run(() => unlinkFamily({ parentId, studentId }))}
      >
        Unlink
      </Confirm>
      <Toast said={said} />
    </>
  );
}

export function NoteForm({ userId }: { userId: string }) {
  const { run, pending, said } = useAction();
  const [body, setBody] = useState("");
  return (
    <form
      className={ui.stack}
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => addNote({ userId, body }),
          (r) => {
            if (r.ok) setBody("");
          }
        );
      }}
    >
      <textarea
        className={ui.textarea}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="A refund promised, a call, anything to remember"
        aria-label="New note"
        maxLength={2000}
      />
      {body.trim().length > 1 && (
        <button
          className={ui.btn}
          data-kind="small"
          disabled={pending}
          style={{ justifySelf: "start" }}
        >
          {pending ? "Saving" : "Save note"}
        </button>
      )}
      <Toast said={said} />
    </form>
  );
}

/** The page's main action: open the app as this person sees it. */
export function SeeAs({ userId }: { userId: string }) {
  const [viewing, setViewing] = useState(false);
  return (
    <button
      type="button"
      className={ui.btn}
      data-kind="main"
      disabled={viewing}
      onClick={async () => {
        setViewing(true);
        try {
          await actionImpersonateUser(userId);
        } catch {
          setViewing(false);
        }
      }}
    >
      {viewing ? "Opening" : "See the app as them"}
    </button>
  );
}

/** The rare ones, kept in the page's More fold: a diagnostic retake and the person's role. */
export function MoreControls({
  userId,
  role,
  student,
  retakes,
}: {
  userId: string;
  role: string;
  student: boolean;
  retakes: number;
}) {
  const { run, pending, said } = useAction();
  const [next, setNext] = useState(role);
  return (
    <div className={ui.stack}>
      {student && (
        <div className={ui.actions}>
          <button
            type="button"
            className={ui.btn}
            data-kind="small"
            disabled={pending}
            onClick={() => run(() => giveRetake({ userId }))}
          >
            Give a diagnostic retake
          </button>
          {retakes > 0 && <span className={ui.note}>{retakes} waiting</span>}
        </div>
      )}
      <div className={ui.actions}>
        <select
          className={ui.select}
          style={{ width: "auto" }}
          value={next}
          onChange={(e) => setNext(e.target.value)}
          aria-label="Role"
        >
          {role === "affiliate_tutor" && <option value={role}>Outside tutor</option>}
          <option value="student">Student</option>
          <option value="parent">Parent</option>
          <option value="tutor">Tutor</option>
          <option value="admin">Admin</option>
        </select>
        <Confirm
          disabled={pending || next === role}
          sure={next === "tutor" ? "Make Karman tutor?" : `Make ${next}?`}
          onConfirm={() => run(() => setRole({ userId, role: next }))}
        >
          Change role
        </Confirm>
      </div>
      <Toast said={said} />
    </div>
  );
}
