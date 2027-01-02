import "server-only";
/*
 * Everything that waits on the founder, one item at a time, for Today (./needs-types.ts). Each list is
 * read on its own: one that fails is named on the page and the others still show. A call, a failed
 * payment, a tutor or something broken has no "settled" of its own in its table, so those leave when he
 * marks them done (admin_activity), however old they are, and come back if the thing happens again after
 * that.
 */
import { centralDay } from "@/lib/dates/test-day";
import { SCHOOL_CALL_SOURCE, nextSchoolDay, requestSettled } from "@/lib/marketing/school-call";
import { adminReports } from "@/lib/score-reports/store";
import { listClaimsForAdmin } from "@/lib/scholarship/queries";
import { listFamilies } from "@/lib/parent/messages";
import { supportNotes } from "@/lib/tutor-parent/server";
import { adminClaims } from "@/lib/pro-guarantee/store";
import { programClaims } from "./needs-program";
import { PRO_FREE } from "@/lib/pro-guarantee/words";
import { proUntilNote, satDay } from "@/lib/plans/keep-pro-words";
import { waitingSessions } from "@/lib/attendance/decide";
import { cameWords, type Came } from "@/lib/attendance/rules";
import { waitingAsks } from "@/lib/bookings/move-asks";
import { momentAt } from "@/lib/mail/session-at";
import { dateAsks } from "@/lib/student/keep-pro-open";
import { readAllCounted, readByIds } from "@/lib/db/read-all";
import { opening } from "@/lib/integrity/opening";
import { settledAt } from "./activity";
import { beyondOf } from "./beyond";
import { listClasses } from "./classes";
import { doubtedAnswers } from "./ai";
import { calledIn, ofClaim, ofProClaim, ofReport } from "./apart";
import { adb, DAY } from "./db";
import { inboxOf } from "./inbox";
import { TZ, day, facts, must, readTriage, text } from "./needs-read";
import { inOrder, type Need, type Needs } from "./needs-types";
import { followUps, schoolTimes } from "./needs-dates";
import { newClasses, noTutor, paused, tutorPay } from "./needs-owed";
import { payments } from "./needs-payments";
import { paymentsToMove } from "./needs-renewals";
import { applications, broken, chats, newPeople, recordings, tutors } from "./needs-work";
import { slotWords } from "./slot";
import { loadStartsToSet } from "./start-choices";
import { leadWords } from "./today";
import { seatsToPlace } from "./to-place";
import { NEED_WORDS, needOf } from "./workshop-rules";
import { workshopsToSet } from "./workshops";

/** "America/New_York": "New York time". */
const cityTime = (zone: string) => `${(zone.split("/").pop() ?? zone).replace(/_/g, " ")} time`;

/* ---- each list ---- */

/** People who asked for a call, about Private or for their school, and have not had one. */
async function calls(now: number): Promise<Need[]> {
  const leads = await readAllCounted<{
    id: string;
    email: string;
    name: string | null;
    source: string;
    details: Record<string, unknown> | null;
    updated_at: string;
  }>((from, to, count) =>
    adb()
      .from("marketing_leads")
      .select("id, email, name, source, details, updated_at", count)
      .or(`source.eq.private,source.eq.${SCHOOL_CALL_SOURCE},source.like.cohort-%`)
      .order("id")
      .range(from, to)
  );
  // two families of one name are told apart by their email, as everywhere else on Today
  const called = calledIn(leads, (l) => ({ id: l.id, name: l.name ?? l.email, email: l.email }));
  return leads.flatMap((l): Need[] => {
    const d = l.details ?? {};
    const base = { email: l.email, phone: text(d.phone), at: l.updated_at };
    if (l.source === SCHOOL_CALL_SOURCE) {
      // a school made from the request, or "Not going ahead", settles it (Schools)
      if (requestSettled(d)) return [];
      return [
        {
          ...base,
          kind: "school",
          id: `school:${l.id}`,
          title: text(d.school) ?? l.name ?? l.email,
          detail: [l.name, text(d.schoolRole)].filter(Boolean).join(", ") || l.email,
          facts: facts([
            ["Students", d.students],
            ["Starting", d.starting],
            ["Best time", d.callTime],
          ]),
          // they are to be called back the next school day
          late: nextSchoolDay(new Date(l.updated_at)) < centralDay(new Date(now)),
          page: "/admin/schools",
        },
      ];
    }
    const slot = slotWords(text(d.slot), now);
    return [
      {
        ...base,
        kind: "call",
        id: `call:${l.id}`,
        title: called(l),
        detail: slot
          ? `Call ${slot.words}`
          : l.source === "private"
            ? "Asked for a call"
            : leadWords(l.source),
        late: slot?.passed,
        facts: facts([
          ["About", d.plan],
          ["They live on", d.zone && d.zone !== TZ ? cityTime(String(d.zone)) : null],
          ["Asked", day(l.updated_at)],
        ]),
        page: `/admin/crm/l-${l.id}`,
      },
    ];
  });
}

