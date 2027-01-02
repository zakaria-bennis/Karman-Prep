import "server-only";
/*
 * Reads everything the parent portal shows, for the signed-in parent and the one child open on screen.
 * The child's progress comes from the student portal's own loader (src/lib/portal/load.ts), so a
 * parent and their child always see the same numbers; it is then cut down here to a parent's view:
 * the Mistake Log, every answer and every question are left out before anything reaches the page.
 * Callers have checked the parent's link to the child (requireChild).
 */
import { PARENT_CHOICE_IDS } from "@/lib/mail/parent-choices";
import { isStopped, stoppedBy } from "@/lib/mail/stops";
import { holdsCohortCached } from "@/lib/checkout/cohort-now";
import { endedLine, packageSaleEndsFor, replacesRenewing } from "@/lib/checkout/package-rules";
import { hoursOffer } from "@/lib/checkout/sale-window";
import { loadPortalData } from "@/lib/portal/load";
import { studentContextFor } from "@/lib/student/context";
import { dateAskWithHours } from "@/lib/student/keep-pro-open";
import { childProUntilLine } from "@/lib/plans/keep-pro-words";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import type { PlanId } from "@/lib/plans/catalog";
import { hoursLedger } from "@/lib/bookings/rules";
import { PRIVATE_PACKAGES, PRO_GUARANTEE } from "@/lib/marketing/offer";
import { tutorOf } from "@/lib/chat/extras";
import { billingSource, paymentName } from "./billing";
import { planHeldLine } from "./plan-held";
import { hiddenFromParents } from "@/lib/school/offers";
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";
import { SECTIONS, SKILLS } from "@/app/dashboard/student/_portal/skills72";
import type { Student } from "@/app/dashboard/student/_portal/progressData";
import { guaranteeFor } from "./guarantee";
import { isPromisePlan } from "./promise";
import { statusOf } from "@/lib/guarantee/claim-rules";
import { readGuarantee } from "@/lib/guarantee/claim-store";
import { claimSay } from "@/lib/guarantee/claim-words";
import { cohortPaused } from "@/lib/plans/class-seat";
import { parentThread, tutorToWrite } from "@/lib/tutor-parent/server";
import { loadFamilyThread, readAlertPrefs } from "./messages";
import { readDailyEmailChoice } from "./daily-email-settings";
import { loadDailyReport, parentTimeZone, type DailyReportPage } from "./daily-report";
import { hasDailyReport } from "./daily-report-build";
import { claimsRefused, claimsWaiting } from "./invites";
import { invitedName, sameLabel } from "./student-invite-model";
import { connectedParents, listStudentInvites } from "./student-invites";
import { parentSeats } from "./seats";
import { sessionsFor, type Child, type ParentContext } from "./server";
import {
  scoreOf,
  type ChatLine,
  type ChildPart,
  type ChildView,
  type ParentView,
  type Payment,
  type SessionView,
} from "./view";
import { payPath, payToken } from "@/lib/checkout/pay-link";
import { offersPro } from "@/lib/portal/locks";
import { dayView, type DayView } from "./today";
import { LEVEL_NAMES, TOP_LEVEL, clampLevel72 } from "@/lib/play/mastery";
import { maybeExamName } from "@/lib/exams/placement";
import { SKILLS72 } from "@/lib/skills/ids72";
import { proficientEachDay, raised } from "@/lib/skills/moves";
import { readMoves } from "@/lib/skills/moves-server";
import { dayKey } from "@/lib/student/streak";
import { loadOfficialStart, NO_START, UNKNOWN_START } from "@/lib/guarantee/official-start";

type Db = UntypedAdmin;
/** The children nothing is for sale for, by id. */
type Hidden = Pick<ReadonlySet<string>, "has">;
type One<T> = T | T[] | null;
const pick = <T>(v: One<T>): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

/** A read that may fail (a table not there yet, a service down) and then counts as empty; `lost` hears of
 *  it, so the screen says it didn't load rather than that there is nothing. */
