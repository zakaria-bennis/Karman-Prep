import "server-only";
/*
 * Reads everything the parent portal shows, for the signed-in parent and the one child open on screen.
 * The child's progress comes from the student portal's own loader (src/lib/portal/load.ts), so a
 * parent and their child always see the same numbers; it is then cut down here to a parent's view:
 * the Mistake Log, every answer and every question are left out before anything reaches the page.
 * Callers have checked the parent's link to the child (requireChild).
 */
import { holdsCohortCached } from "@/lib/checkout/cohort-now";
import { packageSaleEndsFor } from "@/lib/checkout/package-rules";
import { hoursOffer } from "@/lib/checkout/sale-window";
import { loadPortalData } from "@/lib/portal/load";
import { studentContextFor } from "@/lib/student/context";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import type { PlanId } from "@/lib/plans/catalog";
import { hoursLedger } from "@/lib/bookings/rules";
import { tutorOf } from "@/lib/chat/extras";
import { billingSource } from "./billing";
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";
import { safeTimeZone } from "@/lib/daily-ten/day";
import { SECTIONS, SKILLS } from "@/app/dashboard/student/_portal/skills72";
import type { Student } from "@/app/dashboard/student/_portal/progressData";
import { guaranteeFor } from "./guarantee";
import {
  isPromisePlan,
  promiseStatus,
  weeklyTestTimes,
  withClassAttendance,
  type PromisePlan,
} from "./promise";
import { getClaimPlan } from "@/lib/plans/claim-window";
import { loadFamilyThread, readAlertPrefs } from "./messages";
import { readDailyEmailChoice } from "./daily-email-settings";
import { loadDailyReport, parentTimeZone } from "./daily-report";
import { hasDailyReport } from "./daily-report-build";
import { claimsWaiting } from "./invites";
import { connectedParents, listStudentInvites } from "./student-invites";
import { parentSeats } from "./seats";
import { sessionsFor, type Child, type ParentContext } from "./server";
import {
  scoreOf,
  type ChatLine,
  type ChildView,
  type ParentView,
  type Payment,
  type SessionView,
} from "./view";
import { loadOfficialStart, NO_START, UNKNOWN_START } from "@/lib/guarantee/official-start";

type Db = UntypedAdmin;
type One<T> = T | T[] | null;
const pick = <T>(v: One<T>): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

/** A read that may fail (a table not there yet, a service down) and then counts as empty. */
async function quiet<T>(work: PromiseLike<T>, empty: T, what: string): Promise<T> {
  try {
    return await work;
  } catch (error) {
    console.error(`[parent] ${what} could not be read`, error);
    return empty;
  }
}

export async function loadParentView(
  ctx: ParentContext,
  child: Child | null,
  want: { page?: string | null; day?: string | null } = {},
  now: Date = new Date()
): Promise<ParentView> {
  const db = untypedAdmin();
  const me = ctx.viewer.userId;
  const [childView, seats, dailyTime, zone, alerts, invites, waiting, day] = await Promise.all([
    child ? loadChild(ctx, child, now) : null,
    quiet(
      parentSeats(
        ctx.viewer,
        ctx.children.map((c) => c.clerkId)
      ),
      [],
      "seats"
    ),
    quiet(readDailyEmailChoice(me), null, "daily email time"),
    quiet(parentTimeZone(db, me), null, "time zone"),
    quiet(readAlertPrefs(me), { lateHomework: true, missedSession: true }, "alerts"),
    ctx.isAdmin ? [] : quiet(listStudentInvites(me), [], "invites"),
    ctx.isAdmin ? [] : quiet(claimsWaiting(me), [], "waiting claims"),
    child && want.page === "day"
      ? quiet(loadDailyReport(me, child, want.day ?? null, now), null, "daily report")
      : null,
  ]);
  // which children may be offered Private hours: not on the Cohort now (cohort-now.ts, kept a minute
  // per child), and their SAT date still ahead (sale-window.ts). The same checks checkout refuses
  // with; unsure means no offer, as checkout would
  const hours = await Promise.all(
    ctx.children.map(async (c) => {
      const [cohort, ends] = await Promise.all([
        holdsCohortCached(c.clerkId).catch(() => true),
        packageSaleEndsFor(c.clerkId).catch(() => undefined),
      ]);
      return hoursOffer(cohort, ends, now);
    })
  );
  return {
    parent: { firstName: ctx.viewer.firstName, email: ctx.viewer.email, isAdmin: ctx.isAdmin },
    children: ctx.children.map((c, i) => ({
      id: c.id,
      firstName: c.firstName,
      name: c.name,
      hours: hours[i] ?? "closed",
    })),
    child: childView,
    seats: seats.map((s) => ({
      name: s.studentFirstName,
      path: s.claimPath,
      asked: s.asked,
      billingId: s.billingId,
    })),
    settings: { dailyTime, zone: safeTimeZone(zone), alerts },
    invites: invites.map((i) => ({
      id: i.id,
      status: i.status,
      expiresAt: i.expiresAt,
      studentName: i.studentName,
    })),
    waiting: waiting.map((w) => ({ studentFirstName: w.studentFirstName, expiresAt: w.expiresAt })),
    day: childView?.daily ? day : null,
  };
}

