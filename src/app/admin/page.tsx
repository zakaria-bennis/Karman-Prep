// ============================================================
// /admin: Today. What needs the founder, money in, sign-ups, sessions booked, and what just happened.
// Each figure is one number with its list one tap away.
// ============================================================

import type { Metadata } from "next";
import { adminPage } from "@/lib/admin/portal/guard";
import { loadToday, type FeedItem } from "@/lib/admin/portal/today";
import { loadWaiting, type Waiting } from "@/lib/admin/portal/waiting";
import {
  BarChart,
  Chip,
  Empty,
  Figure,
  Figures,
  Pane,
  Row,
  Rows,
  money,
  show,
  ui,
  when,
  type Tone,
} from "./_portal/ui";

export const metadata: Metadata = { title: "Today | Karman admin" };
export const dynamic = "force-dynamic";

/** What waits on him, in the order he would deal with it. Only the ones above zero show. */
const NEEDS: Array<{ key: keyof Waiting; label: string; href: string; tone: Tone }> = [
  { key: "broken", label: "Broken", href: "/admin/settings#health", tone: "bad" },
  { key: "messages", label: "Parent messages", href: "/admin/leads?tab=messages", tone: "warn" },
  { key: "toPlace", label: "Seats to place", href: "/admin/cohorts", tone: "warn" },
  { key: "claims", label: "Claims", href: "/admin/claims", tone: "warn" },
  { key: "scoreReports", label: "Score reports", href: "/admin/claims?tab=reports", tone: "warn" },
  { key: "newLeads", label: "New leads", href: "/admin/leads", tone: undefined },
  { key: "schoolRequests", label: "School requests", href: "/admin/schools", tone: undefined },
  { key: "reports", label: "Reported questions", href: "/admin/bank/reports", tone: undefined },
  { key: "chatFlags", label: "Chat flags", href: "/admin/moderation", tone: undefined },
];

const FEED_CHIP: Record<FeedItem["kind"], [string, Tone]> = {
  sale: ["Sale", "good"],
  installment: ["Paid", "good"],
  refund: ["Refund", "warn"],
  failed: ["Failed", "bad"],
  signup: ["New", "gold"],
  lead: ["Lead", undefined],
  booking: ["Session", undefined],
};

export default async function TodayPage() {
  await adminPage();
  const now = Date.now();
  const [w, t] = await Promise.all([loadWaiting(now), loadToday(now)]);
  const needs = NEEDS.filter((n) => (w[n.key] ?? 0) > 0);

  return (
    <div className={ui.stack}>
      {needs.length > 0 ? (
        <Pane title="Needs you">
          <Figures n={Math.min(4, needs.length)}>
            {needs.map((n) => (
              <Figure
                key={n.key}
                label={n.label}
                value={show(w[n.key])}
                href={n.href}
                tone={n.tone}
              />
            ))}
          </Figures>
        </Pane>
      ) : (
        <Pane tone="good" label="Needs you">
          <div className={ui.head}>
            <h2>All clear</h2>
          </div>
          <p className={ui.note}>No messages, claims, reports or problems are waiting on you.</p>
        </Pane>
      )}

      <Pane title="Money" more={["/admin/money", "Open Money"]}>
        <Figures n={5}>
          <Figure label="In today" value={money(t.money.inToday)} href="/admin/money?tab=ledger" />
          <Figure
            label="Last 7 days"
            value={money(t.money.in7)}
            note={`${t.money.sales7} ${t.money.sales7 === 1 ? "sale" : "sales"}`}
            href="/admin/money?tab=ledger"
          />
          <Figure
            label="Due this week"
            value={show(t.money.dueNext7.count)}
            note={
              t.money.dueNext7.amount
                ? `${money(t.money.dueNext7.amount)} in installments`
                : "Renewals and installments"
            }
            href="/admin/money?tab=due"
          />
          <Figure
            label="Refunds"
            value={show(t.money.refunds30)}
            note={t.money.refunds30 ? `${money(t.money.refundsTotal30)}, 30 days` : "Last 30 days"}
            href="/admin/money?tab=ledger"
            tone={t.money.refunds30 ? "warn" : undefined}
          />
          <Figure
            label="Failed payments"
            value={show(t.money.failed30)}
            note="Last 30 days"
            href="/admin/money?tab=ledger"
            tone={t.money.failed30 ? "bad" : undefined}
          />
        </Figures>
      </Pane>

      <div className={ui.cols}>
        <div className={ui.stack}>
          <Pane title="Sign-ups" more={["/admin/people?sort=new", "Everyone new"]}>
            <Figures n={2}>
              <Figure label="Today" value={show(t.signups.today)} />
              <Figure label="Last 7 days" value={show(t.signups.week)} />
            </Figures>
            <BarChart bars={t.signups.byDay} label="Sign-ups each day, the last 14 days" />
          </Pane>
          <Pane title="Latest">
            {t.feed.length === 0 ? (
              <Empty title="Quiet so far">
                Sales, sign-ups and leads appear here as they come in.
              </Empty>
            ) : (
              <Rows label="Latest">
                {t.feed.map((f, i) => (
                  <Row
                    key={`${f.kind}-${f.at}-${i}`}
                    href={f.href}
                    title={f.title}
                    detail={f.detail}
                    lead={<Chip tone={FEED_CHIP[f.kind][1]}>{FEED_CHIP[f.kind][0]}</Chip>}
                    end={<span className={ui.note}>{when(f.at, now)}</span>}
                  />
                ))}
              </Rows>
            )}
          </Pane>
        </div>
        <div className={ui.stack}>
          <Pane title="Sessions" more={["/admin/private", "Open Private"]}>
            <Figures n={2}>
              <Figure label="Today" value={show(t.calls.today)} />
              <Figure label="Next 7 days" value={show(t.calls.week)} />
            </Figures>
            {t.calls.next.length === 0 ? (
              <Empty title="Nothing booked">
                Private sessions show here once a family books one.
              </Empty>
            ) : (
              <Rows label="Next sessions">
                {t.calls.next.map((c, i) => (
                  <Row
                    key={i}
                    href={c.href}
                    title={c.title}
                    detail={c.detail}
                    end={when(c.at, now)}
                  />
                ))}
              </Rows>
            )}
          </Pane>
        </div>
      </div>
    </div>
  );
}
