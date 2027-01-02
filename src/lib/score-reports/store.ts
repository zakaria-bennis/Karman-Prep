import "server-only";
import type { ReviewOutcome } from "./review-words";
/*
 * Score reports: who may upload one, keeping the PDF in the private bucket, the check, and what the
 * student and the admin each see. Server only. The rules are rules.ts; the Claude call is check.ts.
 *
 * Two ways in:
 * - the signed-in student, on the Cohort or a Private plan, or after it while its guarantee claim is
 *   still open (the portal; plans/claim-window.ts); or paying for Pro, whose guarantee starts with an
 *   official score report and is claimed with one (pro-guarantee/store.ts), or after Pro with a Pro
 *   start saved (the final report only);
 * - the seat's own link (/reserve/welcome?r=…), so a parent can upload before the student has an
 *   account. It reaches the reports sent for that seat; the student's own only for the student. Once an
 *   account holds the seat, the report after the test comes from that student, signed in (beforeOnly).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { holderErased } from "@/lib/account/erased";
import { safeAuth } from "@/lib/auth/dev-auth";
import { getClaimPlan, getPlan } from "@/lib/plans";
import { programSatDate } from "@/lib/plans/cohort-sat";
import { isPurchaseAccessOpen } from "@/lib/plans/purchase-access";
import { findReservation } from "@/lib/reserve/service";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { createAdminClient } from "@/lib/supabase/server";
import { readPdfFacts } from "@/lib/scholarship/pdf-read";
import {
  hasProStart,
  lockStartFromReport,
  onPaidPro,
  voidStartOfReport,
} from "@/lib/pro-guarantee/store";
import { readReport, SCORE_REPORT_MODEL } from "./check";
import {
  fileFlags,
  metadataOf,
  readingFlags,
  verdictOf,
  type Correction,
  type Flag,
  type ReportForStudent,
  type ReportKind,
  type Verdict,
} from "./rules";

export const BUCKET = "score-reports";
const TABLE = "score_reports";
const TAUGHT = new Set(["cohort", "private-10", "private-20"]);

/** score_reports is newer than the generated types. */
const db = () => createAdminClient() as unknown as SupabaseClient;

export interface Owner {
  studentClerkId: string | null;
  reservationId: string | null;
  /** Every seat whose reports are this student's too (a parent may have uploaded from the seat). */
  seatIds: string[];
  firstName: string | null;
  lastName: string | null;
  /** The starting score the family gave when they registered, to compare with the report. */
  declaredTotal: number | null;
  uploadedBy: string;
  /** Admitted only by the guarantee's claim window (the plan has ended): the report after the test
   *  may go in or be corrected; a starting report may not be sent or changed (plans/claim-window.ts). */
  afterOnly?: boolean;
  /** By a seat's link, for a seat a student's account now holds, and not as that student: the report after the
   *  test is that student's alone to send or change. */
  beforeOnly?: boolean;
}

export type OwnerResult =
  | { ok: true; owner: Owner }
  | { ok: false; error: "signin" | "plan" | "seat" };

/** Who an upload or a correction is for. With a seat link: that paid seat, and once its program's SAT
 *  day is over (the same noon-UTC end as access, purchase-access.ts) only the report after the test
 *  (afterOnly). Without: the signed-in student, on a taught plan. An admin previewing a student cannot
 *  upload for them. */
