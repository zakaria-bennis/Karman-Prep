// Money, Tutor pay (founder, 2026-12-02): each tutor's rate, and their sessions with where the pay
// stands. Ready waits on him; Approved is what the tutor can pay out; Paid has reached their bank.
// Rules: src/lib/tutor-pay/rules.ts. No money moves from this page.
import { loadTutorPay, type PaySession } from "@/lib/tutor-pay/load";
import { HELD_WORDS, PAY_WORDS, type PayState } from "@/lib/tutor-pay/rules";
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
import { ApproveAll, RateEditor, SessionPay, ApprovalSetting } from "./PayControls";

const TZ = "America/Chicago";
const dayOf = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    timeZone: TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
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

/** The rates that Approve all says yes to. */
const ratesOf = (sessions: readonly PaySession[]) => {
  const rates = new Set(sessions.flatMap((s) => (s.state === "ready" ? (s.rate ?? []) : [])));
  const words = [...rates].sort((a, b) => a - b).map((r) => money(r));
  return words.length ? `At ${new Intl.ListFormat("en-US").format(words)} an hour` : null;
};

/** One session. Its buttons sit beside it on a wide screen and drop under it on a phone. */
function SessionRow({ s }: { s: PaySession }) {
  return (
    <div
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
          detail={[
            dayOf(s.at),
            hoursOf(s.hours),
            s.missed && "didn't come",
            s.nobody && "nobody came",
            s.heldFor && HELD_WORDS[s.heldFor],
          ]
            .filter(Boolean)
            .join(", ")}
          end={
            <>
              {s.rate !== null && <small>{money(s.rate)} an hour</small>}
              {s.amount !== null && <b>{money(s.amount)}</b>}
              <Chip tone={TONE[s.state]}>{PAY_WORDS[s.state]}</Chip>
            </>
          }
        />
      </div>
      <span className={ui.actions} style={{ paddingBottom: 4 }}>
        <SessionPay sessionId={s.id} state={s.state} />
      </span>
    </div>
  );
}

export default async function TutorPay({ now }: { now: number }) {
  const d = await loadTutorPay(now);
  const t = d.totals;
  return (
    <div className={ui.stack}>
      <Pane title="Tutor pay" action={<ApprovalSetting on={d.needsApproval} />}>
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

      {d.tutors.length === 0 ? (
        <Pane>
          <Empty title="No tutors yet">Make someone a tutor on their page in People.</Empty>
        </Pane>
      ) : (
        <div className={ui.cols}>
          {d.tutors.map((tutor) => (
            <Fold
              key={tutor.id}
              title={tutor.name}
              open={tutor.totals.waiting > 0}
              hint={
                tutor.totals.waiting
                  ? `${money(tutor.totals.ready)} ready`
                  : tutor.rate === null
                    ? "No rate"
                    : `${money(tutor.rate)} an hour`
              }
            >
              <div className={ui.actions} style={{ justifyContent: "space-between" }}>
                <span className={ui.actions}>
                  <Avatar name={tutor.name} role="tutor" />
                  <RateEditor tutorId={tutor.id} rate={tutor.rate} />
                </span>
                {tutor.totals.waiting > 0 && (
                  <span className={ui.actions}>
                    <small>{ratesOf(tutor.sessions)}</small>
                    <ApproveAll tutorId={tutor.id} count={tutor.totals.waiting} />
                  </span>
                )}
              </div>
              {tutor.school ? (
                <p className={ui.note}>
                  On a school&apos;s staff, so the site doesn&apos;t pay them.
                </p>
              ) : tutor.left ? (
                <p className={ui.note}>Not a tutor here now, so they can&apos;t pay out.</p>
              ) : (
                !tutor.bank && (
                  <p className={ui.note}>No bank set up yet, so this tutor cannot pay out.</p>
                )
              )}
              {tutor.sessions.length === 0 ? (
                <Empty title="No pay yet">
                  A session shows here once its status has gone out, a class once its attendance is
                  taken, and a workshop once its tutor says it was held.
                </Empty>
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

      {d.unpaid === null ? (
        <Pane title="Classes and workshops not in pay">
          <p className={ui.note}>They could not be read. Try again in a minute.</p>
        </Pane>
      ) : (
        d.unpaid.length > 0 && (
          <Fold title="Classes and workshops not in pay" hint={show(d.unpaid.length)}>
            <Rows label="Classes and workshops not in pay">
              {d.unpaid.map((c) => (
                <Row
                  key={c.id}
                  href={c.href}
                  title={c.name}
                  detail={[dayOf(c.at), d.tutors.find((p) => p.id === c.tutorId)?.name]
                    .filter(Boolean)
                    .join(", ")}
                  end={<Chip>{c.why}</Chip>}
                />
              ))}
            </Rows>
          </Fold>
        )
      )}

      <p className={ui.note}>
        {d.needsApproval
          ? "A session is ready once its status has gone to the parents, a class once its attendance is taken, and a workshop once its tutor says it was held. Nothing is paid until you approve it and the tutor presses Pay out."
          : "A session can be paid out by its tutor once its status has gone to the parents, a class once its attendance is taken, and a workshop once its tutor says it was held."}{" "}
        A new rate prices statuses sent, and classes and workshops that begin from then on.
      </p>
    </div>
  );
}
