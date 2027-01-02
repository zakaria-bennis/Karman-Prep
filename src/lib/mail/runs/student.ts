import "server-only";
/* Who is due each of the student's emails, read from what just happened. One function an email. */
import { addDayKey, daysBetween, dayStart } from "@/lib/dates/calendar-days";
import { examName, isPlacement } from "@/lib/exams/placement";
import type { ExamResult } from "@/lib/exams/result";
import { settingsHref } from "@/lib/portal/settings-rules";
import { MARCH_PROGRAM } from "@/lib/marketing/offer";
import { closedClassSeats } from "@/lib/plans/class-seat";
import { TOP_LEVEL } from "@/lib/play/mastery";
import { predictedScore } from "@/lib/progress-glance/levels";
import { appUrl } from "@/lib/reserve/notify";
import { SCORES_OUT } from "@/lib/sat-scores-out";
import { skill72 } from "@/lib/skills/ids72";
import { CHALLENGE_MINUTES } from "@/lib/study-plan/minutes";
import { loadFindings } from "@/lib/tutor-portal/findings-server";
import { sessionAt } from "../session-at";
import * as say from "../student";
import {
  DAY,
  HOUR,
  ago,
  between,
  dayOf,
  isSunday,
  later,
  links,
  nameOf,
  newPeople,
  pages,
  people,
  rows,
  rowsOf,
  slices,
  today,
  type Due,
  type DueLater,
  type LateReader,
  type Person,
  type Reader,
  type Run,
} from "./kit";
import { weekOf } from "./week";

const first = (p: Person) => p.first_name?.trim() || null;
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

/** Which of these accounts have a plan someone pays for or gave them. */
async function withPlan({ db }: Run, clerkIds: string[]): Promise<Set<string>> {
  const [subs, grants] = await Promise.all([
    rowsOf<{ user_id: string }>(clerkIds, (part, from, to) =>
      db
        .from("subscriptions")
        .select("user_id")
        .in("user_id", part)
        .in("status", ["active", "trialing", "past_due"])
        .order("id")
        .range(from, to)
    ),
    rowsOf<{ user_id: string }>(clerkIds, (part, from, to) =>
      db
        .from("plan_grants")
        .select("user_id")
        .in("user_id", part)
        .is("revoked_at", null)
        .order("id")
        .range(from, to)
    ),
  ]);
  return new Set([...subs, ...grants].map((r) => r.user_id));
}
/** Who has a starting score already: from the level check, or from an exam (a class opens with the placement exam). */
async function scored(run: Run, all: readonly Person[]): Promise<Set<string>> {
  const [checks, exams] = await Promise.all([
    rowsOf<{ user_id: string }>(
      all.map((p) => p.id),
      (part, from, to) =>
        run.db
          .from("diagnostic_results")
          .select("user_id")
          .in("user_id", part)
          .order("id")
          .range(from, to)
    ),
    scoredExams(
      run,
      all.map((p) => p.clerk_id)
    ),
  ]);
  return new Set([...checks.map((r) => r.user_id), ...exams.map((e) => e.student_id)]);
}

/** Half an hour after sign-up, so someone who pays or takes the level check at once is not told to. */
export const welcomeFree: Reader = async (run) => {
  const fresh = await newPeople(run.db, "student", run.since, ago(run.now, HOUR / 2));
  const [paid, checked] = await Promise.all([
    withPlan(
      run,
      fresh.map((p) => p.clerk_id)
    ),
    scored(run, fresh),
  ]);
  return fresh
    .filter((p) => !paid.has(p.clerk_id) && !checked.has(p.id) && !checked.has(p.clerk_id))
    .map((p) => to(p, "account", say.welcomeFree({ first: first(p), url: links.levelCheck() })));
};

/** The afternoon two days after sign-up. */
export const levelCheckWaiting: Reader = async (run) => {
  const quiet = (
    await newPeople(run.db, "student", ago(run.now, 3 * DAY), ago(run.now, 2 * DAY))
  ).filter((p) => between(run.now, p.time_zone, 16, 19));
  const checked = await scored(run, quiet);
  return quiet
    .filter((p) => !checked.has(p.id) && !checked.has(p.clerk_id))
    .map((p) => to(p, "once", say.levelCheckWaiting({ first: first(p), url: links.levelCheck() })));
};