export async function ownerFor(seat?: string | null, now: Date = new Date()): Promise<OwnerResult> {
  const { userId } = await safeAuth();
  if (seat) {
    const r = await findReservation(seat);
    if (!r || (r.status !== "paid" && r.status !== "placed")) return { ok: false, error: "seat" };
    // its student was deleted, or that cannot be told
    if (await holderErased(db(), r.clerk_user_id).catch(() => true))
      return { ok: false, error: "seat" };
    return {
      ok: true,
      owner: {
        // in the student's own name only for the student: the link stays with whoever was sent it
        studentClerkId: r.clerk_user_id && r.clerk_user_id === userId ? r.clerk_user_id : null,
        reservationId: r.id,
        seatIds: [r.id],
        firstName: r.student_first_name,
        lastName: null,
        declaredTotal: r.start_score,
        uploadedBy: userId ?? "seat",
        // the program's SAT has come: the starting report can no longer be sent or changed from the link
        ...(isPurchaseAccessOpen(programSatDate(r.program_id), now) ? {} : { afterOnly: true }),
        ...(r.clerk_user_id && r.clerk_user_id !== userId ? { beforeOnly: true } : {}),
      },
    };
  }
  if (!userId) return { ok: false, error: "signin" };
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(userId);
  if (isImpersonating) return { ok: false, error: "signin" };
  const [user, plan, claim, seats, paidPro, proStart] = await Promise.all([
    db().from("users").select("role, first_name, last_name").eq("clerk_id", clerkId).maybeSingle(),
    getPlan(clerkId).catch(() => null),
    // the report that claims the guarantee comes after the SAT, once the plan itself has ended:
    // a taught purchase whose claim window is still open counts too (plans/claim-window.ts)
    getClaimPlan(clerkId, undefined, now).catch(() => null),
    db().from("seat_reservations").select("id, start_score").eq("clerk_user_id", clerkId),
    onPaidPro(clerkId, now),
    hasProStart(clerkId),
  ]);
  const row = user.data as {
    role: string | null;
    first_name: string | null;
    last_name: string | null;
  } | null;
  const seatRows = (seats.data ?? []) as { id: string; start_score: number | null }[];
  if (!row || row.role !== "student") return { ok: false, error: "signin" };
  // a Cohort seat that has not opened yet starts its guarantee with a report too
  const onPlan = (!!plan && (TAUGHT.has(plan.planId) || !!plan.cohortOpens)) || paidPro;
  if (!claim && !onPlan && !proStart) return { ok: false, error: "plan" };
  return {
    ok: true,
    owner: {
      studentClerkId: clerkId,
      reservationId: null,
      seatIds: seatRows.map((s) => s.id),
      firstName: row.first_name,
      lastName: row.last_name,
      declaredTotal: seatRows.find((s) => s.start_score !== null)?.start_score ?? null,
      uploadedBy: clerkId,
      ...(onPlan ? {} : { afterOnly: true }),
    },
  };
}

/** Who may put right a report already sent: as ownerFor, and for a final report as things stood when it was sent, so
 *  one uploaded in time but not read can still be typed in once the claim days are over. */
export async function ownerOfReport(id: string, seat?: string | null): Promise<OwnerResult> {
  const who = await ownerFor(seat);
  if (who.ok || who.error !== "plan") return who;
  const { data } = await db().from(TABLE).select("kind, created_at").eq("id", id).maybeSingle();
  const sent = data as Pick<Row, "kind" | "created_at"> | null;
  return sent?.kind === "after" ? ownerFor(seat, new Date(sent.created_at)) : who;
}

interface Row {
  id: string;
  kind: ReportKind;
  created_at: string;
  read_total: number | null;
  read_reading_writing: number | null;
  read_math: number | null;
  read_test_date: string | null;
  student_total: number | null;
  student_reading_writing: number | null;
  student_math: number | null;
  student_test_date: string | null;
  corrected_at: string | null;
  review_verdict: "real" | "fake" | null;
}

const STUDENT_COLUMNS =
  "id, kind, created_at, read_total, read_reading_writing, read_math, read_test_date, student_total, student_reading_writing, student_math, student_test_date, corrected_at, review_verdict";

/** What the student sees: their own numbers when they corrected them, else what was read. */
const forStudent = (r: Row): ReportForStudent => {
  const own = r.corrected_at !== null;
  return {
    id: r.id,
    kind: r.kind,
    uploadedAt: r.created_at,
    total: own ? r.student_total : r.read_total,
    readingWriting: own ? r.student_reading_writing : r.read_reading_writing,
    math: own ? r.student_math : r.read_math,
    testDate: own ? r.student_test_date : r.read_test_date,
    corrected: own,
    locked: r.review_verdict !== null,
  };
};

/** A real report is a few pages. A longer file, or one of many in a day, is kept for a person to look at
 *  and is not read by the model, which is paid for by the page. */
