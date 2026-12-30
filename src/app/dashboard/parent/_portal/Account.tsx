"use client";

// Account: the parent's own things, made of the student Settings' springy controls
// (settingsControls.tsx). Money first (the research's third pain was billing surprises):
//   Seats      a paid Cohort seat whose student is not connected yet (LinkFirst's own card)
//   Buy        with ?buy=<package> and two or more students: which one the Private hours are for
//   Plan       the open child's plan, its state, Private hours (buy or top up for that child),
//              payments with receipts, and Stripe. For the parent who pays a Pro plan, the
//              student's own billing rows follow (OwnBilling, naming the child): card, receipts
//              and cancel; the payments and Stripe link show otherwise
//   Students   every child connected, a link to send a new one, a code from a student's invite
//   Parents    who else follows the open child (up to four)
//   Updates    the daily email's time and zone, and the instant alerts
//   You        name, ways to sign in, light or dark, support, delete, sign out (portal-kit/You.tsx)
// A child on Free has one button the others do not: Get Pro, to the page a student's own link opens.
import { CHECKOUT_NOTICES, noticeOf } from "@/lib/checkout/notices";
import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Pill, kit } from "@/components/portal-kit/kit";
import { You } from "@/components/portal-kit/You";
import list from "@/components/portal-kit/select.module.css";
import { UNREAD_WORDS } from "@/app/dashboard/student/_portal/DidntLoad";
import { SkySwitch } from "@/components/shared/SkySwitch";
import { Group, Row, Say, Toggle } from "@/app/dashboard/student/_portal/settingsControls";
import { useSignOut } from "@/app/dashboard/student/_portal/useSignOut";
import { useSendStudentLink } from "@/components/parent/useSendStudentLink";
import { FINDER_PARENT } from "@/app/onboarding/_steps/shared";
import { CONTACT, PRIVATE_PACKAGES, PRO_PLAN } from "@/lib/marketing/offer";
import {
  DAILY_EMAIL_TIMES,
  DEFAULT_DAILY_EMAIL_TIME,
  DAILY_EMAIL_ZONES,
  dailyEmailTimeLabel,
  timeZoneLabel,
} from "@/lib/parent/daily-email-schedule";
import { childWaitsLine } from "@/lib/plans/opening-words";
import { MAX_PARENTS } from "@/lib/parent/view";
import { openBillingAction, saveAlertsAction, saveDailyEmailAction } from "../actions";
import { cancelStudentInviteAction, disconnectStudentAction } from "../invite-actions";
import { CodeForm, SeatLink } from "./LinkFirst";
import { dateOf } from "./bits";
import { useParent } from "./context";
import { OwnBilling } from "@/app/dashboard/student/_portal/billing/OwnBilling";
import styles from "./styles";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import settings from "@/app/dashboard/student/_portal/settings.module.css";

/** A server action that threw (the network, the database): said on the page, never the error page. */
const AGAIN = "That didn't go through. Try again in a minute.";
const failed = () => ({ ok: false as const, text: AGAIN, url: undefined });

const STATUS: Record<string, string> = {
  active: "Active",
  trialing: "Active",
  past_due: "Payment due",
  paused: "Paused",
  canceled: "Canceled",
  incomplete: "Waiting for payment",
};

/** Private hours are bought for a connected student and land on the student's account (founder,
 *  2026-12-02; src/lib/checkout/for-student.ts). */
const buyHref = (planId: string, studentId: string) =>
  `/checkout/start?plan=${planId}&for=${studentId}`;

/** A package named in ?buy= (checkout sends a parent with two or more students here to pick one). */
function useBuy(): (typeof PRIVATE_PACKAGES)[number] | null {
  const asked = useSearchParams().get("buy");
  return PRIVATE_PACKAGES.find((p) => p.id === asked) ?? null;
}

function WhoFor() {
  const { data } = useParent();
  const pkg = useBuy();
  // a Cohort student, or one whose SAT date has passed, is not offered Private hours
  const open = data.children.filter((c) => c.hours === "open");
  if (!pkg || open.length < 2 || data.parent.isAdmin) return null;
  return (
    <Group title="Who are the hours for?">
      {open.map((c) => (
        <Row key={c.id} name={c.name} note={pkg.name}>
          <a className={kit.quiet} href={buyHref(pkg.id, c.id)}>
            Choose
          </a>
        </Row>
      ))}
    </Group>
  );
}

