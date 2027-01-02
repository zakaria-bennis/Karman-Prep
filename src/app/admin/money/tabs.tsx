// Money's other tabs: the ledger (every payment, newest first) and what is due. Growth is Growth.tsx.
import { chargesAgain, INSTALLMENT, installmentsDue } from "@/lib/admin/money/due";
import { ledger } from "@/lib/admin/money/ledger";
import { loadRevenueOrNull } from "@/lib/admin/money/load";
import { readMadeUp } from "@/lib/admin/money/made-up";
import { isRenewingPlan, paymentFor } from "@/lib/admin/money/economics";
import { PLAN_LABEL } from "@/lib/admin/plans";
import { termLabel } from "@/lib/integrations/stripe/prices";
import { readAllCounted, readByIds } from "@/lib/db/read-all";
import { adb, DAY, fullName, namesApart, rows } from "@/lib/admin/portal/db";
import { alertKind } from "@/lib/admin/portal/today";
import { First } from "../_portal/First";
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

/** Each person's page and what they are called there, two of one name told apart. */
async function namesByClerk(
  clerkIds: string[]
): Promise<Map<string, { id: string; name: string }>> {
  const ids = [...new Set(clerkIds)].filter(Boolean);
  const found = await readByIds(ids, (some) =>
    rows<U>(
      adb().from("users").select("id, clerk_id, first_name, last_name, email").in("clerk_id", some)
    )
  );
  const names = namesApart(found);
  return new Map(
    found.map((u) => [u.clerk_id, { id: u.id, name: names.get(u.id) ?? fullName(u) }])
  );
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

/** As many as a long list holds: the newest payments and alerts, the next renewals. */
const LISTED = 150;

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
  const paid = ledger(input.subs, input.purchases, now)
    .filter((c) => c.at > now - 180 * DAY)
    .reverse();
  const charges = paid.slice(0, LISTED);
  const [names, told] = await Promise.all([
    namesByClerk(charges.map((c) => c.userId)),
    adb()
      .from("webhook_events")
      .select("event_type, received_at, raw_payload", { count: "exact" })
      .eq("source", "billing-alert")
      .order("received_at", { ascending: false })
      .limit(LISTED),
  ]);
  const alerts = (told.data ?? []) as Array<{
    event_type: string;
    received_at: string;
    raw_payload: { subject?: string; lines?: string[] } | null;
  }>;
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
                  title={u?.name ?? "Someone"}
                  detail={`${planWord(c.planId)}, ${KIND[c.kind] ?? c.kind}, ${day(new Date(c.at).toISOString())}`}
                  end={money(c.amount)}
                />
              );
            })}
          </Rows>
        )}
        <First n={charges.length} of={paid.length} />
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
        <First n={alerts.length} of={told.count ?? null} />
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
  const ending = await readAllCounted<{
    user_id: string;
    plan_id: string | null;
    billing_term: string | null;
    current_period_end: string | null;
    status: string;
    cancel_at_period_end: boolean | null;
    cancel_at: string | null;
  }>((from, to, count) =>
    adb()
      .from("subscriptions")
      .select(
        "user_id, plan_id, billing_term, current_period_end, status, cancel_at_period_end, cancel_at",
        count
      )
      .in("status", ["active", "past_due", "trialing"])
      .gte("current_period_end", new Date(now).toISOString())
      .lte("current_period_end", new Date(now + 30 * DAY).toISOString())
      .order("current_period_end")
      .order("id")
      .range(from, to)
  ).catch((e) => {
    console.error("[admin/money] the renewals could not be read:", e);
    return null;
  });
  if (!ending) return <MoneyNotRead />;
  const subs = ending.filter((s) => chargesAgain(s) && !isMadeUp(s.user_id));
  const installments = installmentsDue(input.purchases, now);
  const late = input.subs.filter((s) => s.status === "past_due");
  const names = await namesByClerk([
    ...subs.slice(0, LISTED).map((s) => s.user_id),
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
  const instTotal = installments.length * INSTALLMENT;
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
                  title={u?.name ?? s.name ?? "Someone"}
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
            {subs.slice(0, LISTED).map((s, i) => {
              const u = person(s.user_id);
              return (
                <Row
                  key={i}
                  href={u ? `/admin/people/${u.id}` : undefined}
                  title={u?.name ?? "Someone"}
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
        <First n={Math.min(subs.length, LISTED)} of={subs.length} />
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
                  title={u?.name ?? "Someone"}
                  detail={day(new Date(it.at).toISOString())}
                  end={money(INSTALLMENT)}
                />
              );
            })}
          </Rows>
        )}
      </Pane>
    </div>
  );
}
