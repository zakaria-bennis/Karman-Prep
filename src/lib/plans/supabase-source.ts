// Server only: the real PlanDataSource, backed by the service-role Supabase client.

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { readAccount } from "@/lib/auth/account-read";
import { createAdminClient } from "@/lib/supabase/server";
import { GRANT_PLAN_IDS } from "./catalog";
import { GRANT_SOURCES, type PlanDataSource, type PlanGrant } from "./plan-data";
import { tutorPlanStoppedAt } from "@/lib/tutor-affiliate/stopped";
import { SAT_DATE_PATTERN } from "./purchase-access";
import { depositSeats } from "./cohort-deposits";
import { cohortSatsOf } from "./cohort-sat";
import { freeQuestionsFrom } from "./free-start";
import { satDateMovesOf } from "./sat-date-moves";
import { TESTER_PLAN_IDS, mayUseTesterSwitch } from "./tester";

const PAGE = 1000;
const GRANT_COLUMNS =
  "id, user_id, plan_id, source, source_ref, sponsor_user_id, starts_at, expires_at, revoked_at, created_at";
const grantRowSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  plan_id: z.enum(GRANT_PLAN_IDS),
  source: z.enum(GRANT_SOURCES),
  source_ref: z.string().nullable(),
  sponsor_user_id: z.string().nullable(),
  starts_at: z.string(),
  expires_at: z.string().nullable(),
  revoked_at: z.string().nullable(),
  created_at: z.string(),
});
const toGrant = (row: z.infer<typeof grantRowSchema>): PlanGrant => ({
  id: row.id,
  userId: row.user_id,
  planId: row.plan_id,
  source: row.source,
  sourceRef: row.source_ref,
  sponsorUserId: row.sponsor_user_id,
  startsAt: row.starts_at,
  expiresAt: row.expires_at,
  revokedAt: row.revoked_at,
  createdAt: row.created_at,
});
const subscriptionRowSchema = z.object({
  user_id: z.string(),
  plan_id: z.string().nullable(),
  status: z.string(),
  current_period_end: z.string().nullable(),
  created_at: z.string().nullable(),
  trial_end: z.string().nullable(),
  canceled_at: z.string().nullish(),
  stripe_subscription_id: z.string(),
});
const idRow = z.object({ id: z.string() });
const answerRow = z.object({ question_id: z.string(), answered_at: z.string().nullish() });
const testerPlanRow = z.object({ plan_id: z.enum(TESTER_PLAN_IDS) });
const satDateRow = z.object({ sat_test_date: z.string().regex(SAT_DATE_PATTERN).nullable() });
const classOf = z.object({ tier: z.string().nullable(), sat_date: z.string().nullable() });
/** A membership's class: PostgREST returns the joined row as an object, or as a one-row array. */
const classRow = z.object({
  joined_at: z.string().nullish(),
  left_at: z.string().nullish(),
  cohort: z
    .union([classOf, z.array(classOf)])
    .nullable()
    .transform((c) => (Array.isArray(c) ? (c[0] ?? null) : c)),
});
const seatRow = z.object({
  id: z.string(),
  stripe_checkout_session_id: z.string().nullable(),
  program_id: z.string().nullable(),
});
/** A seat's statuses once paid (seat_reservations' check: started, paid, placed, cancelled). */
const SEAT_PAID = ["paid", "placed"];
/** The Cohort's classes in `cohorts.tier` (src/lib/scheduling/tiers.ts); "group" is the retired seminar. */
const COHORT_TIER = "small_group";

/**
 * Where answers are recorded: skill practice (catalog_practice_*), the earlier
 * node quizzes (quiz_attempts / question_responses) and the quiz runs
 * (quiz_runs / quiz_run_responses). Among runs the Daily 10, practice
 * sets, Domain quizzes and time trials count: the free full-length test, the diagnostic and
 * the Daily Challenge do not use up the 50 questions. A finished time trial counts every question in
 * it, answered or left blank: the round's end shows the answer and explanation of each one.
 */
