"use client";

// Account: the parent's own things, made of the student Settings' springy controls
// (settingsControls.tsx). Money first (the research's third pain was billing surprises):
//   Seats      a paid Cohort seat whose student is not connected yet (LinkFirst's own card)
//   Buy        with ?buy=<package> and two or more students: which one the Private hours are for
//   Plan       the open child's plan, its state, Private hours (buy or top up for that child),
//              payments with receipts, and Stripe. For the parent who pays a Pro plan, the
//              student's own billing rows follow (OwnBilling, naming the child): card, receipts
//              and cancel; the payments and Stripe link show otherwise
//   StillPaying  a running plan they pay for whose student is not connected
//   Students   every child connected, a link to send a new one, a code from a student's invite
//   Parents    who else follows the open child (up to four)
//   Updates    the daily email's time and zone, and the instant alerts
//   You        name, ways to sign in, light or dark, support, delete, sign out (portal-kit/You.tsx)
// A child on Free has one button the others do not: Get Pro, to the page a student's own link opens. While a
// child's school's time runs, nothing is for sale for them (school/offers.ts).
import { PARENT_CHOICES, type ParentChoice } from "@/lib/mail/parent-choices";
import { CHECKOUT_NOTICES, noticeOf } from "@/lib/checkout/notices";
import { useSearchParams } from "next/navigation";
import { billingTermSchema } from "@/lib/integrations/stripe/schemas";
import { useEffect, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { Pill, kit } from "@/components/portal-kit/kit";
import { You } from "@/components/portal-kit/You";
import list from "@/components/portal-kit/select.module.css";
import { UNREAD_WORDS } from "@/app/dashboard/student/_portal/DidntLoad";
import { SkySwitch } from "@/components/shared/SkySwitch";
import { Group, Row, Say, Toggle } from "@/app/dashboard/student/_portal/settingsControls";
import { useSignOut } from "@/app/dashboard/student/_portal/useSignOut";
import { CONTACT, PRIVATE_PACKAGES, PRO_PLAN } from "@/lib/marketing/offer";
import {
  DAILY_EMAIL_TIMES,
  DEFAULT_DAILY_EMAIL_TIME,
  DAILY_EMAIL_ZONES,
  dailyEmailTimeLabel,
  timeZoneLabel,
} from "@/lib/parent/daily-email-schedule";
import { childWaitsLine } from "@/lib/plans/opening-words";
import { MAX_PARENTS, childLabels, type ChildView } from "@/lib/parent/view";
import {
  chooseMailAction,
  openBillingAction,
  saveAlertsAction,
  saveDailyEmailAction,
} from "../actions";
import {
  cancelClaimAction,
  cancelStudentInviteAction,
  disconnectStudentAction,
} from "../invite-actions";
import { CodeForm, SeatBilling, SeatLink } from "./LinkFirst";
import { StillPaying } from "./StillPaying";
import { SendLink } from "./SendLink";
import { AskStudent } from "./AskStudent";
import { dateOf, timeOf } from "./bits";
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
  const open = data.children.filter((c) => c.hours === "open" || c.hours === "asked");
  // asked with one left too: the parent may have meant another child (checkout/for-student.ts)
  if (!pkg || data.children.length < 2 || data.parent.isAdmin) return null;
  return (
    <Group title="Who are the hours for?">
      {open.map((c) => (
        <Row key={c.id} name={c.name} note={pkg.name}>
          <a className={kit.quiet} href={buyHref(pkg.id, c.id)}>
            Choose
          </a>
        </Row>
      ))}
      {data.children
        .filter((c) => !open.includes(c))
        .map((c) => (
          <Row
            key={c.id}
            name={c.name}
            note={
              c.hours === "sat-date"
                ? "The SAT date has passed"
                : c.hours === "cohort"
                  ? CHECKOUT_NOTICES["cohort-hours"]
                  : "Private hours aren't offered right now"
            }
          />
        ))}
    </Group>
  );
}

const money = (cents: number) =>
  `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0 })}`;

