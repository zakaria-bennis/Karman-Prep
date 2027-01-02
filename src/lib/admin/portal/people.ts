import "server-only";
/*
 * People: everyone in one list, and one person on one page (plan, payments, progress, guarantee,
 * family, class, sessions, notes). Reads only; the actions are in src/app/admin/people/actions.ts.
 */
import { foldName, nameWords } from "@/lib/admin/find-name";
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
import { outcomesOf } from "@/lib/attendance/read";
import { shownStatus } from "@/lib/attendance/rules";
import { readAll } from "@/lib/db/read-all";
import { guaranteeFor, type GuaranteeStatus } from "@/lib/parent/guarantee";
import { loadScoredExams } from "@/lib/portal/exam-scores";
import { examDays, predictionOf, type ScoredExam } from "@/lib/portal/predicted";
import { whyGiven } from "./act-log";
import { tellApart } from "./apart";
import { listClasses } from "./classes";
import { adb, fullName, namesApart, rows, type Row } from "./db";
import { openSchoolRoles, schoolStaff, schoolWord } from "./school-staff";
import {
  loadOfficialStart,
  UNKNOWN_START,
  type OfficialStart,
} from "@/lib/guarantee/official-start";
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

/** Every answer the student has saved, and when the last one was: quiz runs (Daily 10, sets, endless, reviews,
 *  trials, tests), skill practice, full-length exams, the daily challenge, and the retired lesson quizzes. The
 *  count once read only the retired lesson quizzes, so it showed about none for every student (data audit,
 *  2026-12-04); the last one once read only quiz runs, so a student with 86 answers had practiced "Not yet". Both
 *  come from the same read of each table: its count and its newest row; an unreadable one counts as none. */
export async function answeredBy(
  db: ReturnType<typeof adb>,
  clerkId: string
): Promise<{ count: number; last: string | null }> {
  type Read = PromiseLike<{ count: number | null; data: unknown }>;
  const read = (q: Read) =>
    Promise.resolve(q).then(
      (r) => ({
        count: r.count ?? 0,
        last: (r.data as Array<{ at: string | null }> | null)?.[0]?.at ?? null,
      }),
      () => ({ count: 0, last: null })
    );
  const of = (table: string, at = "answered_at") =>
    db.from(table).select(`at:${at}`, { count: "exact" }).eq("student_id", clerkId);
  const newest = { ascending: false, nullsFirst: false };
  const all = await Promise.all([
    read(
      of("quiz_run_responses")
        // a time trial keeps its unanswered questions as blank rows: not answers
        .neq("student_answer", "")
        .order("answered_at", newest)
        .limit(1)
    ),
    read(of("catalog_practice_responses").order("answered_at", newest).limit(1)),
    read(
      of("exam_responses", "updated_at")
        .not("answer", "is", null)
        .order("updated_at", newest)
        .limit(1)
    ),
    read(of("daily_challenge_answers").order("answered_at", newest).limit(1)),
    read(of("question_responses").order("answered_at", newest).limit(1)),
  ]);
  return {
    count: all.reduce((n, r) => n + r.count, 0),
    last: all.reduce<string | null>(
      (last, r) => (r.last && (!last || Date.parse(r.last) > Date.parse(last)) ? r.last : last),
      null
    ),
  };
}

/** Everyone, newest first, with the plan each is on now. Filtered by words, role and plan. Throws when they cannot
 *  be read: an empty list would say nobody has signed up. */
