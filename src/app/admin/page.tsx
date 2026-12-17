// ============================================================
// /admin: Today, in four even modules: what needs the founder, money in, sign-ups and sessions.
// Each figure is one number with its list one tap away; the full list of new people is in People.
// ============================================================

import Link from "next/link";
import type { Metadata } from "next";
import { adminPage } from "@/lib/admin/portal/guard";
import { loadToday } from "@/lib/admin/portal/today";
import { loadWaiting, type Waiting } from "@/lib/admin/portal/waiting";
import {
  BarChart,
  Chip,
  Empty,
  Facts,
  Figure,
  Figures,
  Pane,
  Row,
  Rows,
  money,
  show,
  ui,
  when,
} from "./_portal/ui";
import type { Tone } from "./_portal/ui";

export const metadata: Metadata = { title: "Today | Karman admin" };
export const dynamic = "force-dynamic";

/** What waits on him, in the order he would deal with it. Only the ones above zero show. */
const NEEDS: Array<{ key: keyof Waiting; label: string; href: string; tone: Tone }> = [
  { key: "broken", label: "Broken", href: "/admin/settings#health", tone: "bad" },
  { key: "messages", label: "Parent messages", href: "/admin/leads?tab=messages", tone: "warn" },
  { key: "toPlace", label: "Seats to place", href: "/admin/cohorts", tone: "warn" },
  { key: "claims", label: "Claims", href: "/admin/claims", tone: "warn" },
  { key: "scoreReports", label: "Score reports", href: "/admin/claims?tab=reports", tone: "warn" },
  { key: "startsToSet", label: "Starts to set", href: "/admin/claims?tab=guarantee", tone: "warn" },
  { key: "newLeads", label: "New leads", href: "/admin/leads", tone: undefined },
  { key: "schoolRequests", label: "School requests", href: "/admin/schools", tone: undefined },
  { key: "reports", label: "Reported questions", href: "/admin/bank/reports", tone: undefined },
  { key: "chatFlags", label: "Chat flags", href: "/admin/moderation", tone: undefined },
];

export default async function TodayPage() {
  await adminPage();
  const now = Date.now();
  const [w, t] = await Promise.all([loadWaiting(now), loadToday(now)]);
  const needs = NEEDS.filter((n) => (w[n.key] ?? 0) > 0);
  // the three most pressing are the figures; anything past them is a quiet line underneath
  const first = needs.slice(0, 3);
  const rest = needs.slice(3);
  const m = t.money;

  return (
    <div className={ui.cols}>
      <Pane
        title="Needs you"
        action={needs.length === 0 ? <Chip tone="good">All clear</Chip> : undefined}
      >
        {needs.length === 0 ? (
          <p className={ui.note}>No messages, claims, reports or problems are waiting on you.</p>
        ) : (
          <>
            <Figures n={3}>
              {first.map((n) => (
                <Figure
                  key={n.key}
                  label={n.label}
                  value={show(w[n.key])}
                  href={n.href}
                  tone={n.tone}
                />
              ))}
            </Figures>
            {rest.length > 0 && (
              <Facts
                items={rest.map((n) => ({ label: n.label, value: show(w[n.key]), href: n.href }))}
              />
            )}
          </>
        )}
      </Pane>

      <Pane title="Money" more={["/admin/money", "Open Money"]}>
        {!m ? (
          <Empty title="The money could not be read">
            Nothing here is $0 by mistake. Reload the page in a minute.
          </Empty>
        ) : (
          <>
            <Figure
              hero
              label="Last 7 days"
              value={money(m.in7)}
              note={`${m.sales7} ${m.sales7 === 1 ? "sale" : "sales"}`}
              href="/admin/money?tab=ledger"
            />
            {m.failed30 > 0 && (
              <Link href="/admin/money?tab=ledger" className={ui.note}>
                <Chip tone="bad">
                  {show(m.failed30)} failed {m.failed30 === 1 ? "payment" : "payments"}
                </Chip>
              </Link>
            )}
          </>
        )}
      </Pane>

      <Pane title="Sign-ups" more={["/admin/people?sort=new", "Everyone new"]}>
        <Figures n={2}>
          <Figure label="Today" value={show(t.signups.today)} />
          <Figure label="Last 7 days" value={show(t.signups.week)} />
        </Figures>
        <BarChart bars={t.signups.byDay} label="Sign-ups each day, the last 14 days" />
      </Pane>

      <Pane title="Sessions" more={["/admin/private", "Open Private"]}>
        <Figures n={2}>
          <Figure label="Today" value={show(t.calls.today)} />
          <Figure label="Next 7 days" value={show(t.calls.week)} />
        </Figures>
        {t.calls.next.length === 0 ? (
          <Empty title="Nothing booked">Private sessions show here once a family books one.</Empty>
        ) : (
          <Rows label="Next sessions">
            {t.calls.next.slice(0, 4).map((c, i) => (
              <Row key={i} href={c.href} title={c.title} detail={c.detail} end={when(c.at, now)} />
            ))}
          </Rows>
        )}
      </Pane>
    </div>
  );
}
