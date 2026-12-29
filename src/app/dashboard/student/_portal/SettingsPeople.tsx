"use client";

// Settings, Parent, tutor and class: the parents who can see the student's progress (each can be
// disconnected), invite a parent (a fresh link, sent from the student's own
// email, and the code a parent can type in the parent portal instead), where the student stands with a tutor's group (join with a code, leave, or read that the
// tutor removed them), a school class code, and an access code the founder gave a tester. /join, /join/[code] and /join/class send a student
// here with the code filled in (?code= for a tutor, ?class= for a class). The design page shows
// stand-ins.
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { dismissNoticeAction, leaveTutorAction, redeemCodeAction } from "@/app/join/actions";
import {
  actionJoinClass,
  actionPeople,
  type PeopleState,
} from "@/lib/portal/settings-people-actions";
import {
  actionAnswerParentClaim,
  actionConnectedParents,
  actionDisconnectParent,
  actionParentClaims,
  actionParentInviteLink,
} from "@/lib/portal/settings-actions";
import type { StudentClaim } from "@/lib/parent/invites";
import { redeemMessage } from "@/lib/portal/settings-rules";
import { actionRedeemAccessCode } from "@/lib/portal/access-code-actions";
import { planHasParentPortal } from "@/lib/parent/plan-rule";
import type { Plan } from "./plans";
import { seatWaitsLine } from "@/lib/plans/opening-words";
import { usePortalData } from "./portalData";
import { askUpgrade } from "./upgradeStore";
import { Group, Row, Say } from "./settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import styles from "./settings.module.css";

/** A call that threw (the network): the words Settings already uses for a failed change. */
const AGAIN = "That didn't work. Try again.";
/** A read that failed: the line Settings already says for one (Your class, Scholarship). */
const LOAD = "This didn't load. Try again in a moment.";

type Said = { tone: "done" | "problem" | "note"; text: string } | null;

/** Who can see this student's progress. Each parent connected with the student's own yes (their
 *  invite, or the parent's link the student accepted); either can be disconnected here. */
