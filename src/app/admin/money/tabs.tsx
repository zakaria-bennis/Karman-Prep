// Money's other tabs: the ledger (every payment, newest first) and what is due. Growth is Growth.tsx.
import { installmentDates, ledger } from "@/lib/admin/money/ledger";
import { loadRevenueOrNull } from "@/lib/admin/money/load";
import { readMadeUp } from "@/lib/admin/money/made-up";
import { isRenewingPlan, paymentFor } from "@/lib/admin/money/economics";
import { PLAN_LABEL } from "@/lib/admin/plans";
import { termLabel } from "@/lib/integrations/stripe/prices";
import { MARCH_PROGRAM } from "@/lib/marketing/offer";
import { adb, DAY, fullName, rows } from "@/lib/admin/portal/db";
import { alertKind } from "@/lib/admin/portal/today";
import {
  Chip,
  Empty,
  Figure,
  Figures,
  Fold,
  Pane,
  Row,
  Rows,
  day,
  money,
  show,
  ui,
  when,
  type Tone,
} from "../_portal/ui";

type U = {
  id: string;
  clerk_id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
};

async function namesByClerk(clerkIds: string[]): Promise<Map<string, U>> {
  const ids = [...new Set(clerkIds)].filter(Boolean);
  const out = new Map<string, U>();
  for (let i = 0; i < ids.length; i += 200)
    for (const u of await rows<U>(
      adb()
        .from("users")
        .select("id, clerk_id, first_name, last_name, email")
        .in("clerk_id", ids.slice(i, i + 200))
    ))
      out.set(u.clerk_id, u);
  return out;
}

const planWord = (id: string) => PLAN_LABEL[id as keyof typeof PLAN_LABEL] ?? id;
const KIND: Record<string, string> = {
  first: "First payment",
  renewal: "Renewal",
  one_time: "Purchase",
  deposit: "Deposit",
  installment: "Installment",
  booked: "Purchase",
};
const ALERT: Record<string, [string, Tone]> = {
  sale: ["Sale", "good"],
  installment: ["Paid", "good"],
  refund: ["Refund", "warn"],
  failed: ["Failed", "bad"],
  action: ["To settle", "warn"],
  note: ["Note", undefined],
};

/** Shown in place of money figures when a read failed, so a failure never reads as $0. */
export function MoneyNotRead() {
  return (
    <Pane title="Money">
      <Empty title="The money could not be read">
        Nothing here is $0 by mistake. Reload the page in a minute.
      </Empty>
    </Pane>
  );
}

export async function Ledger({ now }: { now: number }) {
  const input = await loadRevenueOrNull(now);
  if (!input) return <MoneyNotRead />;
  const charges = ledger(input.subs, input.purchases, now)
    .filter((c) => c.at > now - 180 * DAY)
    .reverse()
    .slice(0, 150);
  const [names, alerts] = await Promise.all([
    namesByClerk(charges.map((c) => c.userId)),
    rows<{
      event_type: string;
      received_at: string;
      raw_payload: { subject?: string; lines?: string[] } | null;
    }>(
      adb()
        .from("webhook_events")
        .select("event_type, received_at, raw_payload")
        .eq("source", "billing-alert")
        .order("received_at", { ascending: false })
        .limit(40)
    ),
  ]);
  const refunds = input.refunds.filter((r) => Date.parse(r.issuedAt) > now - 180 * DAY);
  return (
    <div className={ui.cols}>
      <Pane title="Payments">
        {charges.length === 0 ? (
          <Empty title="No payments in six months">
            Purchases and renewals are listed here, newest first.
          </Empty>
        ) : (
          <Rows label="Payments, newest first" max={8}>
            {charges.map((c, i) => {
              const u = names.get(c.userId);
              return (
                <Row
                  key={i}
                  href={u ? `/admin/people/${u.id}` : undefined}
                  title={u ? fullName(u) : "Someone"}
                  detail={`${planWord(c.planId)}, ${KIND[c.kind] ?? c.kind}, ${day(new Date(c.at).toISOString())}`}
                  end={money(c.amount)}
                />
              );
            })}
          </Rows>
        )}
      </Pane>
      <Pane title="Alerts">
        {alerts.length === 0 ? (
          <Empty title="No alerts yet">
            Each sale, refund and failed payment Stripe tells us about shows here, as in the emails.
          </Empty>
        ) : (
          <Rows label="Payment alerts" max={8}>
            {alerts.map((a, i) => {
              const subject = a.raw_payload?.subject ?? a.event_type;
              const [word, tone] = ALERT[
                alertKind(a.event_type, subject, a.raw_payload?.lines)
              ] ?? ["Payment", undefined];
              return (
                <Row
                  key={i}
                  lead={<Chip tone={tone}>{word}</Chip>}
                  title={subject.replace(/^[A-Z ]+:\s*/, "")}
                  end={<span className={ui.note}>{when(a.received_at, now)}</span>}
                />
              );
            })}
          </Rows>
        )}
      </Pane>
      {refunds.length > 0 && (
        <Fold title="Refunds" hint={show(refunds.length)} wide>
          <Rows label="Refunds">
            {refunds.map((r, i) => (
              <Row
                key={i}
                title={r.reason ?? "Refund"}
                detail={day(r.issuedAt)}
                end={`−${money(r.amountCents / 100)}`}
              />
            ))}
          </Rows>
        </Fold>
      )}
    </div>
  );
}

