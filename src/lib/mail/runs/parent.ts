import "server-only";
/* Who is due each of the parent's emails. A parent hears about a student only once the student said yes. */
import { addDayKey } from "@/lib/dates/calendar-days";
import { hoursSalesOpen } from "@/lib/schedule/hours";
import { loadStudentBookings } from "@/lib/bookings/state";
import { examName, isPlacement } from "@/lib/exams/placement";
import { GUARANTEE, MARCH_PROGRAM } from "@/lib/marketing/offer";
import { guaranteeFor } from "@/lib/parent/guarantee";
import { LOW_HOURS, hoursWords } from "@/lib/parent/low-hours";
import * as say from "../parent";
import {
  doneExams,
  scoredExams,
  practicedThisWeek,
  satIn,
  scoresToday,
  sundayEvening,
  sundaySomewhere,
} from "./student";
import {
  DAY,
  ago,
  dayOf,
  links,
  nameOf,
  pages,
  parentsOf,
  people,
  rows,
  rowsOf,
  today,
  type Due,
  type DueLater,
  type LateReader,
  type Person,
  type Reader,
  type Run,
} from "./kit";
import { weekOf } from "./week";

const to = (p: Person, about: string, mail: Due["mail"]): Due => ({
  about,
  userId: p.id,
  to: p.email,
  mail,
});
const late = (p: Person, about: string, write: DueLater["write"]): DueLater => ({
  about,
  userId: p.id,
  to: p.email,
  write,
});

export const connected: Reader = async ({ db, since }) => {
  const made = await pages<{ parent_user_id: string; student_user_id: string }>((from, to) =>
    db
      .from("parent_student_links")
      .select("parent_user_id, student_user_id")
      .gte("created_at", since)
      .order("parent_user_id")
      .order("student_user_id")
      .range(from, to)
  );
  const who = await people(
    db,
    made.flatMap((l) => [l.parent_user_id, l.student_user_id])
  );
  // a student who gave no name yet goes by what the parent typed for the link: two such emails read the same
  const nameless = made.filter((l) => !who.get(l.student_user_id)?.first_name?.trim());
  const typed = new Map(
    (
      await rowsOf<{ parent_user_id: string; accepted_by_user_id: string; student_label: string }>(
        nameless.map((l) => l.student_user_id),
        (part, from, to) =>
          db
            .from("student_invites")
            .select("parent_user_id, accepted_by_user_id, student_label")
            .in("accepted_by_user_id", part)
            .not("student_label", "is", null)
            .order("created_at")
            .range(from, to)
      )
    ).map((i) => [`${i.parent_user_id} ${i.accepted_by_user_id}`, i.student_label])
  );
  return made.flatMap((l) => {
    const p = who.get(l.parent_user_id);
    const student = nameOf(
      who.get(l.student_user_id),
      typed.get(`${l.parent_user_id} ${l.student_user_id}`)
    );
    return p
      ? [
          to(
            p,
            `student:${l.student_user_id}`,
            say.connected({ student, url: links.parent(l.student_user_id) })
          ),
        ]
      : [];
  });
};

/** The plan that carries the guarantee, for each student who has one. */
async function guaranteed({ db }: Run, clerkIds: string[]): Promise<Map<string, string>> {
  if (!clerkIds.length) return new Map();
  const grants = await rowsOf<{ user_id: string; plan_id: string }>(clerkIds, (part, from, to) =>
    db
      .from("plan_grants")
      .select("user_id, plan_id, starts_at")
      .in("user_id", part)
      .in("plan_id", [...GUARANTEE.planIds])
      .is("revoked_at", null)
      .order("starts_at")
      .order("id")
      .range(from, to)
  );
  return new Map(grants.map((g) => [g.user_id, g.plan_id]));
}

export const guaranteeOn: Reader = async (run) => {
  const set = await pages<{ id: string; student_clerk_id: string; score: number }>((from, to) =>
    run.db
      .from("guarantee_starts")
      .select("id, student_clerk_id, score")
      .not("student_clerk_id", "is", null)
      .is("voided_at", null)
      .gte("created_at", run.since)
      .order("id")
      .range(from, to)
  );
  if (!set.length) return [];
  const [who, plans] = await Promise.all([
    people(
      run.db,
      set.map((s) => s.student_clerk_id),
      "clerk_id"
    ),
    guaranteed(
      run,
      set.map((s) => s.student_clerk_id)
    ),
  ]);
  const parents = await parentsOf(
    run.db,
    [...who.values()].map((p) => p.id)
  );
  return set.flatMap((s) => {
    const student = who.get(s.student_clerk_id);
    const plan = plans.get(s.student_clerk_id);
    const g = plan ? guaranteeFor(plan, s.score, null) : null;
    if (!student || !g?.target) return [];
    const needs: [string, string][] =
      plan === "cohort"
        ? [
            ["Live classes", `${GUARANTEE.minClassesAttended} of ${MARCH_PROGRAM.totalClasses}`],
            ["Weekly practice", `At least ${GUARANTEE.practicePct}%`],
            ["Full-length tests", `All ${MARCH_PROGRAM.fullLengthTests}`],
            ["The SAT", "The one the class ends on"],
          ]
        : [
            ["Sessions", "All of them"],
            ["Weekly practice", `At least ${GUARANTEE.practicePct}%`],
            ["Full-length test", "Every week"],
            ["The SAT", `Within ${GUARANTEE.private.satWithinDays} days of the last session`],
          ];
    const mail = say.guaranteeOn({
      student: nameOf(student),
      start: s.score,
      target: g.target,
      needs,
      back: "half your money back, or all of it if the score rose less than halfway.",
      url: links.parent(student.id, "guarantee"),
    });
    return (parents.get(student.id) ?? []).map((p) => to(p, `start:${s.id}`, mail));
  });
};

