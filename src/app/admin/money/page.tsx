// /admin/money: what came in and what is coming. Overview (revenue over time, recurring revenue,
// customers, plans), the ledger of every payment, what is due, and growth (sign-ups, active students,
// practice). The numbers are rebuilt from subscriptions and purchases (src/lib/admin/money); real data
// only, never sample numbers.
import type { Metadata } from "next";
import Link from "next/link";
import { adminPage } from "@/lib/admin/portal/guard";
import { loadRevenueInput } from "@/lib/admin/money/load";
import { buildRevenue } from "@/lib/admin/money/metrics";
import { PERIODS, type PeriodId } from "@/lib/admin/money/types";
import {
  BarChart,
  Empty,
  Figure,
  Figures,
  LineChart,
  Pane,
  Row,
  Rows,
  money,
  show,
  ui,
} from "../_portal/ui";
import { Due, Growth, Ledger } from "./tabs";
import SnapshotButton from "./SnapshotButton";

export const metadata: Metadata = { title: "Money | Karman admin" };
export const dynamic = "force-dynamic";

const TABS = [
  ["overview", "Overview"],
  ["ledger", "Ledger"],
  ["due", "Due"],
  ["growth", "Growth"],
] as const;
type Tab = (typeof TABS)[number][0];

const PERIOD_WORD: Record<PeriodId, string> = {
  "30d": "30 days",
  "90d": "13 weeks",
  "12m": "12 months",
};

export default async function MoneyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await adminPage();
  const sp = await searchParams;
  const tab: Tab = TABS.some(([k]) => k === sp.tab) ? (sp.tab as Tab) : "overview";
  const period: PeriodId = (PERIODS as readonly string[]).includes(String(sp.period))
    ? (sp.period as PeriodId)
    : "30d";
  const now = Date.now();

  return (
    <div className={ui.stack}>
      <nav className={ui.seg} aria-label="Money" style={{ justifySelf: "start", maxWidth: "100%" }}>
        {TABS.map(([k, label]) => (
          <Link
            key={k}
            href={k === "overview" ? "/admin/money" : `/admin/money?tab=${k}`}
            aria-current={tab === k ? "page" : undefined}
            scroll={false}
          >
            {label}
          </Link>
        ))}
      </nav>
      {tab === "ledger" ? (
        <Ledger now={now} />
      ) : tab === "due" ? (
        <Due now={now} />
      ) : tab === "growth" ? (
        <Growth now={now} />
      ) : (
        <Overview period={period} now={now} />
      )}
    </div>
  );
}

async function Overview({ period, now }: { period: PeriodId; now: number }) {
  const input = await loadRevenueInput(now);
  const data = buildRevenue(input, now);
  const p = data.periods[period];
  const k = p.kpis;
  const change = (v: number | null, prior: number | null) =>
    v === null || prior === null || prior === 0
      ? undefined
      : `${v >= prior ? "+" : ""}${Math.round(((v - prior) / prior) * 100)}% on ${p.priorLabel}`;
  const anyMoney = p.buckets.some((b) => b.net !== 0) || (k.mrr.value ?? 0) > 0;

  return (
    <>
      <Pane label="Period">
        <div className={ui.head}>
          <h2>{p.label}</h2>
          <nav className={ui.seg} aria-label="Period">
            {PERIODS.map((id) => (
              <Link
                key={id}
                href={id === "30d" ? "/admin/money" : `/admin/money?period=${id}`}
                aria-current={id === period ? "page" : undefined}
                scroll={false}
              >
                {PERIOD_WORD[id]}
              </Link>
            ))}
          </nav>
        </div>
        <Figures n={4}>
          <Figure
            label="Net revenue"
            value={money(k.net.value ?? 0)}
            note={change(k.net.value, k.net.prior) ?? "After refunds"}
          />
          <Figure
            label="Monthly recurring"
            value={money(k.mrr.value ?? 0)}
            note={change(k.mrr.value, k.mrr.prior) ?? "Practice, Pro, affiliates"}
          />
          <Figure
            label="Paying customers"
            value={show(k.customers.value)}
            note={change(k.customers.value, k.customers.prior) ?? "Right now"}
            href="/admin/people?role=student"
          />
          <Figure
            label="Churn"
            value={k.churn.value === null ? "–" : `${Math.round(k.churn.value * 100)}%`}
            note="Monthly, subscriptions"
          />
        </Figures>
      </Pane>

      {!anyMoney ? (
        <Pane title="Revenue">
          <Empty title="No payments yet">
            Revenue appears here from the first sale. Every sale also emails you.
          </Empty>
        </Pane>
      ) : (
        <div className={ui.cols} data-even="">
          <Pane title="Revenue">
            <BarChart
              bars={p.buckets.map((b) => ({ label: b.short, value: b.net }))}
              label={`Net revenue by ${p.grain}`}
              format={(n) => money(n)}
            />
          </Pane>
          <Pane title="Recurring">
            <LineChart
              points={p.buckets.map((b) => ({ label: b.short, value: b.mrr }))}
              label="Monthly recurring revenue"
              format={(n) => money(n)}
            />
          </Pane>
        </div>
      )}

      <div className={ui.cols}>
        <Pane title="Plans">
          <Rows label="Revenue by plan">
            {p.plans.map((pl) => (
              <Row
                key={pl.id}
                title={pl.label}
                detail={`${pl.customers} ${pl.customers === 1 ? pl.unit.replace(/s$/, "") : pl.unit}, ${pl.price}${pl.note ? `. ${pl.note}` : ""}`}
                end={money(pl.revenue)}
              />
            ))}
          </Rows>
        </Pane>
        <div className={ui.stack}>
          <Pane title="Refunds">
            <Figures n={2}>
              <Figure
                label="Refunded"
                value={money(p.refunds.total)}
                tone={p.refunds.count ? "warn" : undefined}
              />
              <Figure
                label="Rate"
                value={`${Math.round(p.refunds.rate * 100)}%`}
                note={`${p.refunds.count} in ${PERIOD_WORD[period]}`}
              />
            </Figures>
          </Pane>
          <Pane title="Ahead">
            <Rows>
              <Row
                title="In 3 months"
                detail="Recurring, at today's pace"
                end={money(p.forecast.in3Months)}
              />
              <Row
                title="In 12 months"
                detail="Recurring, at today's pace"
                end={money(p.forecast.in12Months)}
              />
            </Rows>
            <SnapshotButton />
          </Pane>
        </div>
      </div>

      {data.cohortPayments.seats > 0 && (
        <Pane title="Cohort seats" more={["/admin/money?tab=due", "What is due"]}>
          <Figures n={4}>
            <Figure label="Seats sold" value={data.cohortPayments.seats} />
            <Figure label="Paid in full" value={data.cohortPayments.paidInFull} />
            <Figure label="On installments" value={data.cohortPayments.onInstallments} />
            <Figure
              label="Still to come"
              value={money(data.cohortPayments.scheduled)}
              note={`${money(data.cohortPayments.collected)} collected`}
            />
          </Figures>
        </Pane>
      )}

      {p.tutors.length > 0 && (
        <Pane title="Tutors">
          <Rows label="Revenue by tutor">
            {p.tutors.map((t) => (
              <Row
                key={t.tutorId}
                href={`/admin/people/${t.tutorId}`}
                title={t.name}
                detail={`${t.sessions} sessions`}
                end={money(t.revenue)}
              />
            ))}
          </Rows>
        </Pane>
      )}
    </>
  );
}