export const levelCheckDone: LateReader = async ({ db, since, now }) => {
  const done = await pages<{
    user_id: string;
    taken_at: string;
    score_range_low: number;
    score_range_high: number;
  }>((from, to) =>
    db
      .from("diagnostic_results")
      .select("user_id, taken_at, score_range_low, score_range_high")
      .gte("taken_at", since)
      .order("id")
      .range(from, to)
  );
  const who = await people(
    db,
    done.map((d) => d.user_id)
  );
  return done.flatMap((d) => {
    const p = who.get(d.user_id);
    if (!p?.email) return [];
    return [
      late(p, d.taken_at, async () => {
        const teach = (await loadFindings(p.clerk_id, now.getTime()))?.teach ?? [];
        return say.levelCheckDone({
          first: first(p),
          score: predictedScore(d.score_range_low, d.score_range_high),
          goal: p.goal_sat_score,
          skills: teach.slice(0, 3).map((t) => t.name),
          url: teach[0] ? links.skill(teach[0].id) : links.student(),
        });
      }),
    ];
  });
};

/** Two days before a class's first meeting, or as soon as they join when it is nearer than that. */
export const firstClass: Reader = async ({ db, now }) => {
  const soon = await pages<{
    id: string;
    cohort_id: string;
    scheduled_start: string;
    scheduled_end: string;
    tutor: { first_name: string | null } | null;
  }>((from, to) =>
    db
      .from("sessions")
      .select(
        "id, cohort_id, scheduled_start, scheduled_end, tutor:users!sessions_tutor_id_fkey (first_name)"
      )
      .not("cohort_id", "is", null)
      .neq("status", "cancelled")
      .gt("scheduled_start", now.toISOString())
      .lte("scheduled_start", ago(now, -2 * DAY))
      .order("scheduled_start")
      .order("id")
      .range(from, to)
  );
  const cohorts = [...new Set(soon.map((s) => s.cohort_id))];
  if (!cohorts.length) return [];
  const [earlier, members] = await Promise.all([
    rowsOf<{ cohort_id: string }>(cohorts, (part, from, to) =>
      db
        .from("sessions")
        .select("cohort_id")
        .in("cohort_id", part)
        .neq("status", "cancelled")
        .lte("scheduled_start", now.toISOString())
        .order("id")
        .range(from, to)
    ),
    rowsOf<{ cohort_id: string; user_id: string }>(cohorts, (part, from, to) =>
      db
        .from("cohort_members")
        .select("cohort_id, user_id")
        .in("cohort_id", part)
        .is("left_at", null)
        .order("cohort_id")
        .order("user_id")
        .range(from, to)
    ),
  ]);
  const begun = new Set(earlier.map((s) => s.cohort_id));
  const who = await people(
    db,
    members.map((m) => m.user_id)
  );
  const closed = await closedClassSeats([...who.values()].map((p) => p.clerk_id));
  return members.flatMap((m) => {
    const p = who.get(m.user_id);
    const s = soon.find((x) => x.cohort_id === m.cohort_id);
    if (!p || !s || begun.has(m.cohort_id) || closed.has(p.clerk_id)) return [];
    return [
      to(
        p,
        `cohort:${m.cohort_id}`,
        say.firstClass({
          first: first(p),
          tutor: s.tutor?.first_name ?? "your tutor",
          session: sessionAt(new Date(s.scheduled_start), new Date(s.scheduled_end), p.time_zone),
          size: MARCH_PROGRAM.paidSeats,
          url: links.student("schedule"),
        })
      ),
    ];
  });
};

/** Ten minutes after the last piece was set, so a tutor who sets five sends one email. */
export const homework: Reader = async ({ db, now, since }) => {
  const set = await pages<{
    student_user_id: string;
    assigned_by_user_id: string;
    title: string;
    due_on: string;
    created_at: string;
  }>((from, to) =>
    db
      .from("tutor_homework")
      .select("student_user_id, assigned_by_user_id, title, due_on, created_at")
      .eq("status", "assigned")
      .gte("created_at", since)
      .order("created_at")
      .order("id")
      .range(from, to)
  );
  const groups = new Map<string, typeof set>();
  for (const h of set) {
    const k = `${h.student_user_id} ${h.assigned_by_user_id}`;
    groups.set(k, [...(groups.get(k) ?? []), h]);
  }
  const who = await people(
    db,
    set.flatMap((h) => [h.student_user_id, h.assigned_by_user_id])
  );
  return [...groups.values()].flatMap((all) => {
    // one sitting's worth: what was set within ten minutes of the newest
    const newest = all.at(-1)!.created_at;
    if (newest > ago(now, 10 * 60_000)) return [];
    const list = all.filter((h) => h.created_at >= ago(new Date(newest), HOUR));
    const p = who.get(list[0].student_user_id);
    if (!p) return [];
    const due = list.map((h) => h.due_on).sort()[0];
    return [
      to(
        p,
        `set:${newest}`,
        say.homeworkSet({
          tutor: nameOf(who.get(list[0].assigned_by_user_id), "Your tutor"),
          due: dayOf(due),
          tasks: list.map((h) => ({
            name: h.title,
            much: h.due_on === due ? "" : `Due ${dayOf(h.due_on)}`,
            state: "todo" as const,
          })),
          url: links.student("homework"),
        })
      ),
    ];
  });
};

