"use client";

// Account, Parent, tutor and class: an adult who opened the student's invite, or the parent who paid for their seat, waits
// here for the student's yes, with their name and email shown, before they can see anything. On every plan: a student
// whose Cohort was paid and not open yet said Not now once, and found only "Upgrade" here (2027-01-01).
import { useEffect, useState } from "react";
import type { StudentClaim } from "@/lib/parent/invites";
import { actionAnswerParentClaim, actionParentClaims } from "@/lib/portal/settings-actions";
import kit from "@/components/portal-kit/kit.module.css";
import { usePortalData } from "./portalData";
import { Group, Row, Say } from "./settingsControls";
import styles from "./settings.module.css";

const LOAD = "This didn't load. Try again in a moment.";

export function ParentWaits({ round, onAnswer }: { round: number; onAnswer: () => void }) {
  const real = usePortalData() !== null;
  const [claims, setClaims] = useState<StudentClaim[]>([]);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ tone: "done" | "problem"; text: string } | null>(null);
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
    setSaid({
      tone: "done",
      text: yes ? `${claim.name} can now see your progress.` : `${claim.name} wasn't connected.`,
    });
    setClaims((all) => all.filter((c) => c !== claim));
    onAnswer();
  };
  if (!claims.length && !said) return null;
  return (
    <Group title="A parent's request">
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
      {said && <Say tone={said.tone}>{said.text}</Say>}
    </Group>
  );
}
