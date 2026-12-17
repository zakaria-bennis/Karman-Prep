"use client";

// Account: the parent's own things, made of the student Settings' springy controls
// (settingsControls.tsx). Money first (the research's third pain was billing surprises):
//   Seats      a paid Cohort seat whose student is not connected yet (LinkFirst's own card)
//   Buy        with ?buy=<package> and two or more students: which one the Private hours are for
//   Plan       the open child's plan, its state, Private hours (buy or top up for that child),
//              payments with receipts, and Stripe. For the parent who pays a renewing Practice or
//              Pro plan, the student's own billing rows follow (OwnBilling, naming the child):
//              change plan, card, receipts and cancel; the payments and Stripe link show otherwise
//   Students   every child connected, a link to send a new one, a code from a student's invite
//   Parents    who else follows the open child (up to four)
//   Updates    the daily email's time and zone, and the instant alerts
//   Look       light or dark; sign out
import { CHECKOUT_NOTICES, noticeOf } from "@/lib/checkout/notices";
import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Group, Row, Seg, Toggle } from "@/app/dashboard/student/_portal/settingsControls";
import { useSignOut } from "@/app/dashboard/student/_portal/useSignOut";
import { useSendStudentLink } from "@/components/parent/useSendStudentLink";
import { FINDER_PARENT } from "@/app/onboarding/_steps/shared";
import { CONTACT, PRIVATE_PACKAGES } from "@/lib/marketing/offer";
import {
  DAILY_EMAIL_TIMES,
  DAILY_EMAIL_ZONES,
  dailyEmailTimeLabel,
  timeZoneLabel,
} from "@/lib/parent/daily-email-schedule";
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
          <a className={styles.go} href={buyHref(pkg.id, c.id)}>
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
  const { child, say, data, dark, refresh } = useParent();
  const [opening, start] = useTransition();
  if (!child) return null;
  const b = child.billing;
  // the parent who pays: Karman's own billing rows for a renewing plan, and the payments and
  // Stripe's link for anything else (a Cohort seat, Private hours)
  const own = b.canManage && !data.parent.isAdmin;
  const billing = (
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
                <a className={styles.glassBtn} href={p.receiptUrl} target="_blank" rel="noreferrer">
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
          className={styles.go}
          disabled={opening}
          onClick={() =>
            start(async () => {
              const r = await openBillingAction(child.id).catch(failed);
              if (r.ok && r.url) window.location.assign(r.url);
              else say(r.text, false);
            })
          }
        >
          {opening ? "Opening" : "Card and invoices"}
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
      <b className={styles.pillState}>{b.status ? (STATUS[b.status] ?? b.status) : "Active"}</b>
    </Row>
  );
  const hoursOpen =
    data.children.some((c) => c.id === child.id && c.hours === "open") && !data.parent.isAdmin;
  const satPassed =
    data.children.some((c) => c.id === child.id && c.hours === "sat-date") && !data.parent.isAdmin;
  const extras = (
    <>
      {child.guaranteed && <Row name="Score guarantee" note="Included" />}
      {child.hours && (
        <Row
          name="Hours left"
          note={`${Math.round(child.hours.left * 2) / 2} of ${Math.round(child.hours.total * 2) / 2}`}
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
            <a className={styles.go} href={buyHref(p.id, child.id)}>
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
  const more = child.guaranteed || !!child.hours || satPassed || hoursOpen;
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
        onChanged={refresh}
      />
      {more && <Group>{extras}</Group>}
    </>
  );
}

function Students() {
  const { data, say, refresh } = useParent();
  const W = FINDER_PARENT.plan;
  const { state, send } = useSendStudentLink(W.message);
  const [sure, setSure] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const waiting = data.invites.filter((i) => i.status === "waiting");
  if (data.parent.isAdmin) return null;
  return (
    <Group title="Students">
      {data.children.map((c) => (
        <Row key={c.id} name={c.name}>
          <button
            type="button"
            className={styles.quiet}
            data-tone={sure === c.id ? "ruby" : undefined}
            disabled={busy}
            onClick={() => {
              if (sure !== c.id) return setSure(c.id);
              start(async () => {
                const r = await disconnectStudentAction(c.id).catch(failed);
                // the address no longer names the child just disconnected, so the page that
                // follows does not say they aren't connected
                if (r.ok) {
                  const url = new URL(window.location.href);
                  url.searchParams.delete("child");
                  window.history.replaceState(null, "", url);
                }
                say(r.text, r.ok);
                setSure(null);
                refresh();
              });
            }}
          >
            {sure === c.id ? "Tap again to disconnect" : "Disconnect"}
          </button>
        </Row>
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
            className={styles.quiet}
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
      <div className={styles.stack}>
        <button
          type="button"
          className={styles.go}
          disabled={state.kind === "busy"}
          onClick={() => void send().then(refresh)}
        >
          {state.kind === "busy"
            ? W.busy
            : data.children.length
              ? "Send a link to another student"
              : W.send}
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
        <CodeForm />
      </div>
    </Group>
  );
}

function Parents() {
  const { child } = useParent();
  if (!child) return null;
  return (
    <Group title="Parents">
      {child.parents.map((p) => (
        <Row key={p.id} name={p.me ? `${p.name} (you)` : p.name} />
      ))}
      <p className={styles.small}>
        {child.parents.length} of {MAX_PARENTS}.{" "}
        {child.parents.length < MAX_PARENTS ? `Add one from ${child.firstName}'s Settings` : ""}
      </p>
    </Group>
  );
}

function Updates() {
  const { data, child, say } = useParent();
  const [time, setTime] = useState<string>(data.settings.dailyTime ?? "off");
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
  return (
    <Group title="Updates">
      {(!child || child.daily) && (
        <>
          <Row name="Daily email" note="The day's practice and the tutor's note">
            <Toggle
              label="Daily email"
              on={time !== "off"}
              onChange={(on) => {
                const next = on ? "19:30" : "off";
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
                  value={time}
                  onChange={(e) => {
                    setTime(e.target.value);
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

function Look() {
  const { dark, setDark, data } = useParent();
  const { signOut, leaving } = useSignOut();
  return (
    <Group title="You">
      <Row name={data.parent.firstName ?? "Parent"} note={data.parent.email ?? undefined} />
      <Row name="Appearance">
        <Seg
          label="Appearance"
          value={dark ? "dark" : "light"}
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
          onChange={(v) => setDark(v === "dark")}
        />
      </Row>
      <button type="button" className={styles.quiet} disabled={leaving} onClick={signOut}>
        {leaving ? "Signing out" : "Sign out"}
      </button>
    </Group>
  );
}

/** Why a purchase was refused, when checkout sent the parent back here (?said=). */
function Said() {
  const said = noticeOf(useSearchParams().get("said"));
  return said ? <p className={styles.small}>{said}</p> : null;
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
        {child && <Plan />}
        <Students />
        {child && <Parents />}
      </div>
      <div className={styles.accountCol}>
        <Updates />
        <Look />
      </div>
    </div>
  );
}