const money = (cents: number) =>
  `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0 })}`;

function Plan() {
  const { child, say, data, dark } = useParent();
  const [opening, start] = useTransition();
  if (!child) return null;
  const b = child.billing;
  // the parent who pays: Karman's own billing rows for a renewing plan, and the payments and
  // Stripe's link for anything else (a Cohort seat, Private hours)
  const own = b.canManage && !data.parent.isAdmin;
  const billing = child.failed.includes("billing") ? (
    <Say tone="problem">{UNREAD_WORDS}</Say>
  ) : (
    <>
      {b.payments.length > 0 && (
        <ul className={styles.payments} aria-label="Payments">
          {b.payments.map((p) => (
            <li key={p.id}>
              <span>
                {p.label}
                <small>{dateOf(p.at)}</small>
              </span>
              <b>
                {money(p.cents)}
                {p.refunded && <small>Refunded</small>}
              </b>
              {p.receiptUrl && (
                <a className={kit.quiet} href={p.receiptUrl} target="_blank" rel="noreferrer">
                  Receipt
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
      {b.canManage ? (
        <button
          type="button"
          className={`${kit.quiet} ${styles.fill}`}
          aria-busy={opening || undefined}
          disabled={opening}
          onClick={() =>
            start(async () => {
              const r = await openBillingAction(child.id).catch(failed);
              if (r.ok && r.url) window.location.assign(r.url);
              else say(r.text, false);
            })
          }
        >
          Card and invoices
        </button>
      ) : (
        <p className={styles.small}>
          Billing: <a href={`mailto:${CONTACT.billing}`}>{CONTACT.billing}</a>
        </p>
      )}
    </>
  );
  const planRow = (
    <Row name={child.planName} note={child.firstName}>
      {child.pay ? (
        // on Free: the same page a student's own link opens (/join/pay), on this parent's card
        <a className={kit.go} href={child.pay}>
          Get {PRO_PLAN.name}
        </a>
      ) : (
        <Pill tone={b.status === "past_due" || b.status === "incomplete" ? "bad" : "good"}>
          {b.status ? (STATUS[b.status] ?? b.status) : "Active"}
        </Pill>
      )}
    </Row>
  );
  const hoursOpen =
    data.children.some((c) => c.id === child.id && c.hours === "open") && !data.parent.isAdmin;
  const satPassed =
    data.children.some((c) => c.id === child.id && c.hours === "sat-date") && !data.parent.isAdmin;
  const extras = (
    <>
      {child.cohortOpens && <Row name="Cohort" note={childWaitsLine(child.cohortOpens.at)} />}
      {child.proUntil && <p className={styles.small}>{child.proUntil}</p>}
      {child.guaranteed && <Row name="Score guarantee" note="Included" />}
      {child.hours && (
        <Row
          name="Hours left"
          note={`${Math.round(child.hours.left * 2) / 2} of ${Math.round(child.hours.total * 2) / 2}${child.hours.booked ? `, ${Math.round(child.hours.booked * 2) / 2} booked` : ""}`}
        />
      )}
      {/* a student on the Cohort now, or whose SAT date has passed, is not offered Private hours (the
          checks checkout refuses with); an admin looking through a family's eyes buys nothing */}
      {satPassed && <p className={styles.small}>{CHECKOUT_NOTICES["sat-date-parent"]}</p>}
      {hoursOpen &&
        PRIVATE_PACKAGES.map((p) => (
          <Row
            key={p.id}
            name={p.name}
            note={`${p.hours} hours for ${child.firstName}, ${money(p.price * 100)}`}
          >
            <a className={kit.quiet} href={buyHref(p.id, child.id)}>
              Buy
            </a>
          </Row>
        ))}
    </>
  );
  if (!own)
    return (
      <Group title="Plan">
        {planRow}
        {extras}
        {billing}
      </Group>
    );
  // the payer: Karman's own Plan card names the plan, so it is not said twice; the hours and
  // Private packages follow it
  const more =
    !!child.cohortOpens ||
    !!child.proUntil ||
    child.guaranteed ||
    !!child.hours ||
    satPassed ||
    hoursOpen;
  return (
    <>
      <OwnBilling
        key={child.id}
        child={child.id}
        real
        dark={dark}
        fallback={
          <Group title="Plan">
            {planRow}
            {billing}
          </Group>
        }
      />
      {more && <Group>{extras}</Group>}
    </>
  );
}

/** One connected student. Disconnecting is asked once, as everywhere in Settings. */
function Student({ id, name }: { id: string; name: string }) {
  const { say, refresh } = useParent();
  const [sure, setSure] = useState(false);
  const [busy, start] = useTransition();
  const disconnect = () =>
    start(async () => {
      const r = await disconnectStudentAction(id).catch(failed);
      // the address no longer names the child just disconnected, so the page that follows does not
      // say they aren't connected
      if (r.ok) {
        const url = new URL(window.location.href);
        url.searchParams.delete("child");
        window.history.replaceState(null, "", url);
      }
      say(r.text, r.ok);
      setSure(false);
      refresh();
    });
  return (
    <>
      <Row name={name}>
        {!sure && (
          <button type="button" className={kit.quiet} onClick={() => setSure(true)}>
            Disconnect
          </button>
        )}
      </Row>
      {sure && (
        <div className={styles.sure}>
          <Say>You stop seeing {name}&rsquo;s practice.</Say>
          <button type="button" className={kit.quiet} onClick={() => setSure(false)}>
            Keep
          </button>
          <button
            type="button"
            className={kit.danger}
            aria-busy={busy || undefined}
            disabled={busy}
            onClick={disconnect}
          >
            Disconnect
          </button>
        </div>
      )}
    </>
  );
}

function Students() {
  const { data, say, refresh } = useParent();
  const W = FINDER_PARENT.plan;
  const { state, send } = useSendStudentLink(W.message);
  const [busy, start] = useTransition();
  const waiting = data.invites.filter((i) => i.status === "waiting");
  if (data.parent.isAdmin) return null;
  const many = data.children.length > 0;
  return (
    <Group title="Students">
      {data.children.map((c) => (
        <Student key={c.id} id={c.id} name={c.name} />
      ))}
      {data.waiting.map((w) => (
        <Row
          key={`${w.studentFirstName}-${w.expiresAt}`}
          name={w.studentFirstName}
          note="Waiting for them to confirm"
        />
      ))}
      {waiting.map((i) => (
        <Row key={i.id} name="Link sent" note={`Works until ${dateOf(i.expiresAt)}`}>
          <button
            type="button"
            className={kit.quiet}
            data-now
            disabled={busy}
            onClick={() =>
              start(async () => {
                const r = await cancelStudentInviteAction(i.id).catch(failed);
                say(r.text, r.ok);
                refresh();
              })
            }
          >
            Cancel
          </button>
        </Row>
      ))}
      {data.failed.includes("links") && <Say tone="problem">{UNREAD_WORDS}</Say>}
      <div className={styles.stack}>
        <button
          type="button"
          className={many ? kit.quiet : kit.go}
          aria-busy={state.kind === "busy" || undefined}
          data-now
          disabled={state.kind === "busy"}
          onClick={() => void send().then(refresh)}
        >
          {many ? "Add another student" : W.send}
        </button>
        {(state.kind === "sent" || state.kind === "copied") && (
          <Say tone="done">{state.kind === "sent" ? W.shared : W.sent}</Say>
        )}
        {state.kind === "error" && <Say tone="problem">{state.text}</Say>}
        {state.kind === "ready" && (
          <input
            className={styles.input}
            readOnly
            aria-label={W.link}
            value={state.url}
            onFocus={(e) => e.currentTarget.select()}
          />
        )}
        <CodeForm />
      </div>
    </Group>
  );
}

function Parents() {
  const { child } = useParent();
  if (!child) return null;
  const room = child.parents.length < MAX_PARENTS;
  return (
    <Group title="Parents">
      {child.failed.includes("parents") ? (
        <Say tone="problem">{UNREAD_WORDS}</Say>
      ) : (
        <>
          {child.parents.map((p) => (
            <Row key={p.id} name={p.me ? `${p.name} (you)` : p.name} />
          ))}
          {room && <Say>{child.firstName} can invite another in their Settings.</Say>}
        </>
      )}
    </Group>
  );
}

function Updates() {
  const { data, child, say } = useParent();
  const [time, setTime] = useState<string>(data.settings.dailyTime ?? "off");
  // switched off and on again, it goes back to the time they had
  const [had, setHad] = useState<string>(data.settings.dailyTime ?? DEFAULT_DAILY_EMAIL_TIME);
  const [zone, setZone] = useState(data.settings.zone);
  const [alerts, setAlerts] = useState(data.settings.alerts);
  const zones: string[] = (DAILY_EMAIL_ZONES as readonly string[]).includes(zone)
    ? [...DAILY_EMAIL_ZONES]
    : [zone, ...DAILY_EMAIL_ZONES];
  // a save that fails puts the control back, so it never shows a setting that was not kept
  const saveEmail = async (next: { time: string; zone: string }) => {
    const before = { time, zone };
    const r = await saveDailyEmailAction(next).catch(failed);
    say(r.text, r.ok);
    if (!r.ok) {
      setTime(before.time);
      setZone(before.zone);
    }
  };
  const saveAlerts = async (next: typeof alerts) => {
    const before = alerts;
    setAlerts(next);
    const r = await saveAlertsAction(next).catch(failed);
    say(r.text, r.ok);
    if (!r.ok) setAlerts(before);
  };
  // the choices shown would be a guess, and saving one would keep it
  if (data.failed.includes("settings"))
    return (
      <Group title="Updates">
        <Say tone="problem">{UNREAD_WORDS}</Say>
      </Group>
    );
  return (
    <Group title="Updates">
      {(!child || child.daily) && (
        <>
          <Row name="Daily email" note="On study days">
            <Toggle
              label="Daily email"
              on={time !== "off"}
              onChange={(on) => {
                const next = on ? had : "off";
                setTime(next);
                void saveEmail({ time: next, zone });
              }}
            />
          </Row>
          {time !== "off" && (
            <div className={styles.selects}>
              <label>
                <span>Time</span>
                <select
                  className={list.select}
                  value={time}
                  onChange={(e) => {
                    setTime(e.target.value);
                    setHad(e.target.value);
                    void saveEmail({ time: e.target.value, zone });
                  }}
                >
                  {DAILY_EMAIL_TIMES.map((t) => (
                    <option key={t} value={t}>
                      {dailyEmailTimeLabel(t)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Time zone</span>
                <select
                  className={list.select}
                  value={zone}
                  onChange={(e) => {
                    setZone(e.target.value);
                    void saveEmail({ time, zone: e.target.value });
                  }}
                >
                  {zones.map((z) => (
                    <option key={z} value={z}>
                      {timeZoneLabel(z)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </>
      )}
      <Row name="Homework late">
        <Toggle
          label="Alert when homework is late"
          on={alerts.lateHomework}
          onChange={(on) => void saveAlerts({ ...alerts, lateHomework: on })}
        />
      </Row>
      <Row name="Session missed">
        <Toggle
          label="Alert when a session is missed"
          on={alerts.missedSession}
          onChange={(on) => void saveAlerts({ ...alerts, missedSession: on })}
        />
      </Row>
    </Group>
  );
}

function Yours() {
  const { dark, setDark } = useParent();
  const { signOut, leaving } = useSignOut();
  return (
    <You
      end={
        <button
          type="button"
          className={`${kit.quiet} ${styles.fill}`}
          aria-busy={leaving || undefined}
          disabled={leaving}
          onClick={signOut}
        >
          {leaving ? "Signing out" : "Sign out"}
        </button>
      }
    >
      <Row name="Appearance">
        <SkySwitch dark={dark} onDark={setDark} />
      </Row>
    </You>
  );
}

/** Why a purchase was refused, when checkout sent the parent back here (?said=). */
function Said() {
  const said = noticeOf(useSearchParams().get("said"));
  return said ? <Say tone="problem">{said}</Say> : null;
}

export function Account() {
  const { child, data } = useParent();
  return (
    <div className={`${lib.library} ${settings.settings} ${styles.account}`}>
      <div className={styles.accountCol}>
        <Said />
        {/* a paid seat whose student is not connected: with no student at all, Home shows it */}
        <WhoFor />
        {child && data.seats.map((s, i) => <SeatLink key={s.path ?? `${s.name}-${i}`} seat={s} />)}
        {data.failed.includes("seats") && (
          <Group title="Seats">
            <Say tone="problem">{UNREAD_WORDS}</Say>
          </Group>
        )}
        {child && <Plan />}
        <Updates />
      </div>
      <div className={styles.accountCol}>
        <Yours />
        <Students />
        {child && <Parents />}
      </div>
    </div>
  );
}
