import "server-only";
/*
 * People: everyone in one list, and one person on one page (plan, payments, progress, guarantee,
 * family, class, sessions, notes). Reads only; the actions are in src/app/admin/people/actions.ts.
 */
import { NOT_ERASED } from "@/lib/account/erased";
import {
  PLAN_LABEL,
  activeAffiliateSponsors,
  effectivePlan,
  loadGrants,
  loadSubscriptions,
  mapGrant,
  mapSubscription,
  type EffectivePlan,
  type GrantInfo,
  type SubscriptionInfo,
} from "@/lib/admin/plans";
import { purchaseCharges, subscriptionCharges, type Charge } from "@/lib/admin/money/ledger";
import { lateBuyers } from "@/lib/guarantee/late-buyers";
import { salesOf, type GrantRow, type RefundRow, type SeatRow } from "@/lib/admin/money/load";
import { readAll } from "@/lib/db/read-all";
import { guaranteeFor, type GuaranteeStatus } from "@/lib/parent/guarantee";
import { loadScoredExams } from "@/lib/portal/exam-scores";
import { examDays, predictionOf, type ScoredExam } from "@/lib/portal/predicted";
import { cohortEnded } from "@/lib/checkout/cohort-ended";
import { adb, fullName, rows, type Row } from "./db";
import {
  loadOfficialStart,
  UNKNOWN_START,
  type OfficialStart,
} from "@/lib/guarantee/official-start";
import { centralDay } from "@/lib/dates/test-day";
import { personStripeUrl, stripeTestMode } from "@/lib/admin/stripe-link";
import { startChoicesFor, type StartChoice } from "./start-choices";

export const ROLES = ["student", "parent", "tutor", "admin"] as const;
export type RoleFilter = (typeof ROLES)[number] | "all";

export interface PersonRow {
  id: string;
  name: string;
  email: string | null;
  role: string;
  plan: string;
  planId: string;
  createdAt: string;
}

type U = {
  id: string;
  clerk_id: string;
  role: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  created_at: string;
};

export function roleWord(role: string): string {
  return (
    {
      student: "Student",
      parent: "Parent",
      tutor: "Tutor",
      admin: "Admin",
      affiliate_tutor: "Affiliate tutor",
    }[role] ?? role
  );
}

function group<T>(items: T[], key: (t: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const i of items) m.set(key(i), [...(m.get(key(i)) ?? []), i]);
  return m;
}

/** Every answer the student has saved: quiz runs (Daily 10, sets, endless, reviews, trials, tests),
 *  skill practice, full-length exams, the daily challenge, and the retired lesson quizzes. This once
 *  read only the retired lesson quizzes, so it showed about none for every student (data audit,
 *  2026-12-04). A count each, never the rows; an unreadable one counts as none. */
export async function answeredBy(db: ReturnType<typeof adb>, clerkId: string): Promise<number> {
  const count = (q: PromiseLike<{ count: number | null }>) =>
    Promise.resolve(q).then(
      (r) => r.count ?? 0,
      () => 0
    );
  const head = { count: "exact" as const, head: true };
  const counts = await Promise.all([
    count(
      db
        .from("quiz_run_responses")
        .select("id", head)
        .eq("student_id", clerkId)
        // a time trial keeps its unanswered questions as blank rows: not answers
        .neq("student_answer", "")
    ),
    count(db.from("catalog_practice_responses").select("id", head).eq("student_id", clerkId)),
    count(
      db
        .from("exam_responses")
        .select("question_id", head)
        .eq("student_id", clerkId)
        .not("answer", "is", null)
    ),
    count(db.from("daily_challenge_answers").select("day", head).eq("student_id", clerkId)),
    count(db.from("question_responses").select("id", head).eq("student_id", clerkId)),
  ]);
  return counts.reduce((a, b) => a + b, 0);
}

