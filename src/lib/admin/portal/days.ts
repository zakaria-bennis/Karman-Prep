import "server-only";
/*
 * What happened, a day at a time, for Today's second panel: money, new people, answers, sessions and
 * workshops, the last two weeks. The money is the same ledger Money reads; a number that could not be
 * read is null and is said, never shown as 0.
 */
import { ledger, type ChargeKind } from "@/lib/admin/money/ledger";
import { loadRevenueOrNull } from "@/lib/admin/money/load";
import { partsOf, type Parts } from "@/lib/admin/money/made-of";
import { isReal, REAL_SIGN_IN } from "@/lib/admin/money/made-up";
import { PLAN_LABEL } from "@/lib/admin/plans";
import { didSince } from "./activity";
import { answersPerDay } from "./answers-per-day";
import { readAllCounted, readByIds } from "@/lib/db/read-all";
import { endOfCentralDay } from "@/lib/dates/test-day";
import { adb, count, DAY, fullName, namesApart, rows } from "./db";
import { leadWords } from "./today";
import { calledIn } from "./apart";

export const DAYS_BACK = 14;
/** As many as one day lists; its figures, and the line under the list, say how many there were. */
export const DAY_LISTS = 100;

export interface DayItem {
  at: string;
  kind: "money" | "back" | "person" | "lead" | "session" | "workshop";
  title: string;
  detail: string;
  /** What it was worth, for money. */
  worth?: number;
  /** Which kind of payment it was. */
  charge?: ChargeKind;
  href: string | null;
}

export interface AdminDay {
  /** "2026-12-22", in Central. */
  key: string;
  money: number | null;
  /** What the money is made of; null when it could not be read. */
  parts: Parts | null;
  people: number | null;
  answers: number | null;
  sessions: number | null;
  /** The newest, DAY_LISTS at most. */
  items: DayItem[];
  /** How many things happened, listed or not. */
  all: number;
  /** What he settled that day, newest first. */
  did: string[];
}

const TZ = "America/Chicago";
// made once: making one is what takes the time, and Today asks for the day of thousands of things
const inCentral = new Intl.DateTimeFormat("en-CA", { timeZone: TZ });
export const dayOf = (at: string | number) => inCentral.format(new Date(at));

type Counted = { data: unknown[] | null; count: number | null; error: unknown };
type Person = {
  id: string;
  clerk_id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  role: string;
  created_at: string;
};
const PERSON = "id, clerk_id, first_name, last_name, email, role, created_at";
const KIND: Record<string, string> = {
  renewal: "renewed",
  deposit: "deposit",
  installment: "installment",
};

/** Whether there are test accounts, which the days leave out: then Today says so. False when it cannot be read. */
export async function anyTestAccounts(): Promise<boolean> {
  const n = await count(
    adb()
      .from("users")
      .select("id", { count: "exact", head: true })
      .not("clerk_id", "like", REAL_SIGN_IN[1])
  );
  return !!n;
}