const READ_PAGES = 10;
const READS_A_DAY = 5;

/** The reports this student or seat sent in the last day, the one just saved included. */
async function readsToday(owner: Owner, now: Date): Promise<number> {
  const { count, error } = await db()
    .from(TABLE)
    .select("id", { count: "exact", head: true })
    .eq(
      owner.studentClerkId ? "student_clerk_id" : "reservation_id",
      owner.studentClerkId ?? owner.reservationId
    )
    .gte("created_at", new Date(now.getTime() - 86_400_000).toISOString());
  return error || count === null ? Infinity : count;
}

/** Keeps the PDF, checks it, and returns what the student may see. */
export async function saveReport(input: {
  owner: Owner;
  kind: ReportKind;
  bytes: Uint8Array;
  fileName: string;
}): Promise<{ ok: true; report: ReportForStudent } | { ok: false }> {
  const { owner, kind, bytes } = input;
  const folder = owner.studentClerkId ?? `seat-${owner.reservationId}`;
  const path = `${folder}/${crypto.randomUUID()}.pdf`;
  const store = createAdminClient().storage.from(BUCKET);
  const up = await store.upload(path, bytes, { contentType: "application/pdf", upsert: false });
  if (up.error) {
    console.error("[score-report] upload failed:", up.error.message);
    return { ok: false };
  }
  const facts = await readPdfFacts(bytes);
  const inserted = await db()
    .from(TABLE)
    .insert({
      student_clerk_id: owner.studentClerkId,
      reservation_id: owner.reservationId,
      kind,
      storage_path: path,
      file_name: input.fileName.slice(0, 200),
      size_bytes: bytes.byteLength,
      uploaded_by: owner.uploadedBy,
      metadata: metadataOf(facts),
    })
    .select(STUDENT_COLUMNS)
    .single();
  if (inserted.error || !inserted.data) {
    console.error("[score-report] could not be recorded:", inserted.error?.message);
    await store.remove([path]);
    return { ok: false };
  }
  const row = inserted.data as Row;

  // the check: the file itself (metadata, text, name), then what Claude reads from the page
  const now = new Date();
  const file = fileFlags(facts, {
    firstName: owner.firstName,
    lastName: owner.lastName,
    declaredTotal: kind === "before" ? owner.declaredTotal : null,
    now,
  });
  const read =
    facts.pageCount <= READ_PAGES && (await readsToday(owner, now)) <= READS_A_DAY
      ? await readReport(bytes, facts)
      : null;
  const flags: Flag[] = [
    ...file.flags,
    ...(read
      ? readingFlags(read, {
          kind,
          textTotal: file.extracted.total,
          today: now.toISOString().slice(0, 10),
        })
      : [
          {
            code: "unread",
            say: "Claude could not read it, so nobody has checked the scores yet.",
          },
        ]),
  ];
  const ok = (n: number | null, lo: number, hi: number) =>
    n !== null && n >= lo && n <= hi ? n : null;
  const date =
    read?.test_date && /^\d{4}-\d{2}-\d{2}$/.test(read.test_date) ? read.test_date : null;
  // the check and, for a "before" report that counts, the guarantee's start, in one transaction
  // (founder, 2026-12-08: a sent report counts right away; migration 20261208230000)
  const checked = await db()
    .rpc("save_report_check", {
      p_id: row.id,
      p_read_total: ok(read?.total ?? null, 400, 1600),
      p_read_reading_writing: ok(read?.reading_writing ?? null, 200, 800),
      p_read_math: ok(read?.math ?? null, 200, 800),
      p_read_test_date: date,
      p_read_name: read?.student_name?.slice(0, 200) ?? null,
      p_verdict: verdictOf(flags),
      p_flags: flags,
      p_model_note: read?.note.slice(0, 1000) ?? null,
      p_model: read ? SCORE_REPORT_MODEL : null,
    })
    .single();
  if (checked.error) console.error("[score-report] check not saved:", checked.error.message);
  // a Pro student's starting report locks the Pro guarantee's start the same moment (it does nothing
  // for anyone else, or for a report that does not count)
  else if (kind === "before" && owner.studentClerkId)
    await lockStartFromReport(row.id, { now }).catch(() => "none");
  return { ok: true, report: forStudent((checked.data as Row | null) ?? row) };
}