async function messages(): Promise<Need[]> {
  const [families, notes, triage] = await Promise.all([
    listFamilies(),
    supportNotes(),
    readTriage(),
  ]);
  const last = new Map(families.map((f) => [`${f.parentUserId}:${f.studentUserId}`, f]));
  return inboxOf(families, triage, notes)
    .filter((r) => r.state === "needs_you")
    .map((r) => {
      const key = `${r.parentUserId}:${r.studentUserId}`;
      return {
        kind: "message",
        id: `message:${key}`,
        title: r.parentName,
        detail: [`About ${r.studentName}`, r.detail].filter(Boolean).join(": "),
        at: r.note?.at ?? last.get(key)?.lastAt ?? r.at,
        parentId: r.parentUserId,
        studentId: r.studentUserId,
        about: r.studentName,
        said: r.note?.body ?? last.get(key)?.lastBody ?? r.detail ?? "",
        wroteTo: r.note ? (r.note.tutor ?? "the tutor") : undefined,
        page: `/admin/messages/${r.parentUserId}/${r.studentUserId}`,
      };
    });
}

/** Tutors who asked to move a session: only he moves one. Late once it is less than a day away. */
async function moves(now: number): Promise<Need[]> {
  return (await waitingAsks(now)).map((a) => ({
    kind: "move",
    id: `move:${a.id}`,
    title: a.tutor,
    detail: `Asks to move ${a.student}'s session`,
    at: a.askedAt,
    late: Date.parse(a.from) < now + DAY,
    askId: a.id,
    to: a.to,
    facts: facts([
      ["Student", a.student],
      ["Now", momentAt(new Date(a.from), TZ)],
      ["They suggest", momentAt(new Date(a.to), TZ)],
    ]),
  }));
}

/** "4:03 to 5:00 PM", by Zoom, in his own time; or that they never came. */
const cameFact = (c: Came | null) => (c ? cameWords(c, TZ) : "Never came");

/** Sessions whose tutor never came, and the ones Zoom's record leaves unclear. A class is one row. */
async function sessionsToDecide(): Promise<Need[]> {
  const seen = new Set<string>();
  return (await waitingSessions()).flatMap((s): Need[] => {
    const once = `${s.tutor} ${s.start}`;
    if (s.isClass && seen.has(once)) return [];
    if (s.isClass) seen.add(once);
    const noTutor = s.outcome === "tutor_absent";
    const whose = s.isClass ? "their class" : `${s.student}'s session`;
    return [
      {
        kind: "session",
        id: `session:${s.bookingId}`,
        title: noTutor ? s.tutor : s.student,
        detail: noTutor ? `Didn't come to ${whose}` : (s.why ?? "Zoom's record is unclear"),
        at: s.decidedAt,
        late: noTutor,
        bookingId: s.bookingId,
        student: s.student.split(" ")[0],
        isClass: s.isClass,
        noTutor,
        facts: facts([
          ["Session", momentAt(new Date(s.start), TZ)],
          [s.student, s.isClass ? null : cameFact(s.times.student)],
          [s.tutor, cameFact(s.times.tutor)],
          ["Unknown name", s.times.other ? cameWords(s.times.other, TZ) : null],
          ["Status", s.statusSent ? "Sent to the parents. The tutor's pay is on hold" : null],
        ]),
      },
    ];
  });
}

const VERDICT: Record<string, string> = {
  pass: "Passed",
  warn: "Look closely",
  fail: "Failed",
};

async function scholarship(): Promise<Need[]> {
  const claims = await listClaimsForAdmin();
  const called = calledIn(claims, ofClaim);
  return claims
    .filter((c) => c.status === "submitted" || c.status === "approved")
    .map((c) => ({
      kind: "claim",
      id: `claim:${c.id}`,
      title: called(c),
      decided: c.status === "approved",
      detail:
        c.status === "approved"
          ? `Approved, ${c.payout_status === "refunded" ? "bank transfer" : "refund"} next`
          : `${c.cohortName}, scored ${c.extracted_total_score ?? c.declared_total_score ?? "not read"}`,
      at: c.submitted_at,
      claimId: c.id,
      facts: facts([
        ["On the report", c.extracted_total_score ?? "Not read"],
        ["They typed", c.declared_total_score],
        ["Test day", c.extracted_test_date ? day(c.extracted_test_date) : null],
        ["Check", c.check_verdict ? VERDICT[c.check_verdict] : "Not run"],
      ]),
      report: `/admin/scholarship/${c.id}/report`,
      sha: c.report_sha256,
      page: `/admin/scholarship/${c.id}`,
      needsNote: c.check_verdict !== "pass",
    }));
}