/** The last two weeks, the oldest first and today last. */
export async function loadDays(now = Date.now()): Promise<AdminDay[]> {
  const db = adb();
  const from = now - DAYS_BACK * DAY;
  const since = new Date(from).toISOString();
  // by noon of each day, so a clock change never gives one day twice
  const noon = Date.parse(`${dayOf(now)}T18:00:00Z`);
  const keys = Array.from({ length: DAYS_BACK }, (_, i) => dayOf(noon - (DAYS_BACK - 1 - i) * DAY));
  const starts = endOfCentralDay(dayOf(noon - DAYS_BACK * DAY)).toISOString();
  const bounds = keys.map((key, i) => ({
    key,
    from: i === 0 ? starts : endOfCentralDay(keys[i - 1]).toISOString(),
    to: endOfCentralDay(key).toISOString(),
  }));
  /** Each day's newest rows with how many there were: a busy day has more than one read hands over. */
  const eachDay = async <T>(ask: (from: string, to: string) => PromiseLike<Counted>) =>
    new Map(
      await Promise.all(
        bounds.map(async (b) => {
          const { data, count, error } = await ask(b.from, b.to);
          if (error) console.error("[admin/today] a day could not be read:", error);
          return [b.key, { rows: (data ?? []) as T[], all: error ? null : (count ?? 0) }] as const;
        })
      )
    );
  const [revenue, joined, leads, booked, events, answers, did] = await Promise.all([
    loadRevenueOrNull(now),
    eachDay<Person>((a, b) =>
      db
        .from("users")
        .select(PERSON, { count: "exact" })
        .like(...REAL_SIGN_IN)
        .gte("created_at", a)
        .lt("created_at", b)
        .order("created_at", { ascending: false })
        .limit(DAY_LISTS)
    ),
    eachDay<{ id: string; email: string; name: string | null; source: string; updated_at: string }>(
      (a, b) =>
        db
          .from("marketing_leads")
          .select("id, email, name, source, updated_at", { count: "exact" })
          .gte("updated_at", a)
          .lt("updated_at", b)
          .order("updated_at", { ascending: false })
          .limit(DAY_LISTS)
    ),
    readAllCounted<{
      id: string;
      student_id: string;
      tutor_id: string | null;
      scheduled_start: string;
    }>((first, last, count) =>
      db
        .from("bookings")
        .select("id, student_id, tutor_id, scheduled_start", count)
        .is("cohort_id", null)
        .in("status", ["scheduled", "completed"])
        .gte("scheduled_start", since)
        .lte("scheduled_start", new Date(now + DAY).toISOString())
        .order("id")
        .range(first, last)
    ).catch((e) => {
      console.error("[admin/today] the sessions could not be read:", e);
      return null;
    }),
    rows<{ id: string; title: string; starts_at: string }>(
      db
        .from("live_events")
        .select("id, title, starts_at")
        .eq("kind", "workshop")
        .is("cancelled_at", null)
        .gte("starts_at", since)
        .lte("starts_at", new Date(now + DAY).toISOString())
        .limit(50)
    ),
    answersPerDay(db, since),
    didSince(since),
  ]);

  const charges = revenue
    ? ledger(revenue.subs, revenue.purchases, now).filter((c) => c.at >= from)
    : [];
  const refunds = (revenue?.refunds ?? []).filter((r) => Date.parse(r.issuedAt) >= from);
  const people = new Map<string, Person>();
  const missing = async (column: "id" | "clerk_id", keys: Array<string | null>) => {
    const all = [...new Set(keys)].filter((k): k is string => !!k);
    for (const u of await readByIds(all, (some) =>
      rows<Person>(db.from("users").select(PERSON).in(column, some))
    ))
      people.set(u[column], u);
  };
  await Promise.all([
    missing(
      "clerk_id",
      charges.map((c) => c.userId)
    ),
    missing(
      "id",
      (booked ?? []).flatMap((b) => [b.student_id, b.tutor_id])
    ),
  ]);

  // a made-up student's sessions are no business; one whose name could not be read stays
  const taught = (booked ?? []).filter((b) => isReal(people.get(b.student_id)?.clerk_id ?? null));

  const names = namesApart([...people.values(), ...[...joined.values()].flatMap((d) => d.rows)]);
  const called = (u: Person | undefined) => names.get(u?.id ?? "") ?? fullName(u);
  const asked = [...leads.values()].flatMap((d) => d.rows);
  const contact = calledIn(asked, (l) => ({ id: l.id, name: l.name || l.email, email: l.email }));
  const items: DayItem[] = [
    ...charges.map((c): DayItem => {
      const u = people.get(c.userId);
      const plan = PLAN_LABEL[c.planId as keyof typeof PLAN_LABEL] ?? c.planId;
      return {
        at: new Date(c.at).toISOString(),
        kind: "money",
        title: called(u),
        detail: KIND[c.kind] ? `${plan}, ${KIND[c.kind]}` : plan,
        worth: c.amount,
        charge: c.kind,
        href: u ? `/admin/people/${u.id}` : "/admin/money?tab=ledger",
      };
    }),
    ...refunds.map(
      (r): DayItem => ({
        at: r.issuedAt,
        kind: "back",
        title: "Refund",
        detail: r.reason ?? "",
        worth: -r.amountCents / 100,
        href: "/admin/money?tab=ledger",
      })
    ),
    ...[...joined.values()]
      .flatMap((d) => d.rows)
      .map(
        (u): DayItem => ({
          at: u.created_at,
          kind: "person",
          title: called(u),
          detail: `New ${u.role.replace("_", " ")}`,
          href: `/admin/people/${u.id}`,
        })
      ),
    ...asked.map(
      (l): DayItem => ({
        at: l.updated_at,
        kind: "lead",
        title: contact(l),
        detail: leadWords(l.source),
        href: `/admin/crm/l-${l.id}`,
      })
    ),
    ...taught.map(
      (b): DayItem => ({
        at: b.scheduled_start,
        kind: "session",
        title: called(people.get(b.student_id)),
        detail: b.tutor_id ? `Session with ${called(people.get(b.tutor_id))}` : "Session",
        href: `/admin/people/${b.student_id}`,
      })
    ),
    ...events.map(
      (e): DayItem => ({
        at: e.starts_at,
        kind: "workshop",
        title: e.title,
        detail: "Workshop",
        href: "/admin/workshops",
      })
    ),
  ];

  const byDay = new Map<string, DayItem[]>();
  for (const x of items) {
    const key = dayOf(x.at);
    const mine = byDay.get(key);
    if (mine) mine.push(x);
    else byDay.set(key, [x]);
  }
  const didOn = Map.groupBy(did, (d) => dayOf(d.at));
  return keys.map((key) => {
    const mine = byDay.get(key) ?? [];
    const came = joined.get(key)!;
    const asked = leads.get(key)!;
    // the people and the leads a busy day has beyond the ones read
    const unlisted = (came.all ?? 0) - came.rows.length + ((asked.all ?? 0) - asked.rows.length);
    return {
      key,
      money: revenue ? mine.reduce((t, x) => t + (x.worth ?? 0), 0) : null,
      parts: revenue
        ? partsOf(
            mine.flatMap((x) => (x.charge ? [{ kind: x.charge }] : [])),
            mine.filter((x) => x.kind === "back").length
          )
        : null,
      people: came.all,
      answers: answers ? (answers.get(key) ?? 0) : null,
      sessions: booked ? mine.filter((x) => x.kind === "session").length : null,
      items: mine.sort((a, b) => b.at.localeCompare(a.at)).slice(0, DAY_LISTS),
      all: mine.length + Math.max(0, unlisted),
      did: (didOn.get(key) ?? []).map((d) => d.words),
    };
  });
}