function Parents({ round }: { round: number }) {
  const real = usePortalData() !== null;
  const [parents, setParents] = useState<{ id: string; name: string }[]>([]);
  const [sure, setSure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Said>(null);
  useEffect(() => {
    if (!real) return;
    let live = true;
    // a failed read is said: an empty list would read as "no parent connected"
    const unread = () => live && setSaid({ tone: "problem", text: LOAD });
    actionConnectedParents()
      .then((r) => (r.ok ? live && setParents(r.parents) : unread()))
      .catch(unread);
    return () => {
      live = false;
    };
  }, [real, round]);
  const disconnect = async (id: string, name: string) => {
    setBusy(true);
    const r = await actionDisconnectParent({ parentId: id }).catch(() => null);
    setBusy(false);
    setSure(null);
    if (!r || !r.ok)
      return setSaid({ tone: "problem", text: r?.error ?? "That didn't work. Try again." });
    setParents((now) => now.filter((p) => p.id !== id));
    setSaid({ tone: "done", text: `${name} can no longer see your progress.` });
  };
  if (!parents.length && !said) return null;
  return (
    <Group title="Your parents">
      {parents.map((p) => (
        <Row key={p.id} name={p.name} note="Can see your progress">
          {sure !== p.id && (
            <button type="button" className={kit.quiet} onClick={() => setSure(p.id)}>
              Disconnect
            </button>
          )}
        </Row>
      ))}
      {parents.map((p) =>
        sure === p.id ? (
          <div key={p.id}>
            <Say>Disconnect {p.name}? They stop seeing your progress.</Say>
            <div className={styles.pair}>
              <button type="button" className={kit.quiet} onClick={() => setSure(null)}>
                Keep
              </button>
              <button
                type="button"
                className={kit.danger}
                disabled={busy}
                onClick={() => void disconnect(p.id, p.name)}
              >
                {busy ? "Disconnecting" : "Disconnect"}
              </button>
            </div>
          </div>
        ) : null
      )}
      {said && <Say tone={said.tone}>{said.text}</Say>}
    </Group>
  );
}

/** Free, and Pro from a school or a tutor, have no parent portal (founder, 2026-12-05): the invite shows locked, and
 *  Upgrade opens the sheet with Pro. The server refuses an invite on these plans too. */
function ParentLocked() {
  const seat = usePortalData()?.cohortOpens;
  return (
    <Group title="Invite a parent">
      <Row
        name="Parent portal"
        note={seat ? seatWaitsLine(seat.at) : "Comes with Pro, Cohort and Private"}
      >
        <button type="button" className={kit.go} onClick={() => askUpgrade("parent")}>
          Upgrade
        </button>
      </Row>
    </Group>
  );
}

/** Invite a parent: a fresh link and code, sent from the student's own email. The code shows only
 *  right after it is made (the database keeps a hash). An adult who opens the invite, or a parent on
 *  the student's paid seat, waits here for the student's yes, with their name and email shown,
 *  before they can see anything. */
function Parent({ onChange }: { onChange: () => void }) {
  const real = usePortalData() !== null;
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Said>(null);
  const [code, setCode] = useState<string | null>(null);
  const [claims, setClaims] = useState<StudentClaim[]>([]);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!real) return;
    let live = true;
    // a failed read is said: a parent waiting for a yes must not look like nobody asked
    const unread = () => live && setSaid({ tone: "problem", text: LOAD });
    actionParentClaims()
      .then((r) => (r.ok ? live && setClaims(r.claims) : unread()))
      .catch(unread);
    return () => {
      live = false;
    };
  }, [real, round]);
  const ok = /^\S+@\S+\.\S+$/.test(email.trim());
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!ok || busy) return;
    setSaid(null);
    if (!real) return setSaid({ tone: "done", text: "Your email app opens with the invite." });
    setBusy(true);
    const made = await actionParentInviteLink().catch(() => null);
    setBusy(false);
    if (!made || !made.ok)
      return setSaid({
        tone: "problem",
        text: made?.error ?? "The invite didn't save. Try again.",
      });
    setCode(made.code);
    setRound((n) => n + 1);
    const body = `Follow my SAT practice on Karman: ${made.link}\n\nOr type this code in your parent portal: ${made.code}`;
    window.location.href = `mailto:${encodeURIComponent(email.trim())}?subject=${encodeURIComponent(
      "Join me on Karman"
    )}&body=${encodeURIComponent(body)}`;
    setSaid({
      tone: "done",
      text: "Your email app opened with the invite. Send it from there. When your parent opens it, come back here to confirm them.",
    });
  };
  const answer = async (claim: StudentClaim, yes: boolean) => {
    if (busy) return;
    setBusy(true);
    const r = await actionAnswerParentClaim({
      inviteId: claim.inviteId,
      answer: yes ? "yes" : "no",
    }).catch(() => null);
    setBusy(false);
    if (!r || !r.ok)
      return setSaid({ tone: "problem", text: r?.error ?? "That didn't work. Try again." });
    const name = claim.name;
    setSaid({
      tone: "done",
      text: yes ? `${name} can now see your progress.` : `${name} wasn't connected.`,
    });
    setCode(null);
    setRound((n) => n + 1);
    onChange();
  };
  return (
    <Group title="Invite a parent">
      {claims.map((claim) => (
        <div key={claim.inviteId}>
          <Row name={`${claim.name} wants to connect`} note={claim.email ?? undefined} />
          <Say>Connect so they can see your progress? Only say yes if you know them.</Say>
          <div className={styles.pair}>
            <button
              type="button"
              className={kit.quiet}
              disabled={busy}
              onClick={() => void answer(claim, false)}
            >
              Don&rsquo;t connect
            </button>
            <button
              type="button"
              className={kit.go}
              disabled={busy}
              onClick={() => void answer(claim, true)}
            >
              Connect
            </button>
          </div>
        </div>
      ))}
      <form className={styles.inline} onSubmit={(e) => void send(e)}>
        <label className={styles.field}>
          <span>Parent&rsquo;s email</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="off"
            value={email}
            onChange={(e) => (setEmail(e.target.value), setSaid(null))}
          />
        </label>
        <button type="submit" className={kit.quiet} disabled={!ok || busy}>
          {busy ? "Making the link" : "Send invite"}
        </button>
      </form>
      {said && <Say tone={said.tone}>{said.text}</Say>}
      {code && (
        <label className={styles.field}>
          <span>Code your parent can type in the parent portal</span>
          <input value={code} readOnly />
        </label>
      )}
    </Group>
  );
}