/** Everyone, newest first, with the plan each is on now. Filtered by words, role and plan. */
export async function listPeople(opts: {
  q?: string;
  role?: RoleFilter;
  plan?: string;
}): Promise<{ people: PersonRow[]; counts: Record<string, number> }> {
  const now = new Date();
  const [users, subs, grants] = await Promise.all([
    readAll<U>((f, t) =>
      adb()
        .from("users")
        .select("id, clerk_id, role, email, first_name, last_name, created_at")
        .not(...NOT_ERASED)
        .order("created_at", { ascending: false })
        .order("id")
        .range(f, t)
    ).catch(() => [] as U[]),
    loadSubscriptions(),
    loadGrants(),
  ]);
  const subsBy = group(subs.rows, (s) => s.userId);
  const grantsBy = group(grants.rows, (g) => g.userId);
  const sponsors = activeAffiliateSponsors(subs.rows, now);
  const all: PersonRow[] = users.map((u) => {
    const plan = effectivePlan(
      subsBy.get(u.clerk_id) ?? [],
      [...(grantsBy.get(u.clerk_id) ?? []), ...(grantsBy.get(u.id) ?? [])],
      now,
      sponsors
    );
    return {
      id: u.id,
      name: fullName(u),
      email: u.email,
      role: u.role,
      plan: u.role === "student" ? PLAN_LABEL[plan.planId] : roleWord(u.role),
      planId: plan.planId,
      createdAt: u.created_at,
    };
  });
  const counts: Record<string, number> = { all: all.length };
  for (const p of all) {
    const r = p.role === "affiliate_tutor" ? "tutor" : p.role;
    counts[r] = (counts[r] ?? 0) + 1;
  }
  const words = (opts.q ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const people = all.filter((p) => {
    const role = p.role === "affiliate_tutor" ? "tutor" : p.role;
    if (opts.role && opts.role !== "all" && role !== opts.role) return false;
    if (opts.plan && p.planId !== opts.plan) return false;
    const hay = `${p.name} ${p.email ?? ""}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  return { people, counts };
}

export interface Person {
  id: string;
  clerkId: string;
  name: string;
  email: string | null;
  role: string;
  createdAt: string;
  satDate: string | null;
  goal: number | null;
  onboarded: boolean;
  plan: EffectivePlan;
  planLabel: string;
  subscriptions: SubscriptionInfo[];
  grants: GrantInfo[];
  charges: Charge[];
  refunds: Array<{ amount: number; issuedAt: string; reason: string | null }>;
  hourPurchases: Array<{ hours: number; amount: number; at: string }>;
  /** This person's page on Stripe's dashboard, where refunds are made; null with no Stripe id. */
  stripeUrl: string | null;
  score: { current: number | null; first: number | null; tests: number };
  /** The guarantee's official start (official-start.ts); null with none, never practice. */
  start: OfficialStart | null;
  startInReview: boolean;
  /** What the admin may put in place of a voided start: this student's finished placement exams and
   *  "before" reports with a score, never ruled fake. */
  startChoices: StartChoice[];
  /** The start could not be read: show nothing about it. */
  startUnknown: boolean;
  /** No live start because an admin voided it: the family sees "In review" until an admin sets one. */
  startVoided: boolean;
  guarantee: GuaranteeStatus | null;
  /** A Cohort paid for after its first class, which has no guarantee. */
  noGuarantee: boolean;
  answered: number;
  lastActive: string | null;
  family: Array<{ id: string; name: string; role: string; email: string | null }>;
  cohort: { id: string; name: string; joinedAt: string } | null;
  tutor: { id: string; name: string } | null;
  sessions: Array<{ id: string; at: string; status: string; minutes: number | null }>;
  notes: Array<{ id: string; body: string; at: string; author: string }>;
  /** Tutors: the students they teach. */
  students: Array<{ id: string; name: string }>;
  retakes: number;
}

const newest = <T>(list: T[], at: (t: T) => string | null | undefined): T[] =>
  [...list].sort((a, b) => String(at(b) ?? "").localeCompare(String(at(a) ?? "")));

/** Every Stripe id we hold for a person, newest first within each kind. */
function stripeIds(
  subRows: Row[],
  grants: GrantInfo[],
  hours: Array<{ created_at: string; stripe_payment_intent_id: string | null }>
) {
  const subs = newest(subRows, (r) => r.created_at as string | null);
  const text = (v: unknown) => (typeof v === "string" && v ? [v] : []);
  return {
    customers: subs.flatMap((r) => text(r.stripe_customer_id)),
    subscriptions: subs.flatMap((r) => text(r.stripe_subscription_id)),
    payments: newest(hours, (h) => h.created_at).flatMap((h) => text(h.stripe_payment_intent_id)),
    checkouts: newest(
      grants.filter((g) => g.source === "purchase"),
      (g) => g.startsAt
    ).flatMap((g) => text(g.sourceRef)),
  };
}

/** The paid reservations behind a person's Cohort seats: they say how each was paid. */
async function seatsFor(grants: readonly GrantRow[]): Promise<SeatRow[]> {
  const refs = grants.flatMap((g) =>
    g.source === "purchase" && g.plan_id === "cohort" && g.source_ref ? [g.source_ref] : []
  );
  const front = "reservation:";
  const read = (column: string, keys: string[]) =>
    keys.length
      ? rows<SeatRow>(
          adb()
            .from("seat_reservations")
            .select("id, stripe_checkout_session_id, program_id, payment_option, paid_at")
            .not("paid_at", "is", null)
            .in(column, keys)
        )
      : Promise.resolve([]);
  const [byId, byCheckout] = await Promise.all([
    read(
      "id",
      refs.filter((r) => r.startsWith(front)).map((r) => r.slice(front.length))
    ),
    read(
      "stripe_checkout_session_id",
      refs.filter((r) => !r.startsWith(front))
    ),
  ]);
  return [...byId, ...byCheckout];
}

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

/** One person, everything the founder needs on one page; null when there is no such person. */
export async function loadPerson(id: string): Promise<Person | null> {
  if (!isUuid(id)) return null;
  const db = adb();
  const [u] = await rows<Row>(db.from("users").select("*").eq("id", id).limit(1));
  if (!u) return null;
  const clerkId = String(u.clerk_id ?? "");
  const role = String(u.role ?? "student");
  const now = Date.now();
  const [
    subRows,
    grantRows,
    refunds,
    hours,
    scoreMap,
    official,
    links,
    member,
    assignment,
    sessions,
    notes,
    answered,
    lastRun,
    taught,
  ] = await Promise.all([
    rows<Row>(db.from("subscriptions").select("*").eq("user_id", clerkId)),
    rows<Row>(db.from("plan_grants").select("*").in("user_id", [clerkId, id])),
    rows<RefundRow>(
      db.from("refunds").select("user_id, amount_cents, issued_at, reason").eq("user_id", id)
    ),
    rows<{
      hours: number;
      amount_cents: number;
      created_at: string;
      stripe_payment_intent_id: string | null;
    }>(
      db
        .from("private_hour_purchases")
        .select("hours, amount_cents, created_at, stripe_payment_intent_id")
        .eq("user_id", id)
    ),
    loadScoredExams(db, [clerkId], "admin-person").catch(() => new Map<string, ScoredExam[]>()),
    loadOfficialStart(db, clerkId).catch(() => UNKNOWN_START),
    rows<{ parent_user_id: string; student_user_id: string }>(
      db
        .from("parent_student_links")
        .select("parent_user_id, student_user_id")
        .or(`parent_user_id.eq.${id},student_user_id.eq.${id}`)
    ),
    rows<{ cohort_id: string; joined_at: string; cohorts: { name: string } | null }>(
      db
        .from("cohort_members")
        .select("cohort_id, joined_at, cohorts(name)")
        .eq("user_id", id)
        .is("left_at", null)
        .limit(1)
    ),
    rows<{ tutor_user_id: string }>(
      db
        .from("tutor_assignments")
        .select("tutor_user_id")
        .eq("student_user_id", id)
        .is("ended_at", null)
        .limit(1)
    ),
    rows<{ id: string; scheduled_start: string; status: string; duration_minutes: number | null }>(
      db
        .from("bookings")
        .select("id, scheduled_start, status, duration_minutes")
        .or(`student_id.eq.${id},tutor_id.eq.${id}`)
        .is("cohort_id", null)
        .order("scheduled_start", { ascending: false })
        .limit(30)
    ),
    rows<{ id: string; body: string; created_at: string; author_user_id: string | null }>(
      db
        .from("crm_notes")
        .select("id, body, created_at, author_user_id")
        .in("contact_key", [
          ...(typeof u.email === "string" && u.email ? [u.email.trim().toLowerCase()] : []),
          `user:${id}`,
        ])
        .order("created_at", { ascending: false })
        .limit(30)
    ),
    answeredBy(db, clerkId),
    rows<{ started_at: string }>(
      db
        .from("quiz_runs")
        .select("started_at")
        .eq("student_id", clerkId)
        .order("started_at", { ascending: false })
        .limit(1)
    ),
    role === "tutor" || role === "affiliate_tutor"
      ? rows<{ student_user_id: string }>(
          db
            .from("tutor_assignments")
            .select("student_user_id")
            .eq("tutor_user_id", id)
            .is("ended_at", null)
        )
      : Promise.resolve([] as Array<{ student_user_id: string }>),
  ]);

  const subscriptions = subRows.map(mapSubscription);
  const grants = grantRows.map(mapGrant);
  // Pro from a tutor's code stands while the tutor's own plan does
  const sponsorIds = grants.flatMap((g) => (g.sponsorUserId ? [g.sponsorUserId] : []));
  const [sponsors, seats] = await Promise.all([
    loadSubscriptions([...new Set(sponsorIds)]),
    seatsFor(grantRows as unknown as GrantRow[]),
  ]);
  const plan = effectivePlan(
    subscriptions,
    grants,
    new Date(now),
    activeAffiliateSponsors(sponsors.rows, new Date(now))
  );
  const charges = [
    ...subscriptions.flatMap((s, i) =>
      subscriptionCharges(
        {
          userId: clerkId,
          planId: s.planId ?? "",
          term: s.billingTerm ?? "month",
          status: s.status,
          createdAt: s.createdAt ?? "",
          canceledAt: (subRows[i].canceled_at as string | null) ?? null,
          trialEnd: s.trialEnd,
        },
        now
      )
    ),
    // as the Money page counts them: a deposit and its payments, and a sale taken back
    ...salesOf(grantRows as unknown as GrantRow[], seats, refunds, () => id).flatMap((p) =>
      purchaseCharges(p, now)
    ),
  ].sort((a, b) => b.at - a.at);

  // the full-length exams, as the student's own Progress counts them; the level check is not one
  const exams = examDays(scoreMap.get(clerkId) ?? [], now);
  const predicted = predictionOf(exams, now).now;
  const guaranteed = ["cohort", "private-10", "private-20"].includes(plan.planId);
  const late = plan.planId === "cohort" && (await lateBuyers(db, [clerkId])).has(clerkId);
  const startChoices =
    guaranteed && !late && clerkId ? await startChoicesFor({ clerk: clerkId }) : [];

  const otherIds = [
    ...links.map((l) => (l.parent_user_id === id ? l.student_user_id : l.parent_user_id)),
    ...assignment.map((a) => a.tutor_user_id),
    ...taught.map((t) => t.student_user_id),
    ...notes.map((n) => n.author_user_id).filter((x): x is string => !!x),
  ];
  const others = new Map<string, U>();
  if (otherIds.length)
    for (const o of await rows<U>(
      db
        .from("users")
        .select("id, clerk_id, role, email, first_name, last_name, created_at")
        .in("id", [...new Set(otherIds)])
    ))
      others.set(o.id, o);

  return {
    id,
    clerkId,
    name: fullName(u),
    email: (u.email as string | null) ?? null,
    role,
    createdAt: String(u.created_at ?? ""),
    satDate: (u.sat_test_date as string | null) ?? null,
    goal: (u.goal_sat_score as number | null) ?? null,
    onboarded: !!u.onboarding_completed_at,
    plan,
    planLabel: PLAN_LABEL[plan.planId],
    subscriptions,
    grants,
    charges,
    refunds: refunds.map((r) => ({
      amount: r.amount_cents / 100,
      issuedAt: r.issued_at,
      reason: r.reason,
    })),
    hourPurchases: hours.map((h) => ({
      hours: h.hours,
      amount: h.amount_cents / 100,
      at: h.created_at,
    })),
    stripeUrl: personStripeUrl(stripeIds(subRows, grants, hours), stripeTestMode()),
    score: {
      current: predicted,
      first: exams[0]?.total ?? null,
      tests: exams.length,
    },
    start: official.start,
    startInReview: official.inReview,
    startUnknown: official.unknown,
    startVoided: official.voided,
    startChoices,
    noGuarantee: late,
    guarantee:
      guaranteed && !late
        ? guaranteeFor(plan.planId, official.start?.score ?? null, predicted)
        : null,
    answered,
    lastActive: lastRun[0]?.started_at ?? null,
    family: links.map((l) => {
      const other = others.get(l.parent_user_id === id ? l.student_user_id : l.parent_user_id);
      return {
        id: other?.id ?? "",
        name: fullName(other),
        role: other?.role ?? "",
        email: other?.email ?? null,
      };
    }),
    cohort: member[0]
      ? {
          id: member[0].cohort_id,
          name: member[0].cohorts?.name ?? "A class",
          joinedAt: member[0].joined_at,
        }
      : null,
    tutor: assignment[0]
      ? {
          id: assignment[0].tutor_user_id,
          name: fullName(others.get(assignment[0].tutor_user_id)),
        }
      : null,
    sessions: sessions.map((s) => ({
      id: s.id,
      at: s.scheduled_start,
      status: s.status,
      minutes: s.duration_minutes,
    })),
    notes: notes.map((n) => ({
      id: n.id,
      body: n.body,
      at: n.created_at,
      author: n.author_user_id ? fullName(others.get(n.author_user_id)) : "Admin",
    })),
    students: taught.map((t) => ({
      id: t.student_user_id,
      name: fullName(others.get(t.student_user_id)),
    })),
    retakes: Number(u.diagnostic_retakes_remaining ?? 0),
  };
}

/** Everyone who can be a Private student's tutor: role tutor only (the booking function accepts no
 *  other), by name, with whether their calendar is connected with a booking type. */
export async function tutorChoices(): Promise<
  Array<{ id: string; name: string; calendar: boolean }>
> {
  const list = await rows<Row>(
    adb()
      .from("users")
      .select("id, first_name, last_name, email, cal_connected_at, cal_event_type_id")
      .eq("role", "tutor")
      .not(...NOT_ERASED)
      .limit(500)
  );
  return list
    .map((u) => ({
      id: String(u.id),
      name: fullName(u),
      calendar: !!u.cal_connected_at && !!u.cal_event_type_id,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Classes a student can be placed in: not finished (cohortEnded: closed, archived, completed or its
 *  SAT past), with their seats. */
export async function openClasses(): Promise<
  Array<{ id: string; name: string; seats: number; filled: number }>
> {
  const db = adb();
  // the Central day, as the Cohort check counts it (src/lib/dates/test-day.ts)
  const today = centralDay();
  const [classes, members] = await Promise.all([
    rows<{
      id: string;
      name: string;
      max_size: number | null;
      status: string;
      sat_date: string | null;
      ended_at: string | null;
      archived_at: string | null;
    }>(
      db
        .from("cohorts")
        .select("id, name, max_size, status, sat_date, ended_at, archived_at")
        .is("archived_at", null)
        .order("created_at", { ascending: false })
    ),
    rows<{ cohort_id: string }>(db.from("cohort_members").select("cohort_id").is("left_at", null)),
  ]);
  return classes
    .filter((c) => !cohortEnded(c, today))
    .map((c) => ({
      id: c.id,
      name: c.name,
      seats: c.max_size ?? 6,
      filled: members.filter((m) => m.cohort_id === c.id).length,
    }));
}