/** One a day at most, about the last skill that got there. */
export const skillUp: LateReader = async ({ db, since, now }) => {
  type Move = { skillId?: string | null; from?: number | null; to?: number | null };
  const runs = await pages<{
    student_id: string;
    completed_at: string;
    level: Move | null;
    moves: Move[] | null;
  }>((from, to) =>
    db
      .from("quiz_runs")
      .select("student_id, completed_at, level:result->play->level, moves:result->play->moves")
      .in("kind", ["practice-set", "domain-quiz", "daily-ten"])
      .gte("completed_at", since)
      // only those in which a skill got to the top
      .or(`result->play->level->>to.eq.${TOP_LEVEL},result->play->moves.cs.[{"to":${TOP_LEVEL}}]`)
      .order("completed_at")
      .order("id")
      .range(from, to)
  );
  const got = new Map<string, { name: string; at: string }>();
  for (const r of runs)
    for (const m of [r.level, ...(r.moves ?? [])]) {
      const name =
        m?.skillId &&
        m.to === TOP_LEVEL &&
        (m.from ?? TOP_LEVEL) < TOP_LEVEL &&
        skill72(m.skillId)?.name;
      if (name) got.set(r.student_id, { name, at: r.completed_at });
    }
  const who = await people(db, [...got.keys()], "clerk_id");
  return [...got].flatMap(([clerkId, { name, at }]) => {
    const p = who.get(clerkId);
    if (!p?.email) return [];
    return [
      late(p, `day:${today(new Date(at), p.time_zone)}`, async () => {
        const teach = (await loadFindings(clerkId, now.getTime()))?.teach;
        const next = teach?.find((t) => t.name !== name);
        return say.skillUp({
          first: first(p),
          skill: name,
          next: next?.name ?? null,
          url: next ? links.skill(next.id) : links.student(),
        });
      }),
    ];
  });
};

export interface DoneExam {
  id: string;
  student_id: string;
  form: number;
  completed_at: string;
  result: ExamResult | null;
}
export const doneExams = ({ db, since }: Run) =>
  pages<DoneExam>((from, to) =>
    db
      .from("exam_sittings")
      .select("id, student_id, form, completed_at, result")
      .gte("completed_at", since)
      .order("id")
      .range(from, to)
  );

/** Every finished exam of these students that has a score. */
export async function scoredExams({ db }: Run, clerkIds: readonly string[]) {
  const all = await rowsOf<{ student_id: string; completed_at: string; total: number | null }>(
    clerkIds,
    (part, from, to) =>
      db
        .from("exam_sittings")
        .select("student_id, completed_at, total:result->total")
        .in("student_id", part)
        .not("completed_at", "is", null)
        .order("id")
        .range(from, to)
  );
  return all.flatMap((x) => (x.total ? [{ ...x, total: Number(x.total) }] : []));
}

export const examDone: Reader = async (run) => {
  const done = (await doneExams(run)).filter((d) => d.result);
  if (!done.length) return [];
  const [who, all] = await Promise.all([
    people(
      run.db,
      done.map((d) => d.student_id),
      "clerk_id"
    ),
    scoredExams(
      run,
      done.map((d) => d.student_id)
    ),
  ]);
  return done.flatMap((d) => {
    const p = who.get(d.student_id);
    const r = d.result!;
    if (!p) return [];
    const before = all
      .filter((x) => x.student_id === d.student_id && x.completed_at < d.completed_at)
      .map((x) => x.total);
    const missed = [r.reading, r.math].reduce((n, s) => n + s.scored - s.right, 0);
    return [
      to(
        p,
        `sitting:${d.id}`,
        say.examDone({
          first: first(p),
          exam: isPlacement(d.form) ? "the placement exam" : examName(d.form, true),
          score: r.total,
          reading: r.reading.score,
          math: r.math.score,
          best: before.length ? Math.max(...before) : null,
          mistakes: missed,
          url: links.student(missed ? "mistakes" : "progress"),
        })
      ),
    ];
  });
};