/** Everything the student uploaded, newest first, from their account and from their seats. */
export async function reportsFor(owner: Owner): Promise<ReportForStudent[]> {
  const ors = [
    owner.studentClerkId ? `student_clerk_id.eq.${owner.studentClerkId}` : null,
    ...owner.seatIds.map((id) => `reservation_id.eq.${id}`),
  ].filter(Boolean);
  if (!ors.length) return [];
  const { data, error } = await db()
    .from(TABLE)
    .select(STUDENT_COLUMNS)
    .or(ors.join(","))
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) {
    console.error("[score-report] list failed:", error.message);
    return [];
  }
  return ((data ?? []) as Row[]).map(forStudent);
}

/** The student's own numbers in place of what was read. A change from what was read is for a
 *  person to look at, so the verdict becomes "needs a look". Once the plan has ended and only the claim
 *  window lets the student in (afterOnly), the starting report, the guarantee's baseline, is read-only:
 *  `refused` says so. A report a person has checked is settled: `locked` says so. */
export async function correctReport(
  owner: Owner,
  c: Correction
): Promise<
  | { ok: true; report: ReportForStudent }
  | { ok: false; refused?: true; locked?: true; student?: true }
> {
  const mine = (await reportsFor(owner)).find((r) => r.id === c.id);
  if (!mine) return { ok: false };
  if (owner.beforeOnly && mine.kind === "after") return { ok: false, student: true };
  if (owner.afterOnly && mine.kind === "before") return { ok: false, refused: true };
  if (mine.locked) return { ok: false, locked: true };
  const { data: before } = await db()
    .from(TABLE)
    .select("read_total, read_reading_writing, read_math, read_test_date, flags")
    .eq("id", c.id)
    .single();
  const b = before as {
    read_total: number | null;
    read_reading_writing: number | null;
    read_math: number | null;
    read_test_date: string | null;
    flags: Flag[] | null;
  } | null;
  const changed =
    !b ||
    b.read_total !== c.total ||
    b.read_reading_writing !== c.readingWriting ||
    b.read_math !== c.math ||
    b.read_test_date !== c.testDate;
  const flags = [...(b?.flags ?? []).filter((f) => f.code !== "corrected")];
  if (changed)
    flags.push({
      code: "corrected",
      say: "The student typed in scores different from what was read.",
    });
  const { data, error } = await db()
    .from(TABLE)
    .update({
      student_total: c.total,
      student_reading_writing: c.readingWriting,
      student_math: c.math,
      student_test_date: c.testDate,
      corrected_at: new Date().toISOString(),
      flags,
      verdict: verdictOf(flags),
    })
    .eq("id", c.id)
    // checked while the student was typing: the check stands
    .is("review_verdict", null)
    .select(STUDENT_COLUMNS)
    .maybeSingle();
  if (error) {
    console.error("[score-report] correction not saved:", error.message);
    return { ok: false };
  }
  if (!data) return { ok: false, locked: true };
  return { ok: true, report: forStudent(data as Row) };
}

/** One report as an admin sees it. */
export interface ReportForAdmin extends ReportForStudent {
  studentClerkId: string | null;
  reservationId: string | null;
  studentName: string | null;
  studentEmail: string | null;
  readName: string | null;
  fileName: string;
  verdict: Verdict | null;
  flags: Flag[];
  note: string | null;
  reviewVerdict: "real" | "fake" | null;
  /** A link to the PDF that works for ten minutes. */
  link: string | null;
}