export const COUNTED_RUN_KINDS = [
  "daily-ten",
  "practice-set",
  "domain-quiz",
  "time-trial",
] as const;
const ANSWER_TABLES: readonly { answers: string; kinds?: readonly string[] }[] = [
  { answers: "catalog_practice_responses" },
  { answers: "question_responses" },
  { answers: "quiz_run_responses", kinds: COUNTED_RUN_KINDS },
];

type Page = PromiseLike<{ data: unknown; error: unknown }>;
async function readAll<T>(
  schema: z.ZodType<T>,
  page: (from: number, to: number) => Page,
  what: string
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(`${what} could not be loaded`);
    const batch = z.array(schema).parse(data ?? []);
    rows.push(...batch);
    if (batch.length < PAGE) return rows;
  }
}

/** The different questions a student has answered where answers count (ANSWER_TABLES), from the day theirs
 *  count from (ResolvedPlan.freeFrom). */
export async function countedQuestionIds(
  userId: string,
  freeFrom: string | undefined,
  db: SupabaseClient = createAdminClient() as unknown as SupabaseClient
): Promise<Set<string>> {
  // the three kinds of answer at the same time, each by the answer's own student (it was the
  // quizzes first, then their answers: speed round, 2026-12-27)
  const read = await Promise.all(
    ANSWER_TABLES.map(({ answers, kinds }) =>
      readAll(
        answerRow,
        (from, to) => {
          const query = db
            .from(answers)
            .select(
              kinds ? "question_id, answered_at, quiz_runs!inner(kind)" : "question_id, answered_at"
            )
            .eq("student_id", userId);
          return (kinds ? query.in("quiz_runs.kind", [...kinds]) : query)
            .order("id", { ascending: true })
            .range(from, to);
        },
        "Answered questions"
      )
    )
  );
  // The Daily Challenge is not read here: it is free on every plan and never uses up Free's 100
  // (founder, 2026-11-23; the welcome says "100 questions, 1 full-length exam and the daily
  // challenge"). The walk of 2026-12-01 found its two answers taking the count from 100 to 98.
  const since = freeFrom === undefined ? null : Date.parse(freeFrom);
  return new Set(
    read
      .flat()
      .filter((a) => since === null || !a.answered_at || Date.parse(a.answered_at) >= since)
      .map((answer) => answer.question_id)
  );
}

/** The live grants of many students in one read (many.ts). */
export const grantsOfMany = (
  userIds: readonly string[],
  db: SupabaseClient = createAdminClient() as unknown as SupabaseClient
): Promise<PlanGrant[]> =>
  readAll(
    grantRowSchema,
    (from, to) =>
      db
        .from("plan_grants")
        .select(GRANT_COLUMNS)
        .in("user_id", [...userIds])
        .is("revoked_at", null)
        .order("id", { ascending: true })
        .range(from, to),
    "Plan grants"
  ).then((rows) => rows.map(toGrant));