export const examDone: Reader = async (run) => {
  const done = (await doneExams(run)).filter((d) => d.result);
  const who = await people(
    run.db,
    done.map((d) => d.student_id),
    "clerk_id"
  );
  const [parents, all] = await Promise.all([
    parentsOf(
      run.db,
      [...who.values()].map((p) => p.id)
    ),
    scoredExams(
      run,
      done.map((d) => d.student_id)
    ),
  ]);
  return done.flatMap((d) => {
    const student = who.get(d.student_id);
    if (!student) return [];
    // from their first full-length exam, as the portal counts it; never from the level check
    const from = all
      .filter((x) => x.student_id === d.student_id && x.completed_at < d.completed_at)
      .sort((a, b) => a.completed_at.localeCompare(b.completed_at))[0];
    const mail = say.examDone({
      student: nameOf(student),
      exam: isPlacement(d.form) ? "the placement exam" : examName(d.form, true),
      score: d.result!.total,
      reading: d.result!.reading.score,
      math: d.result!.math.score,
      since: from ? Math.max(0, d.result!.total - from.total) : 0,
      url: links.parent(student.id, "progress"),
    });
    return (parents.get(student.id) ?? []).map((p) => to(p, `sitting:${d.id}`, mail));
  });
};

/** Sunday evening where the parent is, for each connected student with a plan, a quiet week included. */
export const week: LateReader = async (run) => {
  if (!(await sundaySomewhere(run))) return [];
  const all = await pages<{ parent_user_id: string; student_user_id: string }>((from, to) =>
    run.db
      .from("parent_student_links")
      .select("parent_user_id, student_user_id")
      .order("parent_user_id")
      .order("student_user_id")
      .range(from, to)
  );
  const [parents, students] = await Promise.all([
    people(
      run.db,
      all.map((l) => l.parent_user_id)
    ),
    people(
      run.db,
      all.map((l) => l.student_user_id)
    ),
  ]);
  const active = new Set((await practicedThisWeek(run)).map((p) => p.id));
  return all.flatMap((l) => {
    const [p, student] = [parents.get(l.parent_user_id), students.get(l.student_user_id)];
    if (!p?.email || !student || !sundayEvening(run.now, p.time_zone)) return [];
    return [
      late(p, `sunday:${today(run.now, p.time_zone)}:${student.id}`, async () => {
        // a week with nothing in it is only news for someone who has been practicing
        if (!active.has(student.id) && !(await practicedBefore(run, student.clerk_id))) return null;
        const w = await weekOf(run, student);
        return say.week({ ...w, student: nameOf(student), url: links.parent(student.id) });
      }),
    ];
  });
};
const practicedBefore = async ({ db, now }: Run, clerkId: string) =>
  (
    await rows(
      db
        .from("quiz_runs")
        .select("id")
        .eq("student_id", clerkId)
        .gte("completed_at", ago(now, 21 * DAY))
        .limit(1)
    )
  ).length > 0;

/** Private students with two hours or fewer left to book, once for each amount bought. Only while hours are
 *  sold: the email's one button buys them. */
export const hoursLow: Reader = async (run) => {
  if (!hoursSalesOpen(process.env)) return [];
  const { db, now, since } = run;
  // only someone who used an hour just now can have become low
  const used = await pages<{ student_id: string }>((from, to) =>
    db
      .from("bookings")
      .select("student_id")
      .eq("plan_tier", "private")
      .gte("scheduled_end", since)
      .lte("scheduled_end", now.toISOString())
      .order("id")
      .range(from, to)
  );
  const students = await people(
    db,
    used.map((u) => u.student_id)
  );
  const plans = await guaranteed(
    run,
    [...students.values()].map((p) => p.clerk_id)
  );
  const parents = await parentsOf(db, [...students.keys()]);
  const out: Due[] = [];
  for (const [id, student] of students) {
    const pack = plans.get(student.clerk_id);
    if (pack !== "private-10" && pack !== "private-20") continue;
    const { hours } = await loadStudentBookings(
      db,
      { studentUuid: id, clerkId: student.clerk_id, pack },
      now.getTime(),
      { strict: true }
    );
    if (hours.left > LOW_HOURS) continue;
    const mail = say.hoursLow({
      student: nameOf(student),
      left: hoursWords(hours.left),
      url: links.parent(id, "account"),
    });
    out.push(...(parents.get(id) ?? []).map((p) => to(p, `bought:${id}:${hours.total}`, mail)));
  }
  return out;
};

export const satWeek: Reader = async (run) => {
  const soon = await satIn(run, 7, 16, 19);
  const parents = await parentsOf(
    run.db,
    soon.map((s) => s.p.id)
  );
  return soon.flatMap(({ p: student, date }) =>
    (parents.get(student.id) ?? []).map((p) =>
      to(
        p,
        `sat:${date}:${student.id}`,
        say.satWeek({ student: nameOf(student), day: dayOf(date), url: links.parent(student.id) })
      )
    )
  );
};

export const scoresOut: Reader = async (run) => {
  const got = await scoresToday(run);
  const [parents, plans] = await Promise.all([
    parentsOf(
      run.db,
      got.map((g) => g.p.id)
    ),
    guaranteed(
      run,
      got.map((g) => g.p.clerk_id)
    ),
  ]);
  return got.flatMap(({ p: student, date }) =>
    (parents.get(student.id) ?? []).map((p) =>
      to(
        p,
        `sat:${date}:${student.id}`,
        say.scoresOut({
          student: nameOf(student),
          url: links.parent(student.id, "progress"),
          claimBy: plans.has(student.clerk_id)
            ? dayOf(addDayKey(date, GUARANTEE.claimDays)).split(", ")[1]
            : null,
        })
      )
    )
  );
};