export async function listPeople(opts: {
  q?: string;
  role?: RoleFilter;
  plan?: string;
}): Promise<{ people: PersonRow[]; counts: Record<string, number> }> {
  const now = new Date();
  const [users, subs, grants, school] = await Promise.all([
    readAll<U>((f, t) =>
      adb()
        .from("users")
        .select("id, clerk_id, role, email, first_name, last_name, created_at")
        .not(...NOT_ERASED)
        .order("created_at", { ascending: false })
        .order("id")
        .range(f, t)
    ),
    loadSubscriptions(),
    loadGrants(),
    // unread, a teacher is called what their account is
    openSchoolRoles().catch(() => null),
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
    const atSchool = u.role === "admin" || u.role === "parent" ? undefined : school?.get(u.id);
    return {
      id: u.id,
      name: fullName(u),
      email: u.email,
      role: u.role,
      plan: atSchool
        ? schoolWord(atSchool)
        : u.role === "student"
          ? PLAN_LABEL[plan.planId]
          : roleWord(u.role),
      planId: plan.planId,
      createdAt: u.created_at,
    };
  });
  const words = nameWords(opts.q ?? "");
  const found = all.filter((p) => {
    if (opts.plan && p.planId !== opts.plan) return false;
    const hay = foldName(`${p.name} ${p.email ?? ""}`);
    return words.every((w) => hay.includes(w));
  });
  const roleOf = (p: PersonRow) => (p.role === "affiliate_tutor" ? "tutor" : p.role);
  // each role's number is what pressing it shows: of the people the search found
  const counts: Record<string, number> = { all: found.length };
  for (const p of found) counts[roleOf(p)] = (counts[roleOf(p)] ?? 0) + 1;
  const people = found.filter((p) => !opts.role || opts.role === "all" || roleOf(p) === opts.role);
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
  /** When they last answered a question, anywhere `answered` counts. */
  lastActive: string | null;
  family: Array<{ id: string; name: string; role: string; email: string | null }>;
  cohort: { id: string; name: string; joinedAt: string } | null;
  tutor: { id: string; name: string } | null;
  /** `status`: "late" is a session that took place and is not written up. */
  sessions: Array<{
    id: string;
    at: string;
    status: string;
    minutes: number | null;
  }>;
  notes: Array<{ id: string; body: string; at: string; author: string }>;
  /** Tutors: the students they teach. */
  students: Array<{ id: string; name: string }>;
  retakes: number;
  /** A school's teacher or administrator: their school, and whether it is closed. */
  school: { name: string; admin: boolean; closed: boolean } | null;
  /** Why each plan an admin gave them was given, by the plan's id. */
  why: Map<string, string>;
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

type School = { name: string; closed_at: string | null };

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
    taught,
    staff,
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
    rows<{
      id: string;
      scheduled_start: string;
      status: string;
      duration_minutes: number | null;
      recap_email_sent: boolean | null;
    }>(
      db
        .from("bookings")
        .select("id, scheduled_start, status, duration_minutes, recap_email_sent")
        .or(`student_id.eq.${id},tutor_id.eq.${id}`)
        .is("cohort_id", null)
        .order("scheduled_start", { ascending: false })
        .limit(100)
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
    role === "tutor" || role === "affiliate_tutor"
      ? rows<{ student_user_id: string }>(
          db
            .from("tutor_assignments")
            .select("student_user_id")
            .eq("tutor_user_id", id)
            .is("ended_at", null)
        )
      : Promise.resolve([] as Array<{ student_user_id: string }>),
    rows<{ role: string; school: School | School[] | null }>(
      db
        .from("school_members")
        .select("role, school:schools!school_members_school_id_fkey (name, closed_at)")
        .eq("user_id", id)
        .order("created_at", { ascending: true })
    ),
  ]);

  const subscriptions = subRows.map(mapSubscription);
  const grants = grantRows.map(mapGrant);
  // Pro from a tutor's code stands while the tutor's own plan does
  const sponsorIds = grants.flatMap((g) => (g.sponsorUserId ? [g.sponsorUserId] : []));
  const ended = (s: { scheduled_start: string; duration_minutes: number | null }) =>
    Date.parse(s.scheduled_start) + (s.duration_minutes ?? 60) * 60_000 <= now;
  const [sponsors, seats, why, outcomes] = await Promise.all([
    loadSubscriptions([...new Set(sponsorIds)]),
    seatsFor(grantRows as unknown as GrantRow[]),
    whyGiven(id, grants),
    outcomesOf(
      db,
      sessions.filter(ended).map((s) => s.id)
    ),
  ]);
  const staffAt = staff.flatMap((m) =>
    [m.school].flat().flatMap((s) => (s ? [{ ...s, admin: m.role === "admin" }] : []))
  );
  // the school their own portal opens: the first that is open (lib/school/access.ts)
  const theirs = staffAt.find((s) => !s.closed_at) ?? staffAt[0];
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
  const names = namesApart(others.values());
  const called = (who: string) => names.get(who) ?? "Someone";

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
    answered: answered.count,
    lastActive: answered.last,
    family: links.map((l) => {
      const other = others.get(l.parent_user_id === id ? l.student_user_id : l.parent_user_id);
      return {
        id: other?.id ?? "",
        name: other ? called(other.id) : "Someone",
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
          name: called(assignment[0].tutor_user_id),
        }
      : null,
    sessions: sessions.map((s) => ({
      id: s.id,
      at: s.scheduled_start,
      status: reported(shownStatus(s.status, outcomes.get(s.id)), ended(s), !!s.recap_email_sent),
      minutes: s.duration_minutes,
    })),
    notes: notes.map((n) => ({
      id: n.id,
      body: n.body,
      at: n.created_at,
      author: n.author_user_id ? called(n.author_user_id) : "Admin",
    })),
    students: taught.map((t) => ({
      id: t.student_user_id,
      name: called(t.student_user_id),
    })),
    retakes: Number(u.diagnostic_retakes_remaining ?? 0),
    school: theirs ? { name: theirs.name, admin: theirs.admin, closed: !!theirs.closed_at } : null,
    why,
  };
}

/** A session that took place is done once its status went to the parents, and not written up until then: what Tutor pay
 *  (lib/tutor-pay/rules.ts) and Today go by. Sending the status leaves the booking itself "scheduled". */
const reported = (status: string, over: boolean, sent: boolean) =>
  over && (status === "scheduled" || status === "completed")
    ? sent
      ? "completed"
      : "late"
    : status;

/** Everyone who can be a Private student's tutor: role tutor only (the booking function accepts no
 *  other), by name, with whether their calendar is connected with a booking type. */
export async function tutorChoices(): Promise<
  Array<{ id: string; name: string; calendar: boolean }>
> {
  const [list, school] = await Promise.all([
    rows<Row>(
      adb()
        .from("users")
        .select("id, first_name, last_name, email, cal_connected_at, cal_event_type_id")
        .eq("role", "tutor")
        .not(...NOT_ERASED)
    ),
    schoolStaff(),
  ]);
  return tellApart(
    list
      .filter((u) => !school.has(String(u.id)))
      .map((u) => ({
        id: String(u.id),
        name: fullName(u),
        email: typeof u.email === "string" ? u.email : null,
        calendar: !!u.cal_connected_at && !!u.cal_event_type_id,
      })),
    (u) => u.email
  )
    .map(({ id, name, calendar }) => ({ id, name, calendar }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Classes a student can be placed in: not finished (cohortEnded: closed, archived, completed or its
 *  SAT past), with their seats, each under the name that tells it apart. */
export async function openClasses(): Promise<
  Array<{ id: string; name: string; seats: number; filled: number }>
> {
  return (await listClasses())
    .filter((c) => !c.ended)
    .map((c) => ({ id: c.id, name: c.label, seats: c.seats, filled: c.filled }));
}