/** Every student who practiced in the last week. Read once a run, for the student's week and the parent's. */
export function practicedThisWeek({ db, now }: Run): Promise<Person[]> {
  const had = practiced.get(db);
  if (had?.at === now.getTime()) return had.who;
  const who = pages<{ student_id: string }>((from, to) =>
    db
      .from("quiz_runs")
      .select("student_id")
      .gte("completed_at", ago(now, 7 * DAY))
      .order("id")
      .range(from, to)
  )
    .then((runs) =>
      people(
        db,
        runs.map((r) => r.student_id),
        "clerk_id"
      )
    )
    .then((all) => [...all.values()]);
  practiced.set(db, { at: now.getTime(), who });
  return who;
}
const practiced = new WeakMap<object, { at: number; who: Promise<Person[]> }>();
export const sundayEvening = (now: Date, zone: string | null) =>
  isSunday(now, zone) && between(now, zone, 17, 21);

/** Whether anyone of ours has Sunday evening now, asked before all the week's practice is read. */
export async function sundaySomewhere({ db, now }: Run): Promise<boolean> {
  const here = ["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles"];
  if (here.some((z) => sundayEvening(now, z))) return true;
  const away = await pages<{ time_zone: string }>((from, to) =>
    db
      .from("users")
      .select("time_zone")
      .not("time_zone", "is", null)
      .not("time_zone", "in", `(${here.join(",")})`)
      .order("id")
      .range(from, to)
  );
  return [...new Set(away.map((u) => u.time_zone))].some((z) => sundayEvening(now, z));
}

export const week: LateReader = async (run) => {
  if (!(await sundaySomewhere(run))) return [];
  const due = (await practicedThisWeek(run)).filter(
    (p) => p.email && sundayEvening(run.now, p.time_zone)
  );
  return due.map((p) =>
    late(p, `sunday:${today(run.now, p.time_zone)}`, async () => {
      const w = await weekOf(run, p);
      return w.questions
        ? say.weekDone({ ...w, first: first(p), url: links.student("progress") })
        : null;
    })
  );
};

/** Of these students, the ones whose class has started and is not over: its homework takes the study plan's place
 *  (student/class-work.ts), so there is no plan to come back to. */
async function inStartedClass(db: Run["db"], ids: readonly string[], now: Date) {
  type Member = { user_id: string; cohort_id: string; cohort: { sat_date: string | null } | null };
  const day = today(now, null);
  const live: Member[] = [];
  for (const part of slices(ids, 100))
    live.push(
      ...(
        await rows<Member>(
          db
            .from("cohort_members")
            .select("user_id, cohort_id, cohort:cohorts!cohort_members_cohort_id_fkey (sat_date)")
            .in("user_id", part)
            .is("left_at", null)
        )
      ).filter((m) => !m.cohort?.sat_date || m.cohort.sat_date.slice(0, 10) >= day)
    );
  const started = new Set<string>();
  for (const part of slices([...new Set(live.map((m) => m.cohort_id))], 100))
    for (const s of await pages<{ cohort_id: string }>((from, to) =>
      db
        .from("sessions")
        .select("cohort_id")
        .in("cohort_id", part)
        .neq("status", "cancelled")
        .lte("scheduled_start", now.toISOString())
        .order("id")
        .range(from, to)
    ))
      started.add(s.cohort_id);
  return live.filter((m) => started.has(m.cohort_id)).map((m) => m.user_id);
}

/** The afternoon of the seventh day after their last visit, once for that visit. */
export const comeBack: Reader = async ({ db, now }) => {
  const day = addDayKey(today(now, null), -7);
  const there = await pages<{ user_id: string }>((from, to) =>
    db.from("study_plan_days").select("user_id").eq("day", day).order("user_id").range(from, to)
  );
  const quiet = new Set(there.map((v) => v.user_id));
  // at most seven days each, so a slice never passes the database's thousand rows
  for (const part of slices([...quiet], 100))
    for (const v of await rows<{ user_id: string }>(
      db.from("study_plan_days").select("user_id").in("user_id", part).gt("day", day)
    ))
      quiet.delete(v.user_id);
  for (const id of await inStartedClass(db, [...quiet], now)) quiet.delete(id);
  const who = await people(db, [...quiet]);
  const minutes = `${CHALLENGE_MINUTES} minutes`;
  return [...quiet].flatMap((id) => {
    const p = who.get(id);
    return p && between(now, p.time_zone, 16, 19)
      ? [
          to(
            p,
            `since:${day}`,
            say.comeBack({
              first: first(p),
              small: "the Challenge, 2 questions",
              minutes,
              url: links.student(),
            })
          ),
        ]
      : [];
  });
};

