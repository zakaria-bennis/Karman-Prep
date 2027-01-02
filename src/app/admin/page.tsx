// /admin: Today. First what waits on the founder, each thing a row that opens and is settled where it
// is; then the business a day at a time. The two are read apart, so a slow one never holds the other.
import type { Metadata } from "next";
import { Suspense } from "react";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { glass } from "@/components/portal-kit/kit";
import { adminNames, didSince } from "@/lib/admin/portal/activity";
import { DAY } from "@/lib/admin/portal/db";
import { anyTestAccounts, dayOf, loadDays } from "@/lib/admin/portal/days";
import { adminPage } from "@/lib/admin/portal/guard";
import { loadNeeds } from "@/lib/admin/portal/needs";
import { loadNextUp } from "@/lib/admin/portal/today";
import Days from "./_today/Days";
import Waiting from "./_today/Waiting";
import t from "./_today/today.module.css";

// the layout's template is for the pages under it: this one, beside it, would get the site's ("| Karman")
export const metadata: Metadata = { title: { absolute: "Today | Karman admin" } };
export const dynamic = "force-dynamic";

export default async function TodayPage() {
  await adminPage();
  const now = Date.now();
  return (
    <div className={t.page}>
      <Suspense fallback={<WaitingSoon />}>
        <NeedsHim now={now} />
        {/* they come under the list once it is there: drawn sooner, they jumped as its height changed */}
        <Suspense fallback={<div className={`${glass} ${t.daysSoon}`} aria-hidden="true" />}>
          <TheDays now={now} />
        </Suspense>
      </Suspense>
    </div>
  );
}

async function NeedsHim({ now }: { now: number }) {
  const [needs, next, did] = await Promise.all([
    loadNeeds(now),
    loadNextUp(now),
    didSince(new Date(now - DAY).toISOString()),
  ]);
  const today = did.filter((d) => dayOf(d.at) === dayOf(now));
  const names = await adminNames(today.map((d) => d.admin_id));
  return (
    <Waiting
      needs={needs}
      next={next}
      doneToday={today.map((d) => ({
        words: d.words,
        at: d.at,
        by: names.get(d.admin_id ?? "") ?? null,
        waited: d.waited,
      }))}
    />
  );
}

async function TheDays({ now }: { now: number }) {
  const [days, testers] = await Promise.all([
    loadDays(now).catch((err) => {
      console.error("[admin/today] the days could not be read", err);
      return null;
    }),
    anyTestAccounts(),
  ]);
  return days ? <Days days={days} testers={testers} /> : <DidntLoad />;
}

/** The shape of the first screen while it is read. */
function WaitingSoon() {
  return (
    <div className={t.today} role="status" aria-label="Loading">
      <div className={`${glass} ${t.side}`}>
        <span className={t.ringSoon} />
      </div>
      <div className={`${glass} ${t.main}`}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={t.rowSoon} />
        ))}
      </div>
    </div>
  );
}
