"use client";

// The few things the founder does for one person, each a small form on their page. Every action is
// checked again on the server (actions.ts, plan-actions.ts, impersonation-actions.ts).
import { useState } from "react";
import { actionImpersonateUser } from "../../impersonation-actions";
import { Seg } from "../../_portal/Seg";
import { Toast, useAction } from "../../_portal/client";
import { useDraft, useFormDraft } from "../../_portal/draft";
import { useSure } from "../../_portal/sure";
import ui from "../../_portal/admin.module.css";
import wide from "../../_portal/wide.module.css";
import {
  addNote,
  assignTutor,
  giveRetake,
  linkFamily,
  placeInClass,
  setRole,
  takeOutOfClass,
  takeTutorAway,
  unlinkFamily,
  type LinkAsk,
} from "../actions";
import { placing, takingOut } from "../../cohorts/placing";
import { actionChangePlan, actionCompPlan, actionEndComp } from "../plan-actions";
import type { BillingTerm } from "@/lib/integrations/stripe/prices";
import { LongLine, LongText, tooLong } from "../../_portal/long";

type Given = { plan: "practice" | "pro"; endsOn: string; reason: string };
const NO_PLAN: Given = { plan: "pro", endsOn: "", reason: "" };
const TERMS: Record<BillingTerm, string> = {
  year: "for 12 months",
  quarter: "every 3 months",
  month: "monthly",
};

export function PlanControls({
  userId,
  name,
  comps,
  subscription,
}: {
  userId: string;
  name: string;
  comps: Array<{ id: string; label: string }>;
  /** The person's Pro subscription: the one plan whose term can change. */
  subscription: { id: string; term: BillingTerm } | null;
}) {
  const { run, pending, said } = useAction();
  const { sure, sheet } = useSure();
  const { form, put, typed, reset } = useFormDraft(`plan:${userId}`, NO_PLAN);
  const { plan, endsOn, reason } = form;
  // open on its own when words he typed came back
  const [opened, setOpen] = useState<boolean | null>(null);
  const open = opened ?? typed;
  // picked only where there is a subscription, so it begins at that one's own term
  const [picked, setTerm] = useState<BillingTerm | null>(null);
  const term = picked ?? subscription?.term ?? "month";
  return (
    <div className={ui.stack}>
      <div className={ui.actions}>
        <button
          type="button"
          className={ui.btn}
          data-kind="small"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          Give a plan
        </button>
        {comps.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`${ui.btn} ${wide.ends}`}
            data-kind="small"
            disabled={pending}
            onClick={async () => {
              const yes = await sure({
                title: `End the ${c.label} you gave ${name}?`,
                say: "It stops now. With no other plan, they are on Free from this moment.",
                yes: `End ${c.label}`,
                ends: true,
              });
              if (yes) run(() => actionEndComp({ grantId: c.id }));
            }}
          >
            End {c.label}
          </button>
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
                  reset();
                }
              }
            );
          }}
        >
          <Seg group label="Plan">
            {(["practice", "pro"] as const).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={plan === p}
                onClick={() => put({ plan: p })}
              >
                {p === "pro" ? "Pro" : "Pro from a school or tutor"}
              </button>
            ))}
          </Seg>
          <label className={ui.field}>
            <span>Ends on (leave empty to keep it until you end it)</span>
            <input
              className={ui.input}
              type="date"
              value={endsOn}
              onChange={(e) => put({ endsOn: e.target.value })}
            />
          </label>
          <label className={ui.field}>
            <span>Why</span>
            <LongLine
              className={ui.input}
              value={reason}
              onChange={(e) => put({ reason: e.target.value })}
              placeholder="A tester, a friend, a refund made good"
              most={200}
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
          onSubmit={async (e) => {
            e.preventDefault();
            const yes = await sure({
              title: `Change how ${name} pays for Pro?`,
              say: `They pay for it ${TERMS[term]} from now on.`,
              yes: "Change it",
            });
            if (yes)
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
            {(Object.keys(TERMS) as BillingTerm[]).map((t) => (
              <option key={t} value={t}>
                Pro, {TERMS[t]}
              </option>
            ))}
          </select>
          <button className={ui.btn} data-kind="small" disabled={pending}>
            Change term
          </button>
        </form>
      )}
      {sheet}
      <Toast said={said} />
    </div>
  );
}