async function quiet<T>(
  work: PromiseLike<T>,
  empty: T,
  what: string,
  lost?: () => void
): Promise<T> {
  try {
    return await work;
  } catch (error) {
    console.error(`[parent] ${what} could not be read`, error);
    lost?.();
    return empty;
  }
}

/** "Lea Haddad" and "Lea" are one child here. */
const sameChild = (a: string | null, b: string | null) =>
  sameLabel(a, b) || sameLabel(invitedName(a), invitedName(b));

/** A link that was said no to is listed this long after it was made (it works for seven days). */
const REFUSED_LINK_MS = 14 * 86_400_000;

export async function loadParentView(
  ctx: ParentContext,
  child: Child | null,
  want: { page?: string | null; day?: string | null } = {},
  now: Date = new Date()
): Promise<ParentView> {
  const db = untypedAdmin();
  const me = ctx.viewer.userId;
  const failed = new Set<ParentView["failed"][number]>();
  const lost = (part: ParentView["failed"][number]) => () => failed.add(part);
  // the children whose school or outside tutor gives them Karman: nothing is for sale for them, nor when that can't
  // be read
  const kids = [...new Set([...ctx.children.map((c) => c.id), ...(child ? [child.id] : [])])];
  const hiding = quiet<Hidden>(
    hiddenFromParents(kids, now),
    new Set(kids),
    "who gives them Karman"
  );
  // which children may be offered Private hours: not on the Cohort now (cohort-now.ts, kept a minute
  // per child), and their SAT date still ahead (sale-window.ts). The same checks checkout refuses
  // with; unsure means no offer, as checkout would. Asked beside the reads below, not after them
  const hoursRead = Promise.all(
    ctx.children.map(async (c) => {
      const [cohort, ends] = await Promise.all([
        holdsCohortCached(c.clerkId).catch(() => null),
        packageSaleEndsFor(c.clerkId).catch(() => undefined),
      ]);
      return hoursOffer(cohort, ends, now);
    })
  );
  const [opened, seats, dailyTime, zone, alerts, stopped, invites, waiting, refused, day] =
    await Promise.all([
      child ? loadChild(ctx, child, now, hiding) : null,
      quiet(
        parentSeats(
          ctx.viewer,
          ctx.children.map((c) => c.clerkId)
        ),
        [],
        "seats",
        lost("seats")
      ),
      quiet(readDailyEmailChoice(me), null, "daily email time", lost("settings")),
      quiet(parentTimeZone(db, me), null, "time zone"),
      quiet(
        readAlertPrefs(me),
        { lateHomework: true, missedSession: true },
        "alerts",
        lost("settings")
      ),
      quiet(stoppedBy(me), [], "email choices", lost("settings")),
      ctx.isAdmin ? [] : quiet(listStudentInvites(me), [], "invites", lost("links")),
      ctx.isAdmin ? [] : quiet(claimsWaiting(me), [], "waiting claims", lost("links")),
      ctx.isAdmin ? [] : quiet(claimsRefused(me), [], "refused claims"),
      child && want.page === "day"
        ? quiet<DailyReportPage | "failed">(
            loadDailyReport(me, child, want.day ?? null, now),
            "failed",
            "daily report"
          )
        : null,
    ]);
  const childView = opened?.view ?? null;
  const hidden = await hiding;
  const hours = (await hoursRead).map((offer, i) => {
    const c = ctx.children[i];
    // a family with Private hours of their own still tops them up, as the student does (SettingsPlan.tsx)
    if (!hidden.has(c.id) || (c.id === childView?.id && childView.private)) return offer;
    return offer === "open" ? ("asked" as const) : ("closed" as const);
  });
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
      toCome: s.toCome,
      deposit: s.deposit,
      classWords: s.classWords,
    })),
    timeZone: zone,
    settings: {
      dailyTime,
      alerts,
      mailsOff: PARENT_CHOICE_IDS.filter((id) => isStopped(stopped, id)),
    },
    invites: invites.map((i) => ({
      id: i.id,
      status: i.status,
      createdAt: i.createdAt,
      label: i.label,
    })),
    waiting,
    refused: [
      // one who said no and connected later said yes last
      ...refused
        .filter((r) => !ctx.children.some((c) => c.id === r.studentUserId))
        .map((r) => ({ id: r.id, name: r.studentFirstName })),
      ...invites
        .filter(
          (i) =>
            i.status === "declined" &&
            // no name: they connected later (student-invites.ts, closeRequestsFor)
            !!i.label &&
            // asked again since: one line for the student, not two
            !invites.some((o) => o.status === "waiting" && sameLabel(o.label, i.label)) &&
            now.getTime() - Date.parse(i.createdAt) < REFUSED_LINK_MS &&
            !ctx.children.some((c) => sameChild(c.firstName, i.label)) &&
            // a new link for them was made since
            !invites.some((n) => sameChild(n.label, i.label) && n.createdAt > i.createdAt)
        )
        .map((i) => ({ id: i.id, name: i.label })),
    ],
    day:
      !opened || !opened.view.daily || !day
        ? null
        : day === "failed"
          ? day
          : { ...day, work: opened.dayOn(day.report.day) },
    failed: [...failed],
  };
}

