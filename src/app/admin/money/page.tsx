// /admin/money: what came in and what is coming. Overview (one module for the chosen period's revenue
// and its chart, the plans, and refunds, what is ahead, cohort seats and tutors folded), the ledger of
// every payment, what is due, and growth (one week at a time: visits, where people stop, practice, trials). The numbers are rebuilt from subscriptions and purchases (src/lib/admin/money); real data
// only, never sample numbers.
import type { Metadata } from "next";
import Link from "next/link";
import { adminPage } from "@/lib/admin/portal/guard";
import { loadRevenueOrNull } from "@/lib/admin/money/load";
import { buildRevenue } from "@/lib/admin/money/metrics";
import { PERIODS, type PeriodId } from "@/lib/admin/money/types";
import { WEEKS_BACK } from "@/lib/analytics/week";
import { Seg } from "../_portal/Seg";
import PageTabs from "../_portal/PageTabs";
import {
  BarChart,
  Empty,
  Facts,
  Figure,
  Figures,
  Fold,
  LineChart,
  Pane,
  Row,
  Rows,
  money,
  pct,
  show,
  signed,
  ui,
} from "../_portal/ui";
import TutorPay from "./TutorPay";
import { Growth } from "./Growth";
import { Due, Ledger, MoneyNotRead } from "./tabs";
import SnapshotButton from "./SnapshotButton";

export const metadata: Metadata = { title: "Money" };
export const dynamic = "force-dynamic";

const TABS = [
  ["overview", "Overview"],
  ["ledger", "Ledger"],
  ["due", "Due"],
  ["growth", "Growth"],
  ["pay", "Tutor pay"],
] as const;
type Tab = (typeof TABS)[number][0];

const PERIOD_WORD: Record<PeriodId, string> = {
  "30d": "30 days",
  "90d": "13 weeks",
  "12m": "12 months",
};

const hrefOf = (k: Tab) => (k === "overview" ? "/admin/money" : `/admin/money?tab=${k}`);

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
  const back = Math.min(WEEKS_BACK, Math.max(0, Math.trunc(Number(sp.week)) || 0));

  return (
    <div className={ui.stack}>
      <PageTabs
        label="Money"
        here={hrefOf(tab)}
        tabs={TABS.map(([k, label]) => [hrefOf(k), label] as const)}
      />
      {tab !== "pay" && (
        <p className={`${ui.note} ${ui.onSky}`}>
          {tab === "growth"
            ? "Students and customers are real accounts only. Visits and steps count everyone but admins."
            : "Test accounts are left out here. People shows them too."}
        </p>
      )}
      {tab === "pay" ? (
        <TutorPay now={now} />
      ) : tab === "ledger" ? (
        <Ledger now={now} />
      ) : tab === "due" ? (
        <Due now={now} />
      ) : tab === "growth" ? (
        <Growth now={now} back={back} />
      ) : (
        <Overview period={period} now={now} />
      )}
    </div>
  );
}

async function Overview({ period, now }: { period: PeriodId; now: number }) {
  const input = await loadRevenueOrNull(now);
  if (!input) return <MoneyNotRead />;
  const data = buildRevenue(input, now);
  const p = data.periods[period];
  const k = p.kpis;
  const change = (v: number | null, prior: number | null) =>
    v === null || prior === null || prior === 0
      ? undefined
      : `${signed(Math.round(((v - prior) / prior) * 100))}% on ${p.priorLabel}`;
  const anyMoney = p.buckets.some((b) => b.net !== 0) || (k.mrr.value ?? 0) > 0;

  return (
    <div className={ui.cols}>
      <Pane
        title="Revenue"
        wide
        action={
          <Seg label="Period">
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
          </Seg>
        }
      >
        <Figure
          hero
          label="Net revenue"
          value={money(k.net.value ?? 0)}
          note={
            [p.madeOf, change(k.net.value, k.net.prior)].filter(Boolean).join(". ") ||
            "After refunds"
          }
        />
        {anyMoney ? (
          <BarChart
            tall
            bars={p.buckets.map((b) => ({ label: b.short, full: b.label, value: b.net }))}
            label={`Net revenue by ${p.grain}`}
            format={(n) => money(n)}
          />
        ) : (
          <Empty title="No payments yet">
            Revenue appears here from the first sale. Every sale also emails you.
          </Empty>
        )}
        <Facts
          items={[
            { label: "Monthly recurring", value: money(k.mrr.value ?? 0) },
            {
              label: "Paying customers",
              value: show(k.customers.value),
              href: "/admin/people?role=student",
            },
            {
              label: "Churn, monthly",
              value: k.churn.value === null ? "–" : pct(k.churn.value),
            },
          ]}
        />
      </Pane>

      <Pane title="Plans">
        <Rows label="Revenue by plan">
          {p.plans.map((pl) => (
            <Row
              key={pl.id}
              title={pl.label}
              detail={`${show(pl.customers)} ${pl.customers === 1 ? pl.unit.replace(/s$/, "") : pl.unit}, ${pl.price}${pl.note ? `. ${pl.note}` : ""}`}
              end={money(pl.revenue)}
            />
          ))}
        </Rows>
      </Pane>

      <div className={ui.stack}>
        <Fold title="Refunds" hint={money(p.refunds.total)}>
          <Figures n={2}>
            <Figure
              label="Refunded"
              value={money(p.refunds.total)}
              tone={p.refunds.count ? "warn" : undefined}
            />
            <Figure
              label="Rate"
              value={pct(p.refunds.rate)}
              note={`${p.refunds.count} in ${PERIOD_WORD[period]}`}
            />
          </Figures>
        </Fold>
        <Fold title="Ahead">
          {anyMoney && (
            <LineChart
              points={p.buckets.map((b) => ({ label: b.short, value: b.mrr }))}
              label="Monthly recurring revenue"
              format={(n) => money(n)}
            />
          )}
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
        </Fold>
        {data.cohortPayments.seats > 0 && (
          <Fold title="Cohort seats" hint={show(data.cohortPayments.seats)}>
            <Figures n={2}>
              <Figure label="Seats sold" value={data.cohortPayments.seats} />
              <Figure label="Paid in full" value={data.cohortPayments.paidInFull} />
              <Figure label="On installments" value={data.cohortPayments.onInstallments} />
              <Figure
                label="Still to come"
                value={money(data.cohortPayments.scheduled)}
                note={`${money(data.cohortPayments.collected)} collected`}
              />
            </Figures>
            <Link className={ui.link} href="/admin/money?tab=due">
              What is due
            </Link>
          </Fold>
        )}
        {p.tutors.length > 0 && (
          <Fold title="Tutors" hint={show(p.tutors.length)}>
            <Rows label="Revenue by tutor">
              {p.tutors.map((t) => (
                <Row
                  key={t.tutorId}
                  href={`/admin/people/${t.tutorId}`}
                  title={t.name}
                  detail={t.sessions === 1 ? "1 session" : `${t.sessions} sessions`}
                  end={money(t.revenue)}
                />
              ))}
            </Rows>
          </Fold>
        )}
      </div>
    </div>
  );
}