export function ClassControls({
  userId,
  name,
  current,
  classes,
}: {
  userId: string;
  name: string;
  current: { id: string; name: string } | null;
  classes: Array<{ id: string; name: string; seats: number; filled: number }>;
}) {
  const { run, pending, said } = useAction();
  const { sure, sheet } = useSure();
  const open = classes.filter((c) => c.id !== current?.id && c.filled < c.seats);
  const [picked, setPick] = useState("");
  // the list changes once they are placed: what is sent is always what the menu shows
  const to = open.find((c) => c.id === picked);
  const place = async () => {
    if (!to) return;
    if (await sure(placing(name, to.name, current?.name)))
      run(() => placeInClass({ userId, cohortId: to.id }));
  };
  return (
    <div className={ui.actions}>
      {open.length > 0 && (
        <>
          <select
            className={ui.select}
            // a long class name must not push the button out of its column
            style={{ width: 0, flex: "1 1 200px", minWidth: 0 }}
            value={to?.id ?? ""}
            onChange={(e) => setPick(e.target.value)}
            aria-label="Class"
          >
            <option value="" disabled>
              Choose a class
            </option>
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
            disabled={pending || !to}
            onClick={() => void place()}
          >
            {current ? "Move" : "Place"}
          </button>
        </>
      )}
      {open.length === 0 && !current && <p className={ui.note}>No class has an open seat.</p>}
      {current && (
        <button
          type="button"
          className={`${ui.btn} ${wide.ends}`}
          data-kind="small"
          disabled={pending}
          onClick={async () => {
            if (await sure(takingOut(name, current.name)))
              run(() => takeOutOfClass({ userId, cohortId: current.id }));
          }}
        >
          Take out
        </button>
      )}
      {sheet}
      <Toast said={said} />
    </div>
  );
}

export function TutorControls({
  userId,
  name,
  current,
  tutors,
}: {
  userId: string;
  name: string;
  current: { id: string; name: string } | null;
  tutors: Array<{ id: string; name: string; calendar: boolean }>;
}) {
  const { run, pending, said } = useAction();
  const { sure, sheet } = useSure();
  const others = tutors.filter((t) => t.id !== current?.id);
  const [picked, setPick] = useState(others[0]?.id ?? "");
  const to = others.find((t) => t.id === picked) ?? others[0];
  if (others.length === 0 && !current)
    return <p className={ui.note}>No tutors yet. Make someone a tutor first.</p>;
  return (
    <div className={ui.actions}>
      {to && (
        <>
          <select
            className={ui.select}
            style={{ width: 0, flex: "1 1 200px", minWidth: 0 }}
            value={to.id}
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
            disabled={pending}
            onClick={async () => {
              const yes =
                !current ||
                (await sure({
                  title: `Give ${name} to ${to.name}?`,
                  say: `${current.name} stops being their tutor.`,
                  yes: "Change tutor",
                }));
              if (yes) run(() => assignTutor({ userId, tutorId: to.id }));
            }}
          >
            {current ? "Change tutor" : "Give tutor"}
          </button>
        </>
      )}
      {current && (
        <button
          type="button"
          className={`${ui.btn} ${wide.ends}`}
          data-kind="small"
          disabled={pending}
          onClick={async () => {
            const yes = await sure({
              title: `Remove ${current.name} as ${name}'s tutor?`,
              say: `${name} has no tutor until you give them one.`,
              yes: "Remove tutor",
              ends: true,
            });
            if (yes) run(() => takeTutorAway({ userId, tutorId: current.id }));
          }}
        >
          Remove
        </button>
      )}
      {sheet}
      <Toast said={said} />
    </div>
  );
}

