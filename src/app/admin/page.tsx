// /admin: Today. First what waits on the founder, each thing a row that opens and is settled where it
// is; then the business a day at a time. The two are read apart, so a slow one never holds the other.
import type { Metadata } from "next";
import { Suspense } from "react";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { money as cents } from "@/components/portal-kit/format";
import { glass } from "@/components/portal-kit/kit";
import { didSince } from "@/lib/admin/portal/activity";
import { DAY } from "@/lib/admin/portal/db";
import { dayOf, loadDays, type AdminDay } from "@/lib/admin/portal/days";
import { adminPage } from "@/lib/admin/portal/guard";
import { loadNeeds } from "@/lib/admin/portal/needs";
import { loadNextUp } from "@/lib/admin/portal/today";
import Days from "./_today/Days";
import Lines from "./_today/Lines";
import Waiting from "./_today/Waiting";
import t from "./_today/today.module.css";

export const metadata: Metadata = { title: "Today | Karman admin" };
export const dynamic = "force-dynamic";

type Read = Promise<AdminDay[] | null>;

export default async function TodayPage() {
  await adminPage();
  const now = Date.now();
  const days: Read = loadDays(now).catch((err) => {
    console.error("[admin/today] the days could not be read", err);
    return null;
  });
  return (
    <div className={t.page}>
      <Suspense fallback={<WaitingSoon />}>
        <NeedsHim now={now} days={days} />
      </Suspense>
      <Suspense fallback={<div className={`${glass} ${t.daysSoon}`} aria-hidden="true" />}>
        <TheDays days={days} />
      </Suspense>
    </div>
  );
}

async function NeedsHim({ now, days }: { now: number; days: Read }) {
  const [needs, next, did] = await Promise.all([
    loadNeeds(now),
    loadNextUp(now),
    didSince(new Date(now - DAY).toISOString()),
  ]);
  return (
    <Waiting
      needs={needs}
      next={next}
      doneToday={did.filter((d) => dayOf(d.at) === dayOf(now)).map((d) => d.words)}
      lines={
        <Suspense fallback={null}>
          <Said days={days} />
        </Suspense>
      }
    />
  );
}

/** What the last seven days brought, one line each. */
async function Said({ days }: { days: Read }) {
  const week = (await days)?.slice(-7) ?? [];
  const sum = (of: (d: AdminDay) => number | null) => week.reduce((n, d) => n + (of(d) ?? 0), 0);
  const money = sum((d) => d.money);
  const people = sum((d) => d.people);
  const answers = sum((d) => d.answers);
  const lines = [
    money > 0 && `${cents(Math.round(money * 100))} in the last 7 days`,
    people > 0 && `${people} new ${people === 1 ? "person" : "people"} in the last 7 days`,
    answers > 0 && `${answers.toLocaleString("en-US")} questions answered in the last 7 days`,
  ];
  return <Lines lines={lines.filter((l): l is string => !!l)} />;
}

async function TheDays({ days }: { days: Read }) {
  const read = await days;
  return read ? <Days days={read} /> : <DidntLoad />;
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