const NAMES_BY_SECTION = SECTIONS.map((section) => ({
  section,
  names: SKILLS[section].flatMap((d) => d.skills.map((k) => k.name)),
}));

async function loadChild(ctx: ParentContext, child: Child, now: Date): Promise<ChildView | null> {
  const db = untypedAdmin();
  const studentCtx = await studentContextFor(child.clerkId);
  if (!studentCtx) return null;
  const [data, sessions, notes, thread, chat, parents, tests, marks] = await Promise.all([
    loadPortalData(studentCtx),
    quiet(sessionsFor(db, child, now), { upcoming: [], past: [] }, "sessions"),
    quiet(tutorNotes(db, child.id), [], "tutor notes"),
    ctx.isAdmin && !ctx.children.some((c) => c.id === child.id)
      ? []
      : quiet(loadFamilyThread(ctx.viewer.userId, child.id, db), [], "family thread"),
    quiet(tutorChat(db, child.id), { tutor: null, lines: [] }, "tutor chat"),
    quiet(connectedParents(child.id, db, { parentUserId: ctx.viewer.userId }), [], "parents"),
    quiet(weeklyTestsOf(db, child.clerkId), [], "weekly tests"),
    quiet(attendanceOf(db, child.id), [], "class attendance"),
  ]);
  // The guarantee is claimed after the SAT, so its card stays while the claim window is open even once
  // the Cohort or Private plan itself has ended (plans/claim-window.ts; GUARANTEE.claimDays).
  const live = data.planId as PlanId;
  const promisePlan: PromisePlan | null = isPromisePlan(live)
    ? live
    : await quiet(getClaimPlan(child.clerkId, undefined, now), null, "claim window");
  const official = promisePlan
    ? await quiet(loadOfficialStart(db, child.clerkId), UNKNOWN_START, "official start")
    : NO_START;
  const start = promisePlan
    ? official.unknown
      ? ("unknown" as const)
      : official.start
        ? ("in" as const)
        : official.inReview
          ? ("review" as const)
          : ("none" as const)
    : null;
  const planId = live;
  const guaranteed = promisePlan !== null;
  const nowMs = now.getTime();

  // the student's record, as their Progress page has it, with every answer left out
  const s = data.student;
  const student: Student = {
    label: s.label,
    days: s.days,
    exams: s.exams,
    now: s.now,
    testIn: s.testIn,
    blank: s.blank,
    log: s.log?.map((d) => ({ ...d, correct: 0 })),
  };

  const toView = (x: (typeof sessions.upcoming)[number]): SessionView => ({
    id: x.id,
    kind: x.kind === "1:1" ? "1:1" : "Class",
    startsAt: x.startsAt,
    endsAt: x.endsAt,
    with: x.with,
    status: x.status,
    joinUrl: x.joinUrl,
    recordingUrl: x.recordingUrl,
  });
  const upcoming = sessions.upcoming.map(toView);
  const past = sessions.past.map(toView);
  const homework =
    data.homework?.work.map((w) => ({
      id: w.id,
      name: w.name,
      much: w.much,
      state: w.state,
      from: w.from,
    })) ?? null;

  const firstAt =
    [...past, ...upcoming]
      .filter((x) => ((promisePlan ?? planId) === "cohort" ? x.kind === "Class" : x.kind === "1:1"))
      .map((x) => x.startsAt)
      .sort()[0] ?? null;
  const promise = promisePlan
    ? promiseStatus({
        plan: promisePlan,
        now: nowMs,
        held: withClassAttendance(
          past
            .filter((x) => (promisePlan === "cohort" ? x.kind === "Class" : x.kind === "1:1"))
            .map((x) => ({ id: x.id, startsAt: x.startsAt, status: x.status })),
          promisePlan === "cohort" ? marks : []
        ),
        firstAt,
        exams: tests,
        due: (homework ?? []).filter((w) => w.from <= 0).map((w) => ({ done: w.state === "done" })),
        baseline: start,
      })
    : null;

  const billing = await quiet(
    billingOf(db, child, planId, ctx.viewer),
    { status: null, canManage: false, payments: [] },
    "billing"
  );

  return {
    id: child.id,
    firstName: child.firstName,
    name: child.name,
    planId,
    planName: PLAN_NAMES[planId] ?? "Free",
    guaranteed,
    private: planId === "private-10" || planId === "private-20",
    testDate: data.testDate,
    student,
    streak: data.streak,
    today: data.today,
    skills: NAMES_BY_SECTION.map(({ section, names }) => {
      const levels: [number, number, number, number] = [0, 0, 0, 0];
      for (const n of names) levels[Math.max(0, Math.min(3, data.skills[n]?.level ?? 0))]++;
      return { section, levels };
    }),
    reinforce: data.reinforce.map((r) => r.name),
    homework,
    upcoming,
    past,
    hours: data.schedule ? hoursLedger(data.schedule.account) : null,
    notes,
    tutor: chat.tutor ?? data.schedule?.tutor?.name ?? null,
    chat: chat.lines,
    thread,
    guarantee: guaranteeFor(promisePlan, official.start?.score ?? null, scoreOf(s).now),
    start,
    startWhy: start === "review" ? official.reviewWhy : null,
    promise,
    billing,
    parents: parents.map((p) => ({ ...p, me: p.id === ctx.viewer.userId })),
    daily: hasDailyReport([planId], null),
  };
}