/** What each skill asks, in one plain line. */
const MEANS = new Map(SKILLS72.map((s) => [s.name, s.tests]));

const NAMES_BY_SECTION = SECTIONS.map((section) => ({
  section,
  names: SKILLS[section].flatMap((d) => d.skills.map((k) => k.name)),
}));

/** A waiting Cohort seat ends this Pro plan before the days its guarantee needs: shown, it offered what this family
 *  cannot reach (payment tests, 2027-01-01). One already begun is always shown. */
export const seatEndsGuarantee = (
  endsAt: string | null | undefined,
  data: { cohortOpens?: unknown; proGuarantee?: { standing: { phase: string } } | null },
  now = Date.now()
) =>
  !!data.cohortOpens &&
  !!endsAt &&
  data.proGuarantee?.standing.phase === "no-start" &&
  Date.parse(endsAt) - now < PRO_GUARANTEE.windowDays * 86_400_000;

/** The open child, and their work on any day of their record (the Day page's). */
async function loadChild(
  ctx: ParentContext,
  child: Child,
  now: Date,
  hiding: Promise<Hidden>
): Promise<{ view: ChildView; dayOn: (day: string) => DayView } | null> {
  const db = untypedAdmin();
  const studentCtx = await studentContextFor(child.clerkId);
  if (!studentCtx) return null;
  const failed = new Set<ChildPart>();
  const lost = (part: ChildPart) => () => failed.add(part);
  const planId = studentCtx.plan.id;
  const guaranteed = isPromisePlan(planId);
  // asked beside the reads below, not after them (the billing asks Stripe)
  const officialStart = () =>
    quiet(loadOfficialStart(db, child.clerkId), UNKNOWN_START, "official start");
  const officialRead = guaranteed ? officialStart() : NO_START;
  const billingRead = quiet(
    billingOf(db, child, planId, ctx.viewer),
    { status: null, renewing: false, canManage: false, payments: [] },
    "billing",
    lost("billing")
  );
  const [data, sessions, notes, thread, letters, writesTo, chat, parents, moves, ask, paused] =
    await Promise.all([
      // no past question: the parent is shown a day's counts, never an answer
      loadPortalData(studentCtx, undefined, { sittings: "none" }),
      quiet(
        sessionsFor(db, child, now),
        { upcoming: [], past: [], lost: [] },
        "sessions",
        lost("sessions")
      ),
      quiet(tutorNotes(db, child.id), [], "tutor notes", lost("notes")),
      ctx.isAdmin && !ctx.children.some((c) => c.id === child.id)
        ? []
        : quiet(
            loadFamilyThread(ctx.viewer.userId, child.id, db, { strict: true }),
            [],
            "family thread",
            lost("messages")
          ),
      ctx.isAdmin && !ctx.children.some((c) => c.id === child.id)
        ? []
        : quiet(
            parentThread(ctx.viewer.userId, child.id, db),
            [],
            "messages with the tutor",
            lost("letters")
          ),
      quiet(tutorToWrite(child.id, db), null, "the tutor to write to", lost("letters")),
      quiet(tutorChat(db, child.id), { tutor: null, lines: [] }, "tutor chat", lost("chat")),
      quiet(
        connectedParents(child.id, db, { parentUserId: ctx.viewer.userId }),
        [],
        "parents",
        lost("parents")
      ),
      quiet(readMoves(db, child.clerkId), [], "level moves", lost("raised")),
      quiet(dateAskWithHours(child.clerkId, now), null, "how long Pro stays open"),
      // unread, the plan is not called Free: its card says it did not load
      quiet(cohortPaused(child.clerkId), false, "a paused Cohort", lost("billing")),
    ]);
  if (data.unread?.includes("progress")) failed.add("progress");
  if (data.unread?.includes("schedule")) failed.add("hours");
  if (data.proGuarantee?.workUnread) failed.add("guarantee");
  // after the plan too, while a claim can still be made or one was: the page and its email's button stay (as the
  // student's own folder does, settingsFolders.ts: once the claim days are over, Pro's guarantee is the one shown)
  const covered =
    guaranteed ||
    !!data.claimPlan ||
    (!!data.guaranteeStays && data.proGuarantee?.covered !== true);
  const official = await (covered && !guaranteed ? officialStart() : officialRead);
  const start = covered
    ? official.unknown
      ? ("unknown" as const)
      : official.start
        ? ("in" as const)
        : official.inReview
          ? ("review" as const)
          : ("none" as const)
    : null;
  const nowMs = now.getTime();

  // the day the student's own pages count to: a parent and their child see the same list
  const today = data.student.today ?? dayKey(nowMs);
  const zone = data.today.own?.zone;
  // the student's record, as their Progress page has it, with every answer left out: a day's counts
  // only (questions, how many were right, minutes), which the Day page shows the parent already. Its
  // today is the server's, so the practice line dates its days as the student's own page does.
  const s = data.student;
  const student: Student = {
    label: s.label,
    days: s.days,
    today: s.today,
    exams: s.exams,
    now: s.now,
    testIn: s.testIn,
    blank: s.blank,
    log: s.log,
  };

  const toView = (x: (typeof sessions.upcoming)[number]): SessionView => ({
    id: x.id,
    kind: x.kind === "1:1" ? "1:1" : "Class",
    startsAt: x.startsAt,
    endsAt: x.endsAt,
    with: x.with,
    status: x.status,
    ...(x.madeUp ? { madeUp: true } : {}),
    recording: x.recording,
    came: x.came,
  });
  const upcoming = sessions.upcoming.map(toView);
  const past = [...sessions.past.map(toView), ...sessions.lost.map(toView)].sort((a, b) =>
    b.startsAt.localeCompare(a.startsAt)
  );
  const day = dayView(data, today);
  if (day.failed) failed.add("day");

  // read as the student's own Guarantee page and the claim are (guarantee/claim-store.ts), so they never disagree
  const read = covered
    ? await quiet(readGuarantee(child, now), null, "what the guarantee counts", lost("guarantee"))
    : null;

  const billing = await billingRead;
  const planHeld =
    planId === "free"
      ? null
      : await quiet(
          planHeldLine(child.clerkId, {
            renewing: billing.renewing,
            endsAt: billing.endsAt ?? null,
          }),
          null,
          "who gives the plan"
        );
  const hidden = (await hiding).has(child.id);
  const token = payToken(child.id, process.env.CRON_SECRET);
  const proficientNow = Object.values(data.skills).filter((k) => k.level === TOP_LEVEL).length;
  // a study plan's skills for the week, or what cost the most on the last exam
  const working = data.homework?.plan?.focus?.length
    ? data.homework.plan.focus
    : data.reinforce.map((r) => r.name);

  const view: ChildView = {
    id: child.id,
    firstName: child.firstName,
    name: child.name,
    planId,
    planName: paused && offersPro(planId) ? PLAN_NAMES.cohort : (PLAN_NAMES[planId] ?? "Free"),
    ...(paused ? { paused } : {}),
    ...(data.cohortOpens ? { cohortOpens: data.cohortOpens } : {}),
    ...(planHeld ? { planHeld } : {}),
    ...(ask ? { proUntil: childProUntilLine(ask, child.firstName) } : {}),
    guaranteed,
    private: planId === "private-10" || planId === "private-20",
    testDate: data.testDate,
    student,
    day,
    skills: NAMES_BY_SECTION.map(({ section, names }) => {
      const levels = LEVEL_NAMES.map(() => 0);
      for (const n of names) levels[clampLevel72(data.skills[n]?.level ?? 0)]++;
      const begun = names.filter((n) => data.skills[n]?.tried && !data.skills[n].level).length;
      return { section, levels, begun };
    }),
    raised: raised(moves, (name) => data.skills[name]?.level, zone),
    proficient: proficientEachDay(moves, proficientNow, today, s.days + 1, zone),
    working: working.map((name) => ({ name, means: MEANS.get(name) ?? "" })),
    exam: data.homework?.plan?.examDue
      ? { due: data.homework.plan.examDue, name: maybeExamName(data.homework.plan.examForm) }
      : null,
    upcoming,
    past,
    hours: data.schedule ? hoursLedger(data.schedule.account) : null,
    booking: data.schedule ?? null,
    notes,
    tutor: chat.tutor ?? data.schedule?.tutor?.name ?? null,
    chat: chat.lines,
    writesTo: writesTo?.first ?? null,
    letters,
    thread,
    guarantee: read?.late
      ? null
      : guaranteeFor(read?.counts.plan ?? planId, official.start?.score ?? null, scoreOf(s).now),
    pro: seatEndsGuarantee(billing.endsAt, data) ? null : (data.proGuarantee?.standing ?? null),
    // nothing is asked for a guarantee they do not have
    start: read?.late ? null : start,
    startWhy: start === "review" ? official.reviewWhy : null,
    promise: read && !read.late ? statusOf(read) : null,
    ...(read?.late ? { late: true as const } : {}),
    promisePlan: read?.counts.plan ?? null,
    claim: read?.claim ? claimSay(read.claim) : null,
    billing,
    // never while their school or tutor gives them Karman, to a family whose plan is only waiting on a payment, or when that could not be read
    pay:
      offersPro(planId) &&
      !ctx.isAdmin &&
      token &&
      !hidden &&
      !paused &&
      !billing.renewing &&
      !failed.has("billing")
        ? payPath(token)
        : null,
    parents: parents.map((p) => ({ ...p, me: p.id === ctx.viewer.userId })),
    daily: hasDailyReport([planId], null, data.proFromTutor),
    failed: [...failed],
  };
  return { view, dayOn: (on) => dayView(data, today, on) };
}