export function FamilyControls({ userId, other }: { userId: string; other: "parent" | "student" }) {
  const { run, pending, said, clear } = useAction();
  const { sure, sheet } = useSure();
  const [email, setEmail] = useState("");
  /** `told`: the person he was asked about. Nobody is linked before that. */
  const link = (told?: string) =>
    run(
      () => linkFamily({ userId, email, told }),
      async (r) => {
        if (r.ok) return setEmail("");
        const { ask } = r as { ask?: LinkAsk };
        if (!ask) return;
        clear();
        const yes = await sure({
          title: `Link ${ask.parent} to ${ask.student}?`,
          say: `${ask.parent} gets to see ${ask.student}'s work and scores.`,
          yes: "Link them",
        });
        if (yes) link(ask.id);
      }
    );
  return (
    <form
      className={ui.actions}
      onSubmit={(e) => {
        e.preventDefault();
        link();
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
      {sheet}
      <Toast said={said} />
    </form>
  );
}

export function UnlinkButton({
  parent,
  student,
}: {
  parent: { id: string; name: string };
  student: { id: string; name: string };
}) {
  const { run, pending, said } = useAction();
  const { sure, sheet } = useSure();
  return (
    <>
      <button
        type="button"
        className={`${ui.btn} ${wide.ends}`}
        data-kind="small"
        disabled={pending}
        onClick={async () => {
          const yes = await sure({
            title: `Unlink ${parent.name} from ${student.name}?`,
            say: `${parent.name} cannot see ${student.name}'s work any more.`,
            yes: "Unlink them",
            ends: true,
          });
          if (yes) run(() => unlinkFamily({ parentId: parent.id, studentId: student.id }));
        }}
      >
        Unlink
      </button>
      {sheet}
      <Toast said={said} />
    </>
  );
}

/** As long as the action takes (actions.ts). */
const NOTE = 2000;

export function NoteForm({ userId }: { userId: string }) {
  const { run, pending, said } = useAction();
  const { words: body, change: setBody, field } = useDraft(`person-note:${userId}`);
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
      <LongText
        ref={field}
        className={ui.textarea}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="A refund promised, a call, anything to remember"
        aria-label="New note"
        most={NOTE}
      />
      {body.trim().length > 1 && (
        <button
          className={ui.btn}
          data-kind="small"
          disabled={pending || tooLong(body, NOTE)}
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

/** What a role gives, and takes: read before it is changed. */
const MAKES: Record<string, { a: string; say: string }> = {
  student: { a: "a student", say: "They get the student portal in place of the one they have." },
  parent: { a: "a parent", say: "They get the parent portal in place of the one they have." },
  tutor: {
    a: "a Karman tutor",
    say: "They get the tutor portal in place of the one they have, and can be given classes and students.",
  },
  admin: {
    a: "an admin",
    say: "They can see and change everything here: every person, the money and the questions.",
  },
};

/** A school's staff keep its portal whatever they are made, and our own classes and students never go to them. */
function atSchool({ name, closed }: { name: string; closed: boolean }, next: string) {
  const none = "cannot be given Karman classes or students";
  if (closed)
    return (
      next === "tutor" &&
      `They are still on the staff of ${name}, which is closed, so they ${none}.`
    );
  return `They are on the staff of ${name} and keep the school portal.${next === "tutor" ? ` They ${none}.` : ""}`;
}

/** The rare ones, kept in the page's More fold: a diagnostic retake and the person's role. */
export function MoreControls({
  userId,
  name,
  role,
  student,
  retakes,
  school,
}: {
  userId: string;
  name: string;
  role: string;
  student: boolean;
  retakes: number;
  /** The school whose staff they are on, open or closed. */
  school: { name: string; closed: boolean } | null;
}) {
  const { run, pending, said } = useAction();
  const { sure, sheet } = useSure();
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
            onClick={async () => {
              const yes = await sure({
                title: `Give ${name} one more diagnostic retake?`,
                say: `${retakes > 0 ? `${retakes} ${retakes === 1 ? "is" : "are"} waiting already. ` : ""}You cannot take it back.`,
                yes: "Give the retake",
              });
              if (yes) run(() => giveRetake({ userId }));
            }}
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
        <button
          type="button"
          className={ui.btn}
          data-kind="small"
          disabled={pending || next === role}
          onClick={async () => {
            const { a } = MAKES[next];
            const say = (next !== "admin" && school && atSchool(school, next)) || MAKES[next].say;
            if (await sure({ title: `Make ${name} ${a}?`, say, yes: `Make them ${a}` }))
              run(() => setRole({ userId, role: next }));
          }}
        >
          Change role
        </button>
      </div>
      {sheet}
      <Toast said={said} />
    </div>
  );
}