/** Notes the tutor wrote for the family after each session, newest first. */
/** Every finished full-length exam with its real finish time (promise.ts, weeklyTestTimes). */
async function weeklyTestsOf(db: Db, clerkId: string) {
  const [sittings, runs] = await Promise.all([
    db
      .from("exam_sittings")
      .select("form, completed_at")
      .eq("student_id", clerkId)
      .not("completed_at", "is", null)
      .limit(200),
    db
      .from("quiz_runs")
      .select("kind, completed_at")
      .eq("student_id", clerkId)
      .eq("kind", "full-test")
      .not("completed_at", "is", null)
      .limit(200),
  ]);
  if (sittings.error) throw sittings.error;
  if (runs.error) throw runs.error;
  return weeklyTestTimes(
    (sittings.data ?? []) as { form: number; completed_at: string | null }[],
    (runs.data ?? []) as { kind: string; completed_at: string | null }[]
  );
}

/** The tutor's present or absent mark for each cohort class (class_attendance). */
async function attendanceOf(db: Db, studentUserId: string) {
  const { data, error } = await db
    .from("class_attendance")
    .select("session_id, present")
    .eq("student_user_id", studentUserId)
    .limit(500);
  if (error) throw error;
  return (data ?? []) as { session_id: string; present: boolean }[];
}