/** Notes the tutor wrote for the family after each session, newest first. */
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
  // a refund closes it with the plan (founder, 2026-12-30)
  const found = await tutorOf(studentUserId, { strict: true });
  if (!found || (!found.cohortId && (await privateTakenBack(db, studentUserId))))
    return { tutor: null, lines: [] };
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

/** Whether every Private package the child had was taken back. False for one who never had a package: their tutor
 *  is their own, or was given by hand. */
async function privateTakenBack(db: Db, studentUserId: string): Promise<boolean> {
  const { data: who, error: whoError } = await db
    .from("users")
    .select("clerk_id")
    .eq("id", studentUserId)
    .maybeSingle();
  if (whoError) throw whoError;
  const clerkId = (who as { clerk_id: string | null } | null)?.clerk_id;
  if (!clerkId) return false;
  const { data, error } = await db
    .from("plan_grants")
    .select("revoked_at")
    .eq("user_id", clerkId)
    .in(
      "plan_id",
      PRIVATE_PACKAGES.map((p) => p.id)
    );
  if (error) throw error;
  const packages = (data ?? []) as { revoked_at: string | null }[];
  return packages.length > 0 && packages.every((g) => g.revoked_at !== null);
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
      const photo = !!r.media_urls?.length;
      // what came with the words is named beside them: a photo with words looked like words alone (2027-01-01)
      const named = r.question ? "Shared a question" : photo ? "Photo" : null;
      return {
        id: r.id,
        mine,
        who: mine ? "" : r.from_assistant ? "Karman assistant" : tutor,
        text: named && words ? `${named}: ${words}` : words,
        extra: r.question ? "question" : photo ? "photo" : null,
        at: r.created_at,
      };
    })
    .filter((l) => l.text || l.extra)
    .reverse();
}