async function pro(): Promise<Need[]> {
  const claims = await adminClaims();
  const called = calledIn(claims, ofProClaim);
  return claims
    .filter((c) => c.status === "submitted")
    .map((c) => ({
      kind: "pro",
      id: `pro:${c.id}`,
      title: called(c),
      detail: `${c.startScore} to ${c.finalScore}, under the target`,
      at: c.sentAt,
      claimId: c.id,
      facts: facts([
        ["Started at", c.startScore],
        ["Finished at", c.finalScore],
        ["Typed by", c.finalScore === c.finalRead ? null : "The student"],
        ["On the report", c.finalScore === c.finalRead ? null : (c.finalRead ?? "Not read")],
        ["Target", c.target],
        ["Gives", `${PRO_FREE} of Pro`],
      ]),
      page: "/admin/claims?tab=pro",
    }));
}

async function scores(): Promise<Need[]> {
  const reports = await adminReports();
  const called = calledIn(reports, ofReport);
  return reports
    .filter((r) => !r.reviewVerdict)
    .map((r) => ({
      kind: "score",
      id: `score:${r.id}`,
      title: called(r),
      detail: `${r.kind === "before" ? "Starting" : "Final"} score${r.total ? `, ${r.total}` : ", not read"}`,
      at: r.uploadedAt,
      reportId: r.id,
      facts: facts([
        ["Total", r.total ?? "Not read"],
        ["Name on it", r.readName],
        ["Look at", r.flags[0]?.say],
      ]),
      link: r.link,
      total: r.total ?? null,
    }));
}

const WHY = {
  voided: "Their start was voided, with nothing in its place",
  real: "Their report is real, but no start was saved",
  missing: "Their exam counted, but no start was saved",
  bad_total: "Their placement exam's total could not be read",
} as const;

async function starts(): Promise<Need[]> {
  const list = await loadStartsToSet();
  if (!list) throw new Error("starts could not be read");
  return list.map((s) => ({
    kind: "start",
    id: `start:${s.clerkId ?? s.seatId ?? s.name}`,
    title: s.name,
    detail: WHY[s.why],
    at: s.since,
    who: s.clerkId ? { clerkId: s.clerkId } : { seatId: s.seatId ?? "" },
    choices: s.choices,
    person: s.userId,
  }));
}

async function seats(now: number): Promise<Need[]> {
  const waiting = await seatsToPlace();
  if (!waiting) throw new Error("seats could not be read");
  if (!waiting.length) return [];
  const open = (await listClasses(now)).filter((c) => !c.ended && c.filled < c.seats);
  return waiting.map((s) => {
    const fits = open.filter((c) => !s.band || !c.band || c.band === s.band);
    return {
      kind: "seat",
      id: `seat:${s.id}`,
      title: s.who,
      detail: ["Paid, no class yet", s.startScore ? `scored ${s.startScore}` : null]
        .filter(Boolean)
        .join(", "),
      at: s.paidAt ?? new Date(now).toISOString(),
      late: !!s.paidAt && now - Date.parse(s.paidAt) > 2 * DAY,
      userId: s.userId,
      classes: (fits.length ? fits : open).map((c) => ({
        id: c.id,
        name: c.label,
        left: c.seats - c.filled,
      })),
    };
  });
}

/** Students whose SAT date moved again, so Pro waits for his yes or their tutor's. */
async function dates(now: number): Promise<Need[]> {
  return (await dateAsks(undefined, new Date(now))).map((a) => ({
    kind: "date",
    id: `date:${a.userId}:${a.date}`,
    title: a.name,
    detail: `Moved the SAT to ${satDay(a.date)}. ${proUntilNote(a)}`,
    at: a.at,
    late: a.over && !a.hours,
    userId: a.userId,
    date: a.date,
  }));
}