async function tutorNotes(db: Db, studentUserId: string) {
  const { data, error } = await db
    .from("parent_session_notes")
    .select(
      "id, body, created_at, tutor:users!parent_session_notes_tutor_user_id_fkey (first_name)"
    )
    .eq("student_user_id", studentUserId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return (
    (data ?? []) as {
      id: string;
      body: string;
      created_at: string;
      tutor: One<{ first_name: string | null }>;
    }[]
  ).map((n) => ({
    id: n.id,
    from: pick(n.tutor)?.first_name ?? null,
    body: n.body,
    at: n.created_at,
  }));
}

/**
 * The child's chat with their tutor, the only chat a parent may read (founder, 2026-11-16). Approved
 * messages only, words only: a photo or a shared question is named, never shown, since either may
 * carry the student's answer.
 */
export async function tutorChat(
  db: Db,
  studentUserId: string
): Promise<{ tutor: string | null; lines: ChatLine[] }> {
  const found = await tutorOf(studentUserId);
  if (!found) return { tutor: null, lines: [] };
  const [{ data: person }, { data, error }] = await Promise.all([
    db.from("users").select("first_name").eq("id", found.tutorUuid).maybeSingle(),
    db
      .from("direct_messages")
      .select("id, sender_id, content, media_urls, question, from_assistant, created_at")
      .or(
        `and(sender_id.eq.${studentUserId},recipient_id.eq.${found.tutorUuid}),` +
          `and(sender_id.eq.${found.tutorUuid},recipient_id.eq.${studentUserId})`
      )
      .eq("moderation_status", "approved")
      .order("created_at", { ascending: false })
      .limit(60),
  ]);
  if (error) throw error;
  const tutor = (person as { first_name: string | null } | null)?.first_name ?? "Tutor";
  return { tutor, lines: chatLines(data ?? [], studentUserId, tutor) };
}

/** Rows to lines, oldest first; exported for the tests. */
export function chatLines(rows: readonly unknown[], studentUserId: string, tutor: string) {
  return (
    rows as {
      id: string;
      sender_id: string;
      content: string | null;
      media_urls: string[] | null;
      question: unknown;
      from_assistant: boolean | null;
      created_at: string;
    }[]
  )
    .map((r): ChatLine => {
      const mine = r.sender_id === studentUserId;
      const words = r.content?.trim() || null;
      return {
        id: r.id,
        mine,
        who: mine ? "" : r.from_assistant ? "Karman assistant" : tutor,
        text: r.question ? null : words,
        extra: r.question ? "question" : r.media_urls?.length && !words ? "photo" : null,
        at: r.created_at,
      };
    })
    .filter((l) => l.text || l.extra)
    .reverse();
}

const PLAN_LABEL: Record<string, string> = {
  subscription: "Plan",
  invoice: "Plan",
};

/** The plan's state and, for the parent who paid and nobody else, the payments with their receipts,
 *  read live from Stripe (src/lib/parent/billing.ts). */
async function billingOf(
  db: Db,
  child: Child,
  planId: PlanId,
  viewer: ParentContext["viewer"]
): Promise<ChildView["billing"]> {
  const { status, customerId, placeholder, payer } = await billingSource(db, child.clerkId, viewer);
  let payments: Payment[] = [];
  if (payer && customerId && !placeholder && process.env.STRIPE_SECRET_KEY) {
    const { stripe } = await import("@/lib/integrations/stripe/client");
    const list = await Promise.race([
      stripe.charges.list({ customer: customerId, limit: 24 }),
      new Promise<null>((done) => setTimeout(() => done(null), 5000)),
    ]);
    payments = (list?.data ?? [])
      .filter((c) => c.paid)
      .map((c) => ({
        id: c.id,
        at: new Date(c.created * 1000).toISOString(),
        cents: c.amount,
        label: c.description || PLAN_LABEL[String(c.metadata?.kind ?? "")] || PLAN_NAMES[planId],
        receiptUrl: c.receipt_url ?? null,
        refunded: c.refunded,
      }));
  }
  // Private packages the viewer paid for this student (package-receipts.ts): payer only
  if (process.env.STRIPE_SECRET_KEY) {
    const { packageReceipts } = await import("@/lib/checkout/package-receipts");
    const extra = await Promise.race([
      packageReceipts(db, child.clerkId, viewer.clerkId).catch(() => []),
      new Promise<[]>((done) => setTimeout(() => done([]), 5000)),
    ]);
    const seen = new Set(payments.map((p) => p.id));
    payments = [...payments, ...extra.filter((p) => !seen.has(p.id))].sort((a, b) =>
      b.at.localeCompare(a.at)
    );
  }
  return { status, canManage: payer, payments };
}