/** The real data source: the service-role Supabase client (server only). */
export function supabasePlanDataSource(
  db: SupabaseClient = createAdminClient() as unknown as SupabaseClient
): PlanDataSource {
  const grantsWhere = (
    column: "user_id" | "sponsor_user_id",
    value: string,
    what: string,
    revokedToo = false
  ) =>
    readAll(
      grantRowSchema,
      (from, to) => {
        const query = db.from("plan_grants").select(GRANT_COLUMNS).eq(column, value);
        const ours = column === "sponsor_user_id" ? query.eq("source", "tutor-affiliate") : query;
        return (revokedToo ? ours : ours.is("revoked_at", null))
          .order("id", { ascending: true })
          .range(from, to);
      },
      what
    ).then((rows) => rows.map(toGrant));

  return {
    tutorPlanStoppedAt: (sub) => tutorPlanStoppedAt({ ...sub, id: sub.stripeSubscriptionId }),
    async subscriptions(userIds) {
      if (!userIds.length) return [];
      const rows = await readAll(
        subscriptionRowSchema,
        (from, to) =>
          db
            .from("subscriptions")
            .select(
              "user_id, plan_id, status, current_period_end, created_at, trial_end, canceled_at, stripe_subscription_id"
            )
            .in("user_id", [...userIds])
            .order("id", { ascending: true })
            .range(from, to),
        "Subscriptions"
      );
      return rows.map((row) => ({
        userId: row.user_id,
        planId: row.plan_id,
        status: row.status,
        currentPeriodEnd: row.current_period_end,
        createdAt: row.created_at,
        trialEnd: row.trial_end,
        canceledAt: row.canceled_at,
        stripeSubscriptionId: row.stripe_subscription_id,
      }));
    },
    grants: (userId) => grantsWhere("user_id", userId, "Plan grants"),
    everyGrant: (userId) => grantsWhere("user_id", userId, "Plan grants", true),
    sponsoredGrants: (sponsorUserId) =>
      grantsWhere("sponsor_user_id", sponsorUserId, "Sponsored grants"),
    async insertGrant(grant) {
      const inserted = await db
        .from("plan_grants")
        .upsert(
          {
            user_id: grant.userId,
            plan_id: grant.planId,
            source: grant.source,
            source_ref: grant.sourceRef,
            sponsor_user_id: grant.sponsorUserId,
            starts_at: grant.startsAt,
            expires_at: grant.expiresAt,
          },
          { onConflict: "source,source_ref,user_id", ignoreDuplicates: true }
        )
        .select(GRANT_COLUMNS);
      if (inserted.error) throw new Error("Plan grant could not be saved");
      const [row] = z.array(grantRowSchema).parse(inserted.data ?? []);
      if (row) return { grant: toGrant(row), created: true };
      const existing = await db
        .from("plan_grants")
        .select(GRANT_COLUMNS)
        .eq("source", grant.source)
        .eq("source_ref", grant.sourceRef)
        .eq("user_id", grant.userId)
        .maybeSingle();
      if (existing.error || !existing.data) throw new Error("Plan grant could not be loaded");
      return { grant: toGrant(grantRowSchema.parse(existing.data)), created: false };
    },
    async restoreGrant(id, terms) {
      const { data, error } = await db
        .from("plan_grants")
        .update({
          revoked_at: null,
          plan_id: terms.planId,
          sponsor_user_id: terms.sponsorUserId,
          starts_at: terms.startsAt,
          expires_at: terms.expiresAt,
        })
        .eq("id", id)
        .select(GRANT_COLUMNS)
        .single();
      if (error || !data) throw new Error("Plan grant could not be restored");
      return toGrant(grantRowSchema.parse(data));
    },
    async revokeGrants(match, revokedAt) {
      const query = db.from("plan_grants").update({ revoked_at: revokedAt }).is("revoked_at", null);
      const { data, error } = await (
        "grantId" in match
          ? query.eq("id", match.grantId)
          : query
              .eq("source", match.source)
              .eq("source_ref", match.sourceRef)
              .eq("user_id", match.userId)
      ).select("id");
      if (error) throw new Error("Plan grant could not be revoked");
      return (data ?? []).length;
    },
    answeredQuestionCount: async (userId, freeFrom) =>
      (await countedQuestionIds(userId, freeFrom, db)).size,
    freeFrom: (userId) => freeQuestionsFrom(userId, db),
    async satTestDate(userId) {
      const { data, error } = await db
        .from("users")
        .select("sat_test_date")
        .eq("clerk_id", userId)
        .maybeSingle();
      if (error) throw new Error("SAT date could not be loaded");
      return data ? satDateRow.parse(data).sat_test_date : null;
    },
    satDateMoves: async (userId) => (await satDateMovesOf(db, [userId])).get(userId) ?? [],
    async cohortSats(userId, sourceRefs) {
      // each read is tried once more after a short wait (readAccount): a moment's failure would otherwise
      // fail the whole plan read, and the page would show Free for that load
      const me = await readAccount(() =>
        db.from("users").select("id").eq("clerk_id", userId).maybeSingle()
      );
      // a grant's source_ref is its checkout session, or "reservation:<id>" for a seat paid another way
      const sessions = sourceRefs.filter((r) => !r.startsWith("reservation:"));
      const reservations = sourceRefs
        .filter((r) => r.startsWith("reservation:"))
        .map((r) => r.slice("reservation:".length));
      const none = Promise.resolve([]);
      const [classes, bySession, byReservation] = await Promise.all([
        me
          ? readAccount(() =>
              db
                .from("cohort_members")
                .select(
                  "joined_at, left_at, cohort:cohorts!cohort_members_cohort_id_fkey (tier, sat_date)"
                )
                .eq("user_id", idRow.parse(me).id)
            )
          : none,
        sessions.length
          ? readAccount(() =>
              db
                .from("seat_reservations")
                .select("id, stripe_checkout_session_id, program_id")
                .in("stripe_checkout_session_id", sessions)
                .in("status", SEAT_PAID)
            )
          : none,
        reservations.length
          ? readAccount(() =>
              db
                .from("seat_reservations")
                .select("id, stripe_checkout_session_id, program_id")
                .in("id", reservations)
                .in("status", SEAT_PAID)
            )
          : none,
      ]);
      // each seat under the reference its grant carries: the checkout session, else "reservation:<id>"
      const seat =
        (ref: (s: z.infer<typeof seatRow>) => string | null) => (s: z.infer<typeof seatRow>) => ({
          ref: ref(s) ?? `reservation:${s.id}`,
          programId: s.program_id,
        });
      const seated = z
        .array(classRow)
        .parse(classes ?? [])
        .filter((m) => m.cohort?.tier === COHORT_TIER)
        .sort((a, b) => (a.joined_at ?? "").localeCompare(b.joined_at ?? ""));
      return cohortSatsOf({
        classSatDates: seated.filter((m) => !m.left_at).map((m) => m.cohort?.sat_date),
        seatedSatDates: seated.map((m) => m.cohort?.sat_date),
        seats: [
          ...z
            .array(seatRow)
            .parse(bySession ?? [])
            .map(seat((s) => s.stripe_checkout_session_id)),
          ...z
            .array(seatRow)
            .parse(byReservation ?? [])
            .map(seat(() => null)),
        ],
      });
    },
    depositSeats: (userId, sourceRefs) => depositSeats(db, userId, sourceRefs),
    async privateHoursLeft(userId) {
      // the same count the Schedule and the booking endpoints use (bookings/state.ts); a failed read
      // throws, and getPlan then keeps the package open
      const me = await readAccount(() =>
        db.from("users").select("id").eq("clerk_id", userId).maybeSingle()
      );
      if (!me) return false;
      const [{ loadStudentBookings }, { hoursNotHeld }] = await Promise.all([
        import("@/lib/bookings/state"),
        import("@/lib/bookings/rules"),
      ]);
      const { hours } = await loadStudentBookings(
        db,
        { studentUuid: idRow.parse(me).id, clerkId: userId, pack: "private-10" },
        Date.now(),
        { strict: true }
      );
      return hoursNotHeld(hours);
    },
    async testerPlan(userId) {
      const [{ data, error }, who] = await Promise.all([
        db.from("tester_plans").select("plan_id").eq("user_id", userId).maybeSingle(),
        db.from("users").select("role").eq("clerk_id", userId).maybeSingle(),
      ]);
      if (error) throw new Error("Tester plan could not be loaded");
      // a pick counts only for staff and stand-in accounts (tester.ts)
      const role = (who.data as { role: string | null } | null)?.role ?? null;
      if (!mayUseTesterSwitch(role, userId)) return null;
      return data ? testerPlanRow.parse(data).plan_id : null;
    },
    async saveTesterPlan(userId, planId) {
      const { error } = await db
        .from("tester_plans")
        .upsert(
          { user_id: userId, plan_id: planId, updated_at: new Date().toISOString() },
          { onConflict: "user_id" }
        );
      if (error) throw new Error("Tester plan could not be saved");
    },
  };
}