export async function Due({ now }: { now: number }) {
  const input = await loadRevenueOrNull(now);
  if (!input) return <MoneyNotRead />;
  const isMadeUp = await readMadeUp(adb()).catch(() => null);
  if (!isMadeUp) return <MoneyNotRead />;
  const ending = await rows<{
    user_id: string;
    plan_id: string | null;
    billing_term: string | null;
    current_period_end: string | null;
    status: string;
  }>(
    adb()
      .from("subscriptions")
      .select("user_id, plan_id, billing_term, current_period_end, status")
      .in("status", ["active", "past_due", "trialing"])
      .gte("current_period_end", new Date(now).toISOString())
      .lte("current_period_end", new Date(now + 30 * DAY).toISOString())
      .order("current_period_end")
  );
  // A 12-month plan is one payment that does not renew, so its end is not a renewal.
  const subs = ending.filter((s) => s.billing_term !== "year" && !isMadeUp(s.user_id));
  const installments: Array<{ userId: string; at: number }> = [];
  for (const p of input.purchases)
    if (p.planId === "cohort" && p.payment === "installments")
      for (const d of installmentDates(Date.parse(p.createdAt), p.programId))
        if (d >= now && d <= now + 60 * DAY) installments.push({ userId: p.userId, at: d });
  installments.sort((a, b) => a.at - b.at);
  const late = input.subs.filter((s) => s.status === "past_due");
  const names = await namesByClerk([
    ...subs.map((s) => s.user_id),
    ...installments.map((i) => i.userId),
    ...late.map((s) => s.userId),
  ]);
  const subTotal = subs.reduce(
    (t, s) =>
      t +
      (s.plan_id && isRenewingPlan(s.plan_id)
        ? paymentFor(s.plan_id, s.billing_term ?? "month")
        : 0),
    0
  );
  const instTotal = installments.length * MARCH_PROGRAM.installments.amount;
  const person = (clerk: string) => names.get(clerk);
  return (
    <div className={ui.cols}>
      <Pane title="Due" wide>
        <Figures n={3}>
          <Figure label="Renewals, 30 days" value={show(subs.length)} note={money(subTotal)} />
          <Figure
            label="Installments, 60 days"
            value={show(installments.length)}
            note={money(instTotal)}
          />
          <Figure
            label="Behind on payment"
            value={show(late.length)}
            tone={late.length ? "bad" : undefined}
          />
        </Figures>
        {late.length > 0 && (
          <Rows label="Behind on payment">
            {late.map((s, i) => {
              const u = person(s.userId);
              return (
                <Row
                  key={i}
                  href={u ? `/admin/people/${u.id}` : undefined}
                  title={s.name ?? (u ? fullName(u) : "Someone")}
                  detail={`${planWord(s.planId)}, card failed`}
                  end={<Chip tone="bad">Late</Chip>}
                />
              );
            })}
          </Rows>
        )}
      </Pane>
      <Pane title="Renewals">
        {subs.length === 0 ? (
          <Empty title="None in the next 30 days">
            Pro and affiliate renewals show here before they charge.
          </Empty>
        ) : (
          <Rows label="Renewals" max={8}>
            {subs.map((s, i) => {
              const u = person(s.user_id);
              return (
                <Row
                  key={i}
                  href={u ? `/admin/people/${u.id}` : undefined}
                  title={u ? fullName(u) : "Someone"}
                  detail={`${planWord(s.plan_id ?? "")}, ${termLabel(s.billing_term)}`}
                  end={
                    <>
                      <span className={ui.note}>{day(s.current_period_end)}</span>
                      {s.plan_id && isRenewingPlan(s.plan_id)
                        ? money(paymentFor(s.plan_id, s.billing_term ?? "month"))
                        : ""}
                    </>
                  }
                />
              );
            })}
          </Rows>
        )}
      </Pane>
      <Pane title="Installments">
        {installments.length === 0 ? (
          <Empty title="None coming">
            Cohort seats paid in installments list each payment here.
          </Empty>
        ) : (
          <Rows label="Installments" max={8}>
            {installments.map((it, i) => {
              const u = person(it.userId);
              return (
                <Row
                  key={i}
                  href={u ? `/admin/people/${u.id}` : undefined}
                  title={u ? fullName(u) : "Someone"}
                  detail={day(new Date(it.at).toISOString())}
                  end={money(MARCH_PROGRAM.installments.amount)}
                />
              );
            })}
          </Rows>
        )}
      </Pane>
    </div>
  );
}