/** The plan's state and, for the parent who paid and nobody else, the payments with their receipts,
 *  read live from Stripe (src/lib/parent/billing.ts). */
async function billingOf(
  db: Db,
  child: Child,
  planId: PlanId,
  viewer: ParentContext["viewer"]
): Promise<ChildView["billing"]> {
  const source = await billingSource(db, child.clerkId, viewer);
  const {
    status,
    renewing,
    customerId,
    payer,
    paid,
    toCome,
    seatId,
    endsAt,
    once,
    firstAt,
    classWords,
  } = source;
  let payments: Payment[] = [];
  if (paid.length && process.env.STRIPE_SECRET_KEY) {
    const { stripe } = await import("@/lib/integrations/stripe/client");
    const lists = await Promise.all(
      paid.map(async (customer) => {
        const list = await Promise.race([
          stripe.charges.list({ customer, limit: 24 }),
          new Promise<null>((done) => setTimeout(() => done(null), 5000)),
        ]);
        return (list?.data ?? [])
          .filter((c) => c.paid)
          .map((c) => ({
            id: c.id,
            at: new Date(c.created * 1000).toISOString(),
            cents: c.amount,
            label: paymentName(c.description, customer === source.proCustomer ? "pro" : planId),
            receiptUrl: c.receipt_url ?? null,
            refunded: c.refunded,
            ...(renewing && customer === customerId ? { pro: true } : {}),
          }));
      })
    );
    payments = lists.flat().sort((a, b) => b.at.localeCompare(a.at));
  }
  // Private packages the viewer paid for this student (package-receipts.ts): payer only
  if (process.env.STRIPE_SECRET_KEY) {
    const { packageReceipts } = await import("@/lib/checkout/package-receipts");
    const extra = await Promise.race([
      packageReceipts(db, child.clerkId, viewer.clerkId).catch(() => []),
      new Promise<[]>((done) => setTimeout(() => done([]), 5000)),
    ]);
    // the package's own name wins over the customer's: one parent pays for both on one
    const packs = new Set(extra.map((p) => p.id));
    payments = [...payments.filter((p) => !packs.has(p.id)), ...extra].sort((a, b) =>
      b.at.localeCompare(a.at)
    );
  }
  // the one who paid for Pro reads what became of it when the student bought what replaces it themself
  const replaced = !!source.proCustomer && !renewing && replacesRenewing(planId);
  return {
    status,
    renewing,
    ...(replaced ? { ended: endedLine(["Pro"], child.name.split(" ")[0], planId)! } : {}),
    canManage: payer,
    payments,
    endsAt,
    ...(once ? { once: true as const } : {}),
    ...(firstAt ? { firstAt } : {}),
    ...(classWords ? { classWords } : {}),
    ...(source.paysSeat ? { paysSeat: true as const } : {}),
    ...(toCome ? { toCome } : {}),
    ...(seatId ? { seatId } : {}),
  };
}