export const missedSession: Reader = async ({ db, now, since }) => {
  const missed = await pages<{
    id: string;
    student_id: string;
    tutor_id: string;
    scheduled_start: string;
  }>((from, to) =>
    db
      .from("bookings")
      .select("id, student_id, tutor_id, scheduled_start")
      .eq("status", "no_show")
      // a class's is missedClass (./sessions.ts), from the tutor's own marks
      .is("cohort_id", null)
      .gte("scheduled_start", later(since, ago(now, DAY)))
      .lte("scheduled_start", now.toISOString())
      .order("id")
      .range(from, to)
  );
  const who = await people(
    db,
    missed.flatMap((m) => [m.student_id, m.tutor_id])
  );
  return missed.flatMap((m) => {
    const p = who.get(m.student_id);
    if (!p) return [];
    const mail = say.missedSession({
      first: first(p),
      tutor: nameOf(who.get(m.tutor_id), "your tutor"),
      day: dayOf(m.scheduled_start, p.time_zone),
      today: today(new Date(m.scheduled_start), p.time_zone) === today(now, p.time_zone),
      url: links.student("chat"),
    });
    return [to(p, `booking:${m.id}`, mail)];
  });
};

/** Students whose SAT is `away` days from today where they are, inside these hours. A minus is after it. */
export async function satIn({ db, now }: Run, away: number, from: number, until: number) {
  const base = today(now, null);
  const dates = await pages<{ user_id: string; test_date: string }>((first, last) =>
    db
      .from("student_test_dates")
      .select("user_id, test_date")
      .is("removed_at", null)
      .gte("test_date", addDayKey(base, away - 1))
      .lte("test_date", addDayKey(base, away + 1))
      .order("user_id")
      .order("test_date")
      .range(first, last)
  );
  const who = await people(
    db,
    dates.map((d) => d.user_id)
  );
  return dates.flatMap((d) => {
    const p = who.get(d.user_id);
    if (!p || !between(now, p.time_zone, from, until)) return [];
    return daysBetween(dayStart(today(now, p.time_zone)), dayStart(d.test_date)) === away
      ? [{ p, date: d.test_date }]
      : [];
  });
}

export const satWeek: Reader = async (run) =>
  (await satIn(run, 7, 16, 19)).map(({ p, date }) =>
    to(
      p,
      `sat:${date}`,
      say.satWeek({ first: first(p), day: dayOf(date), url: links.student("mistakes") })
    )
  );
export const satEve: Reader = async (run) =>
  (await satIn(run, 1, 17, 20)).map(({ p, date }) =>
    to(p, `sat:${date}`, say.satEve({ first: first(p) }))
  );
export const satDone: Reader = async (run) =>
  (await satIn(run, 0, 15, 19)).map(({ p, date }) => {
    const out = SCORES_OUT[date];
    return to(p, `sat:${date}`, say.satDone({ first: first(p), out: out ? dayOf(out) : null }));
  });

/** Everyone whose SAT's scores come out today, from ten in the morning. */
export async function scoresToday(run: Run) {
  const tests = Object.entries(SCORES_OUT).filter(([, out]) => out === today(run.now, null));
  const all = [];
  for (const [date, out] of tests)
    all.push(
      ...(await satIn(run, -daysBetween(dayStart(date), dayStart(out)), 10, 18)).filter(
        (x) => x.date === date
      )
    );
  return all;
}
export const scoresOut: Reader = async (run) =>
  (await scoresToday(run)).map(({ p, date }) =>
    to(
      p,
      `sat:${date}`,
      say.scoresOut({
        first: first(p),
        url: `${appUrl()}${settingsHref("sat")}`,
      })
    )
  );

export const parentAsked: Reader = async ({ db, now, since }) => {
  const asked = await pages<{ id: string; student_user_id: string; claimed_by_user_id: string }>(
    (from, to) =>
      db
        .from("parent_invites")
        .select("id, student_user_id, claimed_by_user_id")
        .not("claimed_by_user_id", "is", null)
        .gte("claimed_at", since)
        .is("accepted_at", null)
        .is("declined_at", null)
        .is("revoked_at", null)
        .gt("expires_at", now.toISOString())
        .order("id")
        .range(from, to)
  );
  const who = await people(
    db,
    asked.flatMap((a) => [a.student_user_id, a.claimed_by_user_id])
  );
  return asked.flatMap((a) => {
    const p = who.get(a.student_user_id);
    const adult = who.get(a.claimed_by_user_id);
    return p && adult
      ? [
          to(
            p,
            `invite:${a.id}`,
            say.parentAsked({
              first: first(p),
              parent: nameOf(adult, adult.email ?? "Someone"),
              url: links.join(),
            })
          ),
        ]
      : [];
  });
};