async function workshops(now: number): Promise<Need[]> {
  const { list, hosts } = await workshopsToSet(now);
  return list.map((w) => ({
    kind: "workshop",
    id: `workshop:${w.id ?? w.key}`,
    title: w.title,
    detail: `${day(w.startsAt)}, ${NEED_WORDS[needOf(w, now)].toLowerCase()}`,
    at: w.startsAt,
    late: Date.parse(w.startsAt) < now + 3 * DAY,
    which: w.id ? { id: w.id } : { key: w.key ?? "" },
    topic: w.title,
    startsAt: w.startsAt,
    hostId: w.hostId,
    joinUrl: w.joinUrl,
    hosts,
    signedUp: w.people.length,
  }));
}

async function questions(): Promise<Need[]> {
  const db = adb();
  const flags = await readAllCounted<{
    id: string;
    question_id: string;
    flag_note: string | null;
    created_at: string;
  }>((from, to, count) =>
    db
      .from("flagged_questions")
      .select("id, question_id, flag_note, created_at", count)
      .eq("resolved", false)
      .order("id")
      .range(from, to)
  );
  const about = new Map(
    (
      await readByIds(
        [...new Set(flags.map((f) => f.question_id))],
        (part) =>
          must<{ id: string; question_text: string | null }>(
            db.from("quiz_questions").select("id, question_text").in("id", part)
          )
        // without their words the reports are still there to settle
      ).catch(() => [])
    ).map((q) => [q.id, opening(q.question_text ?? "", 14)])
  );
  return flags.map((f) => ({
    kind: "question",
    id: `question:${f.id}`,
    // which question it is, in its own first words; then what the student said of it
    title: about.get(f.question_id) || "A reported question",
    detail: f.flag_note?.trim() || "A student says something is wrong with it",
    at: f.created_at,
    reportId: f.id,
    questionId: f.question_id,
  }));
}

/** Remixes a student reported. Each is already out of use; he decides whether it stays out. */
async function remixes(): Promise<Need[]> {
  const db = adb();
  const told = await readAllCounted<{ remix_id: string; problem: string; given_at: string }>(
    (from, to, count) =>
      db
        .from("question_remix_tries")
        .select("remix_id, problem, given_at", count)
        .not("problem", "is", null)
        .order("given_at", { ascending: false })
        .order("remix_id")
        .order("student_id")
        .range(from, to)
  );
  const pulled = await readByIds([...new Set(told.map((t) => t.remix_id))], (part) =>
    must<{ id: string; question: { question_text?: string } | null }>(
      db.from("question_remixes").select("id, question").eq("status", "pulled").in("id", part)
    )
  );
  return pulled.flatMap((r): Need[] => {
    const t = told.find((x) => x.remix_id === r.id);
    if (!t) return [];
    return [
      {
        kind: "remix",
        id: `remix:${r.id}`,
        title: t.problem,
        detail: "A student reported a remix",
        at: t.given_at,
        remixId: r.id,
        note: t.problem,
        stem: r.question?.question_text ?? null,
        page: `/admin/bank/remixes?id=${r.id}`,
      },
    ];
  });
}

/* ---- all of them ---- */

export async function loadNeeds(now = Date.now()): Promise<Needs> {
  const settled = await settledAt();
  const lists: Array<[name: string, read: Promise<Need[]>]> = [
    ["Problems", broken()],
    ["Session recordings", recordings()],
    ["Payments", payments()],
    ["Payments to move", paymentsToMove(now)],
    ["Private families", noTutor(now)],
    ["Messages", messages()],
    ["Session moves", moves(now)],
    ["Sessions", sessionsToDecide()],
    ["Calls", calls(now)],
    ["Follow-ups", followUps(now)],
    ["New classes", newClasses(now)],
    ["Tutor pay", tutorPay(now)],
    ["Scholarship claims", scholarship()],
    ["Guarantee claims", pro()],
    ["Cohort and Private claims", programClaims()],
    ["Score reports", scores()],
    ["Guarantee starts", starts()],
    ["Seats", seats(now)],
    ["SAT dates", dates(now)],
    ["Workshops", workshops(now)],
    ["AI answers", doubtedAnswers()],
    ["Reported questions", questions()],
    ["Reported remixes", remixes()],
    ["Tutors", tutors(now)],
    ["Applications", applications()],
    ["School time", schoolTimes(now)],
    ["Chat", chats()],
    ["Paused students", paused()],
    ["Sign-ups", newPeople(now, settled.get("people:new"))],
  ];
  const read = await Promise.allSettled(lists.map(([, r]) => r));
  const unread: string[] = [];
  const list = read.flatMap((r, i) => {
    if (r.status === "fulfilled") return r.value;
    console.error("[admin] today:", lists[i][0], "could not be read:", r.reason);
    unread.push(lists[i][0]);
    return [];
  });
  return { list: inOrder(list, settled), unread, beyond: await beyondOf(list, now) };
}