/** A code box with its button: the tutor's code and the class code are both one of these. */
function CodeBox({
  label,
  start,
  max,
  busy,
  onJoin,
  go = "Join",
}: {
  label: string;
  start: string;
  max: number;
  busy: boolean;
  onJoin: (code: string) => void;
  /** The button's word; "Join" for a tutor's group or a class. */
  go?: string;
}) {
  const [code, setCode] = useState(start);
  return (
    <form
      className={styles.inline}
      onSubmit={(e) => {
        e.preventDefault();
        if (code.trim()) onJoin(code.trim());
      }}
    >
      <label className={styles.field}>
        <span>{label}</span>
        <input
          value={code}
          maxLength={max}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
        />
      </label>
      <button type="submit" className={kit.go} disabled={busy || !code.trim()}>
        {busy ? "Checking" : go}
      </button>
    </form>
  );
}

function Tutor({ state, onChange }: { state: PeopleState | null; onChange: () => void }) {
  const real = usePortalData() !== null;
  const asked = useSearchParams().get("code") ?? "";
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Said>(null);
  const [sure, setSure] = useState(false);
  const [switchTo, setSwitchTo] = useState<string | null>(null);
  const tutor = state?.tutor ?? { state: "none" as const };

  const join = async (code: string, switchTutor = false) => {
    setSaid(null);
    if (!real) return setSaid({ tone: "done", text: "You're in Ms. Rivera's group." });
    setBusy(true);
    const r = await redeemCodeAction({ code, switchTutor }).catch(() => null);
    setBusy(false);
    // the network dropped: said, and the button is free again
    if (!r) return setSaid({ tone: "problem", text: AGAIN });
    const askSwitch = !r.ok && r.reason === "linked_elsewhere";
    setSwitchTo(askSwitch ? code : null);
    setSaid({ tone: r.ok ? "done" : askSwitch ? "note" : "problem", text: redeemMessage(r) });
    if (r.ok) onChange();
  };
  const leave = async () => {
    setBusy(true);
    const r = await leaveTutorAction().catch(() => null);
    setBusy(false);
    setSure(false);
    if (!r?.ok)
      return setSaid({ tone: "problem", text: "You couldn't leave just now. Try again." });
    setSaid({ tone: "done", text: "You left the group. You're on the Free plan now." });
    onChange();
  };

  if (tutor.state === "active" || tutor.state === "lapsed") {
    const name = tutor.tutorName;
    return (
      <Group title="Your tutor">
        <Row
          name={tutor.state === "active" ? `You're in ${name}'s group` : `${name}'s plan has ended`}
          note={
            tutor.state === "active"
              ? "Your Pro plan comes from your tutor."
              : "You're on Free. Your work is saved. Pro returns if they restart."
          }
        >
          {!sure && (
            <button type="button" className={kit.quiet} onClick={() => setSure(true)}>
              Leave
            </button>
          )}
        </Row>
        {sure && (
          <>
            <Say>Leave {name}&rsquo;s group? You move to the Free plan.</Say>
            <div className={styles.pair}>
              <button type="button" className={kit.quiet} onClick={() => setSure(false)}>
                Stay
              </button>
              <button
                type="button"
                className={kit.danger}
                disabled={busy}
                onClick={() => void leave()}
              >
                {busy ? "Leaving" : "Leave the group"}
              </button>
            </div>
          </>
        )}
        {said && <Say tone={said.tone}>{said.text}</Say>}
      </Group>
    );
  }

  return (
    <Group title="Your tutor">
      {tutor.state === "removed" && !tutor.noticeSeen && (
        <>
          <Say>
            {tutor.tutorName} removed you from their group, so you&rsquo;re on the Free plan now.
            Your work is saved.
          </Say>
          <div className={styles.pair}>
            <button
              type="button"
              className={kit.quiet}
              onClick={() =>
                void dismissNoticeAction({ linkId: tutor.linkId }).then(() => onChange())
              }
            >
              Got it
            </button>
          </div>
        </>
      )}
      <CodeBox label="Tutor code" start={asked.slice(0, 20)} max={20} busy={busy} onJoin={join} />
      {said && <Say tone={said.tone}>{said.text}</Say>}
      {switchTo && (
        <div className={styles.pair}>
          <button
            type="button"
            className={kit.go}
            disabled={busy}
            onClick={() => void join(switchTo, true)}
          >
            Switch groups
          </button>
        </div>
      )}
    </Group>
  );
}