/** The newest reports for Admin, Score reports, the ones needing a look first. */
export async function adminReports(): Promise<ReportForAdmin[]> {
  const { data, error } = await db()
    .from(TABLE)
    .select(
      `${STUDENT_COLUMNS}, student_clerk_id, reservation_id, read_name, file_name, verdict, flags, model_note, storage_path`
    )
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) {
    console.error("[score-report] admin list failed:", error.message);
    return [];
  }
  type Full = Row & {
    student_clerk_id: string | null;
    reservation_id: string | null;
    read_name: string | null;
    file_name: string;
    verdict: Verdict | null;
    flags: Flag[] | null;
    model_note: string | null;
    storage_path: string;
  };
  const rows = (data ?? []) as Full[];
  const clerkIds = [...new Set(rows.map((r) => r.student_clerk_id).filter(Boolean))] as string[];
  const seatIds = [...new Set(rows.map((r) => r.reservation_id).filter(Boolean))] as string[];
  const [users, seats, links] = await Promise.all([
    clerkIds.length
      ? db().from("users").select("clerk_id, first_name, last_name, email").in("clerk_id", clerkIds)
      : { data: [] },
    seatIds.length
      ? db().from("seat_reservations").select("id, student_first_name").in("id", seatIds)
      : { data: [] },
    rows.length
      ? createAdminClient()
          .storage.from(BUCKET)
          .createSignedUrls(
            rows.map((r) => r.storage_path),
            600
          )
      : { data: [] },
  ]);
  const byClerk = new Map(
    (
      (users.data ?? []) as {
        clerk_id: string;
        first_name: string | null;
        last_name: string | null;
        email: string | null;
      }[]
    ).map((u) => [
      u.clerk_id,
      { name: [u.first_name, u.last_name].filter(Boolean).join(" ") || null, email: u.email },
    ])
  );
  const seatName = new Map(
    ((seats.data ?? []) as { id: string; student_first_name: string | null }[]).map((s) => [
      s.id,
      s.student_first_name,
    ])
  );
  const linkOf = new Map(
    ((links.data ?? []) as { path: string | null; signedUrl: string | null }[]).map((l) => [
      l.path,
      l.signedUrl,
    ])
  );
  const order = (r: ReportForAdmin) => (r.reviewVerdict ? 2 : r.verdict === "needs-look" ? 0 : 1);
  return rows
    .map(
      (r): ReportForAdmin => ({
        ...forStudent(r),
        studentClerkId: r.student_clerk_id,
        reservationId: r.reservation_id,
        studentName:
          (r.student_clerk_id ? byClerk.get(r.student_clerk_id)?.name : null) ??
          (r.reservation_id ? (seatName.get(r.reservation_id) ?? null) : null),
        studentEmail: byClerk.get(r.student_clerk_id ?? "")?.email ?? null,
        readName: r.read_name,
        fileName: r.file_name,
        verdict: r.verdict,
        flags: r.flags ?? [],
        note: r.model_note,
        reviewVerdict: r.review_verdict,
        link: linkOf.get(r.storage_path) ?? null,
      })
    )
    .sort((a, b) => order(a) - order(b));
}

/** An admin's own look settles it. */
/** The admin's verdict and the start it may save, in one transaction: either both save or neither. */
export type { ReviewOutcome };

export async function reviewReport(
  id: string,
  verdict: "real" | "fake",
  adminClerkId: string,
  shownTotal: number | null
): Promise<ReviewOutcome> {
  const { data, error } = await db().rpc("review_report", {
    p_id: id,
    p_verdict: verdict,
    p_admin: adminClerkId,
    p_shown_total: shownTotal,
  });
  if (error || !data) {
    console.error("[score-report] review not saved:", error?.message);
    return { ok: false };
  }
  const r = data as {
    ok: boolean;
    start?: ReviewOutcome["start"];
    why?: ReviewOutcome["why"];
    score?: number;
    is_start?: boolean;
  };
  // the Pro guarantee follows the same verdict: real may lock its start on the total the admin saw,
  // fake voids the start this report set
  if (r.ok && verdict === "real")
    await lockStartFromReport(id, { adminTotal: shownTotal }).catch(() => "none");
  if (r.ok && verdict === "fake") {
    await voidStartOfReport(id, adminClerkId).catch(() => {});
    // loaded here, not with the portal, which reads this file on every load
    const { tellReportRefused } = await import("@/lib/mail/tell-answers");
    await tellReportRefused(id);
  }
  return { ok: r.ok, start: r.start, why: r.why, score: r.score, isStart: r.is_start };
}