function Plan() {
  const { child, say, data, dark } = useParent();
  const search = useSearchParams();
  // the length picked on Pricing goes along to the page that takes the payment
  const picked = billingTermSchema.safeParse(search.get("term")).data;
  const [opening, start] = useTransition();
  if (!child) return null;
  const b = child.billing;
  // the parent who pays for a running Pro plan: Karman's own billing rows. The payments and Stripe's
  // link for anything else (a Cohort seat, Private hours, a plan that has ended)
  const own = b.canManage && b.renewing && !data.parent.isAdmin;
  // a failed payment takes Pro away at once, and it is still the plan being paid for
  const owing = b.renewing && child.planId === "free" && !child.paused;
  // the running plan's own rows list its payments; these are the others
  const others = b.payments.filter((p) => !p.pro);
  const paymentRows = (rows: typeof b.payments) =>
    rows.length > 0 && (
      <ul className={styles.payments} aria-label="Payments">
        {rows.map((p) => (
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
    );
  // whoever pays needs it as much as a family that pays nothing yet
  const help = (
    <p className={styles.small}>
      Billing: <a href={`mailto:${CONTACT.billing}`}>{CONTACT.billing}</a>
    </p>
  );
  const billing = child.failed.includes("billing") ? (
    <Say tone="problem">{UNREAD_WORDS}</Say>
  ) : (
    <>
      {b.payments.length > 0 && <p className={styles.small}>Payments</p>}
      {paymentRows(b.payments)}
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
      ) : null}
      {help}
    </>
  );
  // the bill could not be read, and Free is what a plan with a failed payment looks like: say neither Free nor Get Pro
  const unsure = child.failed.includes("billing") && child.planId === "free" && !child.paused;
  // a Pro plan that has ended says nothing of the plan shown: tutoring paid after it read "Canceled"
  const state = b.renewing || b.status === "incomplete" ? b.status : null;
  const planRow = !unsure && (
    <Row name={owing ? PRO_PLAN.name : child.planName} note={child.firstName}>
      {child.pay ? (
        // on Free: the same page a student's own link opens (/join/pay), on this parent's card
        <a className={kit.go} href={`${child.pay}${picked ? `?term=${picked}` : ""}`}>
          Get {PRO_PLAN.name}
        </a>
      ) : child.planId === "free" && !owing && !child.paused ? null : (
        <Pill
          tone={child.paused || state === "past_due" || state === "incomplete" ? "bad" : "good"}
        >
          {child.paused ? STATUS.paused : state ? (STATUS[state] ?? state) : "Active"}
        </Pill>
      )}
    </Row>
  );
  const hoursOpen =
    data.children.some((c) => c.id === child.id && c.hours === "open") && !data.parent.isAdmin;
  // said once: a purchase refused for it has the same words at the top of the page
  const satPassed =
    search.get("said") !== "sat-date-parent" &&
    data.children.some((c) => c.id === child.id && c.hours === "sat-date") &&
    !data.parent.isAdmin;
  const pausedLine = child.paused && (
    <Say tone="problem">
      {child.firstName}&rsquo;s class is paused until the last payment is settled.
      {b.canManage && !own ? " Open Card and invoices to pay it." : ""}
    </Say>
  );
  const extras = (
    <>
      {child.cohortOpens && (
        <Row
          name="Cohort"
          note={[
            b.classWords,
            `${childWaitsLine(child.cohortOpens)}.`,
            "Its Guarantee page opens here then too.",
          ]
            .filter(Boolean)
            .join(" ")}
        />
      )}
      {b.toCome && !child.paused && <Row name="Cohort payments" note={b.toCome} />}
      {/* the seat's own card: the Pro plan's rows above, or another payer's, never open it */}
      {b.seatId && (b.toCome || child.paused) && (own || !b.canManage) && (
        <SeatBilling id={b.seatId} label="Card for the Cohort payments" />
      )}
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
            <a
              className={kit.quiet}
              href={buyHref(p.id, child.id)}
              aria-label={`Buy ${p.name} for ${child.firstName}`}
            >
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
        {child.planHeld && <p className={styles.small}>{child.planHeld}</p>}
        {pausedLine}
        {extras}
        {billing}
        {b.renewing && !b.canManage && (
          <p className={styles.small}>
            The payments and the card show only to the person who paid. If you paid with another
            email, the link in our email about the plan opens them.
          </p>
        )}
      </Group>
    );
  // the payer: Karman's own Plan card names the plan, so it is not said twice; the rest follows it
  return (
    <>
      <OwnBilling
        key={child.id}
        child={child.id}
        name={child.firstName}
        real
        dark={dark}
        fallback={
          <Group title="Plan">
            {planRow}
            {billing}
          </Group>
        }
      />
      <Group>
        {child.paused && (
          <Row name="Cohort">
            <Pill tone="bad">{STATUS.paused}</Pill>
          </Row>
        )}
        {pausedLine}
        {extras}
        {others.length > 0 && <p className={styles.small}>Payments</p>}
        {paymentRows(others)}
        {help}
      </Group>
    </>
  );
}

/** One connected student. Disconnecting is asked once, as everywhere in Settings. */
function Student({ id, name }: { id: string; name: string }) {
  const { child, say, refresh } = useParent();
  const [sure, setSure] = useState(false);
  const [busy, start] = useTransition();
  // known for the child on the page only
  const pays = child?.id === id && child.billing.canManage && child.billing.renewing;
  const asked = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  // the question opens under a phone's bar: it is brought to the middle, with the safe answer in hand
  useEffect(() => {
    if (!sure) return;
    asked.current?.scrollIntoView?.({ block: "center" });
    asked.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [sure]);
  const keep = () => {
    flushSync(() => setSure(false));
    opener.current?.focus();
  };
  const disconnect = () =>
    start(async () => {
      const r = await disconnectStudentAction(id).catch(failed);
      // the address no longer names the child just disconnected, so the page that follows does not
      // say they aren't connected
      if (r.ok && child?.id === id) {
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
          <button
            ref={opener}
            type="button"
            className={kit.quiet}
            aria-label={`Disconnect ${name}`}
            onClick={() => setSure(true)}
          >
            Disconnect
          </button>
        )}
      </Row>
      {sure && (
        <div
          ref={asked}
          className={styles.sure}
          role="group"
          aria-label={`Disconnect ${name}?`}
          onKeyDown={(e) => e.key === "Escape" && !busy && keep()}
        >
          <Say>
            You stop seeing {name}&rsquo;s practice until you connect again.{" "}
            {pays
              ? `You pay for their ${PRO_PLAN.name}, and it goes on until you cancel it. You find it here, under "Plans you pay for".`
              : "A plan you pay for goes on until you cancel it."}{" "}
            Receipts here come back when you connect again. Each was emailed to you too.
          </Say>
          <button type="button" className={kit.quiet} onClick={keep}>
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

/** When a request was sent, on the reader's own clock: "Request sent December 31 at 12:20 AM". */
const sentAt = (iso: string) =>
  `Request sent ${new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric" })} at ${timeOf(iso)}`;

function Students() {
  const { data, say, refresh } = useParent();
  const [busy, start] = useTransition();
  const waiting = data.invites.filter((i) => i.status === "waiting");
  const [canceled, setCanceled] = useState(0);
  if (data.parent.isAdmin) return null;
  const many = data.children.length > 0;
  // two with the same whole name carry the number they have at the top of the page
  const twins = childLabels(data.children.map((c) => ({ ...c, firstName: c.name })));
  return (
    <Group title="Students">
      {data.children.map((c) => (
        <Student key={c.id} id={c.id} name={twins.get(c.id) ?? c.name} />
      ))}
      {data.waiting.map((w) => (
        <Row key={w.id} name={w.studentFirstName} note={sentAt(w.sentAt)}>
          <button
            type="button"
            className={kit.quiet}
            data-now
            disabled={busy}
            onClick={() =>
              start(async () => {
                const r = await cancelClaimAction(w.id).catch(failed);
                say(r.text, r.ok);
                refresh();
              })
            }
          >
            Cancel
          </button>
          <AskStudent remind name={w.studentFirstName} />
        </Row>
      ))}
      {data.refused.map((r) => (
        <Row key={r.id} name={`${r.name ?? "Your student"} declined your request`} />
      ))}
      {waiting.map((i) => (
        <Row key={i.id} name={i.label ?? "Your student"} note={sentAt(i.createdAt)}>
          <button
            type="button"
            className={kit.quiet}
            data-now
            disabled={busy}
            onClick={() =>
              start(async () => {
                const r = await cancelStudentInviteAction(i.id).catch(failed);
                say(r.text, r.ok);
                // "Link copied" under the button was about this link
                if (r.ok) setCanceled((n) => n + 1);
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
        <SendLink key={canceled} className={many ? kit.quiet : kit.go} />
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
          {room && (
            <Row name="Another parent" note={`${child.firstName} invites them in Account`}>
              {/* on Free the student has no parent portal to invite anyone to */}
              {child.planId !== "free" && <AskStudent name={child.firstName} />}
            </Row>
          )}
        </>
      )}
    </Group>
  );
}

function Updates() {
  const { data, child, say, refresh } = useParent();
  const [time, setTime] = useState<string>(data.settings.dailyTime ?? "off");
  // switched off and on again, it goes back to the time they had
  const [had, setHad] = useState<string>(data.settings.dailyTime ?? DEFAULT_DAILY_EMAIL_TIME);
  const [zone, setZone] = useState(data.settings.zone);
  const [alerts, setAlerts] = useState(data.settings.alerts);
  const [off, setOff] = useState<readonly ParentChoice[]>(data.settings.mailsOff);
  const zones: string[] = (DAILY_EMAIL_ZONES as readonly string[]).includes(zone)
    ? [...DAILY_EMAIL_ZONES]
    : [zone, ...DAILY_EMAIL_ZONES];
  // a save that fails puts the control back, so it never shows a setting that was not kept
  const saveEmail = async (next: { time: string; zone: string }) => {
    const before = { time, zone };
    const r = await saveDailyEmailAction(next).catch(failed);
    say(r.text, r.ok);
    // Account opened again starts from the page's data, so that must hold what was saved
    if (r.ok) refresh();
    else {
      setTime(before.time);
      setZone(before.zone);
    }
  };
  const saveAlerts = async (next: typeof alerts) => {
    const before = alerts;
    setAlerts(next);
    const r = await saveAlertsAction(next).catch(failed);
    say(r.text, r.ok);
    if (r.ok) refresh();
    else setAlerts(before);
  };
  const choose = async (id: ParentChoice, on: boolean) => {
    const without = (all: readonly ParentChoice[]) => all.filter((x) => x !== id);
    const put = (to: boolean) => setOff((all) => (to ? without(all) : [...without(all), id]));
    put(on);
    const r = await chooseMailAction({ id, on }).catch(failed);
    say(r.text, r.ok);
    if (r.ok) refresh();
    else put(!on);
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
      {data.children.length > 1 && <p className={styles.small}>These are for all your students.</p>}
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
      {/* only a plan with sessions can miss one, as Hours running low is only for Private below */}
      {child?.guaranteed && (
        <Row name="Session missed">
          <Toggle
            label="Alert when a session is missed"
            on={alerts.missedSession}
            onChange={(on) => void saveAlerts({ ...alerts, missedSession: on })}
          />
        </Row>
      )}
      {PARENT_CHOICES.filter((c) => c.id !== "parent/hours-low" || child?.private).map((c) => (
        <Row key={c.id} name={c.name} note={c.note}>
          <Toggle
            label={`Email: ${c.name}`}
            on={!off.includes(c.id)}
            onChange={(on) => void choose(c.id, on)}
          />
        </Row>
      ))}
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

/** Whether Pro can be bought for the child shown; null when their plan is paused or could not be read. */
function proFor(child: ChildView, several: boolean): string | null {
  const other = several ? " For another student, press their name above." : "";
  if (child.pay)
    return `${PRO_PLAN.name} goes on each student's own account. Press "Get ${PRO_PLAN.name}" in Plan below to get it for ${child.firstName}.${other}`;
  if (child.paused || child.failed.includes("billing")) return null;
  return `${child.firstName} already has ${PRO_PLAN.name}, so there's nothing to buy.${other}`;
}

/** Why a purchase was refused, when checkout sent the parent back here (?said=). */
function Said() {
  const { child, data } = useParent();
  const code = useSearchParams().get("said");
  // Pro, asked for by a parent of several: what it means for the child shown
  const pro = code === "pro-parent" && child && proFor(child, data.children.length > 1);
  if (pro) return <Say>{pro}</Say>;
  const said = noticeOf(code);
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
        <StillPaying />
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