function SchoolClass({ state, onChange }: { state: PeopleState | null; onChange: () => void }) {
  const real = usePortalData() !== null;
  const asked = useSearchParams().get("class") ?? "";
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Said>(null);
  const join = async (code: string) => {
    setSaid(null);
    if (!real) return setSaid({ tone: "done", text: "You joined Algebra 2 at Lincoln High." });
    setBusy(true);
    const r = await actionJoinClass({ code }).catch(() => null);
    setBusy(false);
    if (!r) return setSaid({ tone: "problem", text: AGAIN });
    if (!r.ok) return setSaid({ tone: "problem", text: r.error });
    setSaid({
      tone: "done",
      text: `You joined ${r.joined}. Your Pro plan from the school is on.`,
    });
    onChange();
  };
  return (
    <Group title="School class">
      {(state?.classes ?? []).map((c) => (
        <Row key={`${c.name} ${c.school}`} name={c.name} note={c.school ?? undefined} />
      ))}
      <CodeBox
        label="Class code"
        start={asked.toUpperCase().slice(0, 12)}
        max={12}
        busy={busy}
        onJoin={join}
      />
      {said && <Say tone={said.tone}>{said.text}</Say>}
    </Group>
  );
}

/** A code the founder gave a tester: it turns a plan on for free (access-code-actions.ts). */
function AccessCode({ onChange }: { onChange: () => void }) {
  const real = usePortalData() !== null;
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Said>(null);
  const use = async (code: string) => {
    setSaid(null);
    if (!real) return setSaid({ tone: "done", text: "Your Pro plan is on." });
    setBusy(true);
    const r = await actionRedeemAccessCode({ code }).catch(() => null);
    setBusy(false);
    if (!r) return setSaid({ tone: "problem", text: AGAIN });
    setSaid({ tone: r.ok ? "done" : "problem", text: r.text });
    if (r.ok) onChange();
  };
  return (
    <Group title="Access code">
      <CodeBox label="Code" start="" max={64} busy={busy} onJoin={use} go="Use code" />
      {said && <Say tone={said.tone}>{said.text}</Say>}
    </Group>
  );
}

export function People({ plan }: { plan?: Plan }) {
  const data = usePortalData();
  const real = data !== null;
  // the signed-in student's plan; on the design page, its plan switch
  const parents = planHasParentPortal(data?.planId ?? (plan === "private" ? "private-10" : plan));
  const router = useRouter();
  const [state, setState] = useState<PeopleState | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!real) return;
    let live = true;
    actionPeople({})
      .then((r) => {
        if (!live) return;
        if (r.ok) setState({ tutor: r.tutor, classes: r.classes });
        else setProblem(r.error);
      })
      .catch(() => live && setProblem("This didn't load. Try again in a moment."));
    return () => {
      live = false;
    };
  }, [real, round]);
  /* a group or a class changes the plan: read the folder and the portal again */
  const changed = () => {
    setRound((n) => n + 1);
    router.refresh();
  };
  return (
    <>
      <Parents round={round} />
      {parents ? <Parent onChange={changed} /> : <ParentLocked />}
      {problem && <Say tone="problem">{problem}</Say>}
      {(!real || state) && (
        <>
          <Tutor state={state} onChange={changed} />
          <SchoolClass state={state} onChange={changed} />
        </>
      )}
      <AccessCode onChange={changed} />
    </>
  );
}
