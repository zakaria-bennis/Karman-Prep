// Money, Tutor pay (founder, 2026-12-02): each tutor's rate, and their sessions with where the pay
// stands. Ready waits on him; Approved is what the tutor can pay out; Paid has reached their bank.
// Rules: src/lib/tutor-pay/rules.ts. No money moves from this page.
import Link from "next/link";
import wide from "../_portal/wide.module.css";
import phone from "../_portal/phone.module.css";
import { tellApart } from "@/lib/admin/portal/apart";
import { adb, rows as read } from "@/lib/admin/portal/db";
import { schoolStaff } from "@/lib/admin/portal/school-staff";
import { loadTutorPay, type PaySession } from "@/lib/tutor-pay/load";
import { PAY_WORDS, type PayState } from "@/lib/tutor-pay/rules";
import {
  Avatar,
  Chip,
  Empty,
  Figure,
  Figures,
  Fold,
  Pane,
  Row,
  Rows,
  money,
  show,
  ui,
  type Tone,
} from "../_portal/ui";
import { yearOf } from "@/lib/admin/portal/year";
import { ApproveAll, RateEditor, SessionPay, ApprovalSetting } from "./PayControls";

const TZ = "America/Chicago";
const dayOf = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    timeZone: TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
    ...yearOf(iso),
  });
const hoursOf = (h: number | null) => (h === null ? null : h === 1 ? "1 hour" : `${h} hours`);

const TONE: Record<PayState, Tone> = {
  none: undefined,
  ready: "warn",
  approved: "good",
  held: "bad",
  sending: undefined,
  paid: "good",
};

/** One session. Its buttons sit beside it on a wide screen and drop under it on a phone. */
function SessionRow({ s }: { s: PaySession }) {
  return (
    <div
      className={phone.pay}
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "flex-end",
      }}
    >
      <div style={{ flex: "1 1 250px", minWidth: 0 }}>
        <Row
          title={s.who}
          detail={[dayOf(s.at), hoursOf(s.hours), s.missed && "didn't come"]
            .filter(Boolean)
            .join(", ")}
          end={
            <>
              {s.amount !== null && <b>{money(s.amount)}</b>}
              <Chip tone={TONE[s.state]}>{PAY_WORDS[s.state]}</Chip>
            </>
          }
        />
      </div>
      <span className={`${ui.actions} ${wide.presses}`}>
        <SessionPay sessionId={s.id} state={s.state} />
      </span>
    </div>
  );
}

export default async function TutorPay({ now }: { now: number }) {
  const [d, school] = await Promise.all([loadTutorPay(now), schoolStaff()]);
  const t = d.totals;
  // pay waiting on him stands first (load.ts), then pay a tutor can send: approving one does not lose it
  // among a hundred names
  const rank = (p: (typeof d.tutors)[number]) => (p.totals.waiting ? 2 : p.totals.approved ? 1 : 0);
  // a school pays its own teachers: one is here only when we taught with them too
  const ours = d.tutors.filter((p) => !school.has(p.id) || p.sessions.length > 0);
  const twins = ours.filter((p) => ours.some((o) => o.id !== p.id && o.name === p.name));
  const emails = new Map(
    twins.length
      ? (
          await read<{ id: string; email: string | null }>(
            adb()
              .from("users")
              .select("id, email")
              .in(
                "id",
                twins.slice(0, 200).map((p) => p.id)
              )
          )
        ).map((u) => [u.id, u.email])
      : []
  );
  const tutors = tellApart(ours, (p) => emails.get(p.id)).sort((a, b) => rank(b) - rank(a));
  return (
    <div className={ui.stack}>
      <Pane
        title="Tutor pay"
        action={<ApprovalSetting on={d.needsApproval} ready={t.ready ? money(t.ready) : null} />}
      >
        <Figures n={4}>
          <Figure
            label="Ready"
            value={money(t.ready)}
            note={
              t.waiting === 1 ? "1 session waits on you" : `${show(t.waiting)} sessions wait on you`
            }
            tone={t.waiting ? "warn" : undefined}
          />
          <Figure label="Approved" value={money(t.approved)} note="The tutor can pay it out" />
          <Figure label="On hold" value={money(t.held)} tone={t.held ? "bad" : undefined} />
          <Figure label="Paid" value={money(t.paid + t.sending)} note="Last 4 months" />
        </Figures>
      </Pane>

      {tutors.length === 0 ? (
        <Pane>
          <Empty title="No tutors yet">Make someone a tutor on their page in People.</Empty>
        </Pane>
      ) : (
        <div className={ui.cols}>
          {tutors.map((tutor) => (
            <Fold
              key={tutor.id}
              title={tutor.name}
              open={tutor.totals.waiting > 0}
              hint={
                tutor.totals.waiting
                  ? `${money(tutor.totals.ready)} ready`
                  : tutor.totals.approved
                    ? `${money(tutor.totals.approved)} approved`
                    : tutor.rate === null
                      ? "No rate"
                      : `${money(tutor.rate)} an hour`
              }
            >
              <div className={`${ui.actions} ${wide.pay}`}>
                <span className={ui.actions}>
                  <Avatar name={tutor.name} role="tutor" />
                  <RateEditor tutorId={tutor.id} rate={tutor.rate} />
                  <Link className={ui.link} href={`/admin/people/${tutor.id}`}>
                    Open their page
                  </Link>
                </span>
                {tutor.totals.waiting > 0 && (
                  <ApproveAll
                    tutorId={tutor.id}
                    count={tutor.totals.waiting}
                    amount={money(tutor.totals.ready)}
                  />
                )}
              </div>
              {!tutor.bank && (
                <p className={ui.note}>No bank set up yet, so this tutor cannot pay out.</p>
              )}
              {tutor.sessions.length === 0 ? (
                <Empty title="No pay yet">A session shows here once its status has gone out.</Empty>
              ) : (
                <Rows label={`${tutor.name}'s sessions`}>
                  {tutor.sessions.map((s) => (
                    <SessionRow key={s.id} s={s} />
                  ))}
                </Rows>
              )}
            </Fold>
          ))}
        </div>
      )}

      <p className={`${ui.note} ${ui.onSky}`}>
        {d.needsApproval
          ? "A session is ready once its status has gone to the parents. Nothing is paid until you approve it and the tutor presses Pay out."
          : "A session can be paid out by its tutor once its status has gone to the parents."}{" "}
        A new rate prices statuses sent from then on. Classes are not in pay yet.
      </p>
    </div>
  );
}
