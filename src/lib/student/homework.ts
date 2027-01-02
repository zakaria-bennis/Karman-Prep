/*
 * Student homework: work a tutor or cohort assigns, grouped the way Canvas does it
 * (founder, 2026-11-07): Past due, Tonight, Tomorrow, This week, Later, and Done.
 *
 * Sources, all read on the server:
 *   - tutor_homework       (tutor-affiliate session): skill practice, Domain quiz, full-length test, mistake set.
 *                          Read when the table exists; before that merge it is simply empty.
 *   - catalog_assignments  a tutor's assigned 10-question practice set (done when a completed
 *                          catalog practice session points at it).
 *   - student_assignments  the Oct 27 time trials and full-length tests a tutor opens on the day
 *                          (states from ./unlocks: open, scheduled, locked, done).
 *   - cohort_homework      the cohort's posts. There is no completion record, so a post stays
 *                          open until it is due, shows in Past due for 3 days, then drops off.
 *
 * Time estimates count active time only (founder, 2026-11-07): each answer is capped at
 * 2 minutes so long pauses don't count, sets answered faster than 8 seconds a question are
 * ignored as rushed, and the student's pace is blended with everyone's until they have 30
 * answers of their own. Days are counted in Central time.
 */
import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CATALOG_SKILLS, SKILL_DOMAINS } from "@/data/curriculum/skill-catalog";
import { catalogSessionHref } from "@/lib/catalog-practice/student-entry";
import { hasClassSeat } from "@/lib/plans/class-seat";
import {
  SEAT_COLUMNS,
  inOpenSchool,
  listSchoolHomeworkForStudent,
  type SeatRow,
} from "@/lib/school/homework";
import { target72 } from "@/lib/school/skills72";
import { skill72 } from "@/lib/skills/ids72";
import { keptFor } from "@/lib/cache/kept";
import { createAdminClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/db/read-all";
import { twice } from "@/lib/db/twice";
import { assignedSetHref, practiceHref } from "./course";
import { finishedSets } from "@/lib/tutor-portal/finished-sets";
import { finishedAt, isSkill72Target, skill72Href } from "@/lib/tutor-portal/homework-done";
import {
  COHORT_LATE_DAYS,
  FULL_LENGTH,
  PAUSE_CAP_SECONDS,
  RUSHED_MEDIAN_SECONDS,
  activeSeconds,
  blendedPace,
  median,
  type HomeworkResult,
  type StudentHomeworkItem,
} from "./homework-model";
import { countFor, HOMEWORK_MISTAKES, MISTAKE_HOMEWORK } from "@/lib/play/mistake-homework";
import { SET_SIZE } from "@/lib/play/mastery";
import { countMistakes } from "@/lib/play/server/mistake-homework";
import { TRIAL_MODULE, type TrialSection } from "./time-trial";
import { assignmentState, type Assignment } from "./unlocks";

export * from "./homework-model";

const PRACTICE_SET_QUESTIONS = 10;
const DOMAIN_QUIZ_QUESTIONS = 12;
const DAY_MS = 86_400_000;

// ---------------------------------------------------------------- reading the database

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : null);

function db(): SupabaseClient {
  return createAdminClient() as unknown as SupabaseClient;
}

/** A table another session adds may not exist yet: treat that as no rows. */
function missingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /does not exist|Could not find the table/i.test(error.message ?? "")
  );
}

type Read = PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>;

async function rows(query: Read): Promise<Row[]> {
  const { data, error } = await query;
  if (error) {
    if (!missingTable(error)) console.error("[homework] read failed:", error.code ?? error.message);
    return [];
  }
  return (data ?? []) as Row[];
}

/** The middle time of everybody's newest answers, the same for every student: kept for ten minutes, since the
 *  read goes through the whole table. Null when it cannot be read. */
const everyonesPace = (client: SupabaseClient): Promise<number | null> =>
  keptFor(10 * 60_000, "homework-pace", async () => {
    const { data, error } = await client
      .from("catalog_practice_responses")
      .select("response_time_seconds")
      .order("answered_at", { ascending: false })
      .limit(2000);
    if (error) throw new Error(error.message);
    return median(
      ((data ?? []) as Row[])
        .map((r) => Math.min(PAUSE_CAP_SECONDS, Number(r.response_time_seconds) || 0))
        .filter((s) => s >= RUSHED_MEDIAN_SECONDS)
    );
  }).catch((error: unknown) => {
    console.error("[homework] read failed:", error instanceof Error ? error.message : error);
    return null;
  });

/** Rows that say who teaches a student or what was set for them: tried twice, and thrown when they cannot
 *  be read, for no rows would say that nobody does. A table that is not there yet has none. */
const sure = (query: () => Read): Promise<Row[]> =>
  twice(async () => {
    const { data, error } = await query();
    if (error && !missingTable(error)) throw new Error(error.message ?? error.code);
    return (data ?? []) as Row[];
  });

const skillLabel = (id: string | null) => CATALOG_SKILLS.find((s) => s.id === id)?.label ?? null;

/** A domain's homework is its Domain quiz, which opens over the page; a domain that is no longer there leads to
 *  the Library. */
function domainOpens(domainId: string | null): Pick<StudentHomeworkItem, "href" | "opens"> {
  const domain = SKILL_DOMAINS.find((d) => d.id === domainId);
  if (!domain) return { href: "/dashboard/student?page=library" };
  const section = SECTION_OF[domain.subject];
  return {
    href: null,
    opens: { kind: "domain", domainId: domain.id, name: `${domain.label} quiz`, section },
  };
}
/** A school's own questions on a skill: its set starts at once, as the same work given to a whole class does. */
function setOpens(target: string | null): Pick<StudentHomeworkItem, "href" | "opens"> | null {
  const skill = skill72(target72(target ?? "") ?? "");
  return skill
    ? {
        href: null,
        opens: { kind: "set", skillId: skill.id, name: skill.name, section: skill.section },
      }
    : null;
}
const SECTION_OF = { math: "Math", reading: "Reading and Writing" } as const;

interface SessionInfo {
  id: string;
  skillId: string;
  assignmentId: string | null;
  completedAt: string | null;
  answers: { correct: boolean; seconds: number }[];
}

function sessionResult(s: SessionInfo): HomeworkResult | null {
  if (s.answers.length === 0) return null;
  return {
    correct: s.answers.filter((a) => a.correct).length,
    total: s.answers.length,
    seconds: s.answers.reduce((n, a) => n + Math.min(PAUSE_CAP_SECONDS, a.seconds), 0),
    reviewHref: catalogSessionHref(s.skillId, s.id),
  };
}

export interface StudentHomework {
  items: StudentHomeworkItem[];
  /** Typical active seconds per question for this student. */
  paceSeconds: number;
  /** What was set for them could not all be read: some of it may be missing here. */
  failed: boolean;
}

/** Who teaches a student and what was set for them. */
export interface TaughtRows {
  /** The live cohort seats whose class is open to them (plans/class-seat.ts), tutors and school seats. */
  cohorts: readonly Row[];
  tutors: readonly Row[];
  seats: readonly SeatRow[];
  tutorWork: readonly Row[];
  catalogWork: readonly Row[];
  trials: readonly Row[];
  /** Some of it could not be read, on two tries: a student with nothing here may still be taught. */
  failed: boolean;
}

const TAUGHT = `cohort_members(cohort_id, joined_at, cohorts(tutor_user_id, sat_date)), tutor_assignments!tutor_assignments_student_user_id_fkey(id, tutor_user_id), school_seats!school_seats_student_user_id_fkey(${SEAT_COLUMNS}), tutor_homework!tutor_homework_student_user_id_fkey(id, assigned_by_user_id, kind, target_id, title, note, due_on, status, completed_at, created_at)`;

const classTutor = (member: Row) =>
  str((member.cohorts as { tutor_user_id?: unknown } | null)?.tutor_user_id) ?? "";

/** Those rows, found by the Clerk id, so a page load reads them beside the account and not after it, and
 *  once (speed round, 2026-12-27: they were eight reads in two waits). What cannot be read is none, and
 *  said so (`failed`). */
export const taughtRows = cache((clerkId: string) => readTaught(clerkId, false));

/** Those rows with everything a class ever set, though its seat has ended: what the guarantee counts
 *  (guarantee/facts.ts), whose claim comes after the program. */
export const everTaughtRows = (clerkId: string) => readTaught(clerkId, true);

async function readTaught(clerkId: string, ended: boolean): Promise<TaughtRows> {
  const client = db();
  let failed = false;
  const orNone = (query: () => Read) =>
    sure(query).catch((error: unknown) => {
      failed = true;
      console.error("[homework] read failed:", error instanceof Error ? error.message : error);
      return [] as Row[];
    });
  const [people, catalogWork, trials] = await Promise.all([
    orNone(() =>
      client
        .from("users")
        .select(TAUGHT)
        .eq("clerk_id", clerkId)
        .is("cohort_members.left_at", null)
        .is("tutor_assignments.ended_at", null)
        .is("school_seats.removed_at", null)
        .neq("tutor_homework.status", "cancelled")
        .limit(300, { referencedTable: "tutor_homework" })
        .limit(1)
    ),
    orNone(() =>
      client
        .from("catalog_assignments")
        .select("id, educator_clerk_id, catalog_skill_id, title, due_at, created_at")
        .eq("student_clerk_id", clerkId)
        .eq("status", "active")
        .limit(300)
    ),
    orNone(() =>
      client
        .from("student_assignments")
        .select("id, kind, section, title, scheduled_for, unlocked_at, completed_at, created_by")
        .eq("student_id", clerkId)
        .limit(300)
    ),
  ]);
  const held = (name: string) => (people[0]?.[name] ?? []) as Row[];
  const classes = held("cohort_members");
  const tutors = held("tutor_assignments");
  const open =
    ended ||
    !classes.length ||
    (await hasClassSeat(clerkId).catch((error: unknown) => {
      failed = true;
      console.error("[homework] read failed:", error instanceof Error ? error.message : error);
      return false;
    }));
  // work a class's tutor set goes with the class, unless they are the student's own tutor too
  const ofClass = new Set(open ? [] : classes.map(classTutor));
  for (const t of tutors) ofClass.delete(str(t.tutor_user_id) ?? "");
  return {
    cohorts: open ? classes : [],
    tutors,
    seats: (held("school_seats") as unknown as SeatRow[]).filter(inOpenSchool),
    tutorWork: held("tutor_homework").filter((w) => !ofClass.has(str(w.assigned_by_user_id) ?? "")),
    catalogWork,
    trials,
    failed,
  };
}

/** Reads of this page load, by what they ask: the tab badge's count and the Homework page ask for the same
 *  class work, trial runs and names. Outside a page's own render nothing is kept (React's cache()). */
const asked = cache(() => new Map<string, Promise<Row[]>>());
function once(name: string, ids: readonly string[], read: () => Promise<Row[]>): Promise<Row[]> {
  if (!ids.length) return Promise.resolve([]);
  const key = JSON.stringify([name, ...[...ids].sort()]);
  const held = asked().get(key) ?? read();
  asked().set(key, held);
  return held;
}

/**
 * Every piece of homework for one student. `withResults: false` skips the practice history
 * (results and pace) and who set it, for the tab badge.
 */
export async function loadStudentHomework(
  ids: { userId: string; clerkId: string },
  options: { withResults?: boolean; nowMs?: number; taught?: Promise<TaughtRows> } = {}
): Promise<StudentHomework> {
  const withResults = options.withResults ?? true;
  const nowMs = options.nowMs ?? Date.now();
  const client = db();

  const taught = await (options.taught ?? taughtRows(ids.clerkId));
  const { tutorWork: tutorRows, catalogWork: catalogRows, trials: trialRows } = taught;
  let failed = taught.failed;
  // a school student's teacher assignments; a school read failure never hides the rest
  const schoolRead = listSchoolHomeworkForStudent(ids, client, taught.seats).catch(
    (error: unknown) => {
      console.error(
        "[homework] school read failed:",
        error instanceof Error ? error.message : error
      );
      failed = true;
      return [];
    }
  );

  const cohortIds = taught.cohorts.map((r) => str(r.cohort_id)).filter((x): x is string => !!x);
  const catalogIds = catalogRows.map((r) => r.id as string);
  const trialIds = trialRows.map((r) => r.id as string);
  const [cohortRows, itemRows, runRows, sessionRows, everyone] = await Promise.all([
    once("cohort_homework", cohortIds, () =>
      sure(() =>
        client
          .from("cohort_homework")
          .select("id, title, body, due_at, created_by_user_id")
          .in("cohort_id", cohortIds)
          .or(
            `due_at.is.null,due_at.gte.${new Date(nowMs - COHORT_LATE_DAYS * DAY_MS).toISOString()}`
          )
          .limit(100)
      )
    ).catch((error: unknown) => {
      console.error("[homework] read failed:", error instanceof Error ? error.message : error);
      failed = true;
      return [] as Row[];
    }),
    catalogIds.length
      ? rows(
          client
            .from("catalog_assignment_items")
            .select("assignment_id")
            .in("assignment_id", catalogIds)
        )
      : Promise.resolve([]),
    once("time_trial_runs", trialIds, () =>
      rows(
        client
          .from("time_trial_runs")
          .select("assignment_id, questions, correct, elapsed_seconds, finished_at")
          .in("assignment_id", trialIds)
      )
    ),
    withResults || catalogIds.length
      ? rows(
          client
            .from("catalog_practice_sessions")
            .select("id, skill_id, assignment_id, completed_at")
            .eq("student_id", ids.clerkId)
            .order("started_at", { ascending: false })
            .limit(withResults ? 300 : 100)
        )
      : Promise.resolve([]),
    withResults ? everyonesPace(client) : null,
  ]);

  // Names of whoever assigned work; the tab badge only counts it. Asked beside the answers below.
  const userIds = new Set<string>();
  for (const r of tutorRows)
    if (str(r.assigned_by_user_id)) userIds.add(r.assigned_by_user_id as string);
  for (const r of cohortRows)
    if (str(r.created_by_user_id)) userIds.add(r.created_by_user_id as string);
  const clerkIds = new Set<string>();
  for (const r of catalogRows)
    if (str(r.educator_clerk_id)) clerkIds.add(r.educator_clerk_id as string);
  for (const r of trialRows) if (str(r.created_by)) clerkIds.add(r.created_by as string);
  const names = Promise.all([
    once("names", withResults ? [...userIds] : [], () =>
      rows(
        client
          .from("users")
          .select("id, first_name")
          .in("id", [...userIds])
      )
    ),
    once("names by clerk id", withResults ? [...clerkIds] : [], () =>
      rows(
        client
          .from("users")
          .select("clerk_id, first_name")
          .in("clerk_id", [...clerkIds])
      )
    ),
  ]);
  // awaited below, so a failure is met there
  names.catch(() => undefined);

  // Practice sessions, with answers when results are wanted.
  const sessions = new Map<string, SessionInfo>();
  for (const r of sessionRows) {
    sessions.set(r.id as string, {
      id: r.id as string,
      skillId: str(r.skill_id) ?? "",
      assignmentId: str(r.assignment_id),
      completedAt: str(r.completed_at),
      answers: [],
    });
  }
  if (withResults && sessions.size) {
    const all = [...sessions.keys()];
    for (let i = 0; i < all.length; i += 150) {
      // every answer, a page at a time: 150 sessions hold more than one read's 1,000 rows, and the
      // rest were cut off, so a homework's score left answers out (data audit, 2026-12-04)
      const answers = await readAll<Row>((from, to) =>
        client
          .from("catalog_practice_responses")
          .select("session_id, is_correct, response_time_seconds")
          .in("session_id", all.slice(i, i + 150))
          .order("id")
          .range(from, to)
      ).catch((e: unknown) => {
        console.error("[homework] read failed:", e instanceof Error ? e.message : e);
        return [] as Row[];
      });
      for (const a of answers) {
        sessions.get(a.session_id as string)?.answers.push({
          correct: a.is_correct === true,
          seconds: Number(a.response_time_seconds) || 0,
        });
      }
    }
  }
  const completed = [...sessions.values()].filter((s) => s.completedAt);

  const [byId, byClerk] = await names;
  const nameById = new Map(byId.map((r) => [r.id as string, str(r.first_name)]));
  const nameByClerk = new Map(byClerk.map((r) => [r.clerk_id as string, str(r.first_name)]));

  const items: StudentHomeworkItem[] = [];
  const schoolItems = await schoolRead;

  // Tutor homework on one of the skills is done once its skill set is finished (tutor portal, 2026-11-30).
  const sets72 = tutorRows.some((r) => isSkill72Target(str(r.target_id)))
    ? await finishedSets(client, [ids.clerkId])
    : [];
  // a mistake set asks what is still to fix, up to its most: counted only when one is open
  const mistakes =
    withResults && tutorRows.some((r) => r.kind === MISTAKE_HOMEWORK && r.status === "assigned")
      ? await countMistakes(ids.clerkId).catch((e: unknown) => {
          console.error("[homework] read failed:", e instanceof Error ? e.message : e);
          return null;
        })
      : null;
  for (const r of tutorRows) {
    const kind = str(r.kind);
    const target = str(r.target_id);
    const finished =
      r.status === "assigned"
        ? finishedAt(
            { kind: kind ?? "", target_id: target, created_at: str(r.created_at) ?? "" },
            sets72
          )
        : null;
    const done = r.status === "completed" || finished !== null;
    // A full-length test opens the exam list, which starts the next exam (src/app/learn/tests).
    let href: string | null = "/learn/tests";
    let opens: StudentHomeworkItem["opens"];
    let size: StudentHomeworkItem["size"] = {
      questions: FULL_LENGTH.questions,
      timedMinutes: FULL_LENGTH.minutes,
    };
    let result: HomeworkResult | null = null;
    if (kind === "skill_practice") {
      href = isSkill72Target(target)
        ? skill72Href(target)
        : target
          ? practiceHref(target)
          : "/dashboard/student?page=library";
      size = { questions: isSkill72Target(target) ? SET_SIZE : PRACTICE_SET_QUESTIONS };
      if (done) {
        const from = str(r.created_at) ?? "";
        const until = str(r.completed_at) ?? "";
        const match = completed
          .filter((s) => s.skillId === target && (s.completedAt ?? "") >= from)
          .sort((a, b) => {
            const da = Math.abs(Date.parse(a.completedAt ?? "") - Date.parse(until));
            const dbb = Math.abs(Date.parse(b.completedAt ?? "") - Date.parse(until));
            return da - dbb;
          })[0];
        result = match ? sessionResult(match) : null;
      }
    } else if (kind === "domain_quiz") {
      ({ href, opens } = domainOpens(target));
      size = { questions: DOMAIN_QUIZ_QUESTIONS };
    } else if (kind === MISTAKE_HOMEWORK) {
      href = "/dashboard/student";
      const n = mistakes && !done ? Math.min(HOMEWORK_MISTAKES, countFor(mistakes, target)) : 0;
      size = n ? { questions: n } : null;
    }
    items.push({
      key: `tutor:${r.id as string}`,
      source: "tutor",
      title: str(r.title) ?? (skillLabel(target) ? `Practice: ${skillLabel(target)}` : "Homework"),
      size,
      dueOn: str(r.due_on),
      dueAt: null,
      state: done ? "done" : "open",
      href,
      note: str(r.note),
      from: nameById.get(r.assigned_by_user_id as string) ?? null,
      completedAt: str(r.completed_at) ?? finished,
      result,
      ...(kind === MISTAKE_HOMEWORK ? { mistakes: r.id as string } : {}),
      ...(opens && !done ? { opens } : {}),
    });
  }

  for (const s of schoolItems) {
    const done = s.status === "completed";
    items.push({
      key: `school:${s.id}`,
      source: "school",
      title: s.title,
      size:
        s.kind === "full_length_test"
          ? { questions: FULL_LENGTH.questions, timedMinutes: FULL_LENGTH.minutes }
          : { questions: s.questions },
      dueOn: s.dueOn,
      dueAt: null,
      state: done ? "done" : "open",
      ...(s.shared
        ? {
            href: s.href,
            classWork: {
              id: s.id,
              ...(s.kind === "skill_practice" && s.targetId
                ? { skillId: target72(s.targetId) ?? undefined }
                : {}),
            },
          }
        : s.kind === "domain_quiz" && !done
          ? domainOpens(s.targetId)
          : ((s.kind === "skill_practice" && !done ? setOpens(s.targetId) : null) ?? {
              href: s.href,
            })),
      note: null,
      from: s.className,
      completedAt: s.completedAt,
      result: null,
    });
  }

  const itemCounts = new Map<string, number>();
  for (const r of itemRows) {
    const id = r.assignment_id as string;
    itemCounts.set(id, (itemCounts.get(id) ?? 0) + 1);
  }
  for (const r of catalogRows) {
    const id = r.id as string;
    const skill = str(r.catalog_skill_id) ?? "";
    const finished = completed
      .filter((s) => s.assignmentId === id)
      .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""))[0];
    items.push({
      key: `catalog:${id}`,
      source: "catalog",
      title:
        str(r.title) ?? (skillLabel(skill) ? `Practice: ${skillLabel(skill)}` : "Practice set"),
      size: { questions: itemCounts.get(id) || PRACTICE_SET_QUESTIONS },
      dueOn: null,
      dueAt: str(r.due_at),
      state: finished ? "done" : "open",
      href: assignedSetHref(skill, id),
      note: null,
      from: nameByClerk.get(r.educator_clerk_id as string) ?? null,
      completedAt: finished?.completedAt ?? null,
      result: finished ? sessionResult(finished) : null,
    });
  }

  const lastRun = new Map<string, Row>();
  for (const r of runRows) {
    const id = r.assignment_id as string;
    const prev = lastRun.get(id);
    if (!prev || String(r.finished_at) > String(prev.finished_at)) lastRun.set(id, r);
  }
  for (const r of trialRows) {
    const a: Assignment = {
      id: r.id as string,
      kind: r.kind === "full_length" ? "full_length" : "time_trial",
      section: r.section === "reading" || r.section === "math" ? (r.section as TrialSection) : null,
      title: str(r.title) ?? "",
      scheduledFor: str(r.scheduled_for) ?? "",
      unlockedAt: str(r.unlocked_at),
      completedAt: str(r.completed_at),
      tutor: nameByClerk.get(r.created_by as string) ?? "",
    };
    const state = assignmentState(a, nowMs);
    const run = lastRun.get(a.id);
    const trialModule = a.section ? TRIAL_MODULE[a.section] : null;
    items.push({
      key: `trial:${a.id}`,
      source: "trial",
      title: a.title || (a.kind === "full_length" ? "Full-length test" : "Time trial"),
      size:
        a.kind === "full_length"
          ? { questions: FULL_LENGTH.questions, timedMinutes: FULL_LENGTH.minutes }
          : trialModule
            ? {
                questions: trialModule.questions,
                timedMinutes: Math.round(trialModule.seconds / 60),
              }
            : null,
      dueOn: a.scheduledFor || null,
      dueAt: null,
      state,
      // An open time trial starts its section's next round over the page; a full-length test from the Library.
      ...(state === "open" && a.kind === "time_trial" && a.section
        ? { href: null, opens: { kind: "trial" as const, section: SECTION_OF[a.section] } }
        : { href: state === "open" ? "/dashboard/student?page=library#practice" : null }),
      note: null,
      from: a.tutor || null,
      completedAt: a.completedAt,
      result: run
        ? {
            correct: Number(run.correct) || 0,
            total: Number(run.questions) || 0,
            seconds: Number(run.elapsed_seconds) || null,
            reviewHref: null,
          }
        : null,
    });
  }

  for (const r of cohortRows) {
    items.push({
      key: `cohort:${r.id as string}`,
      source: "cohort",
      title: str(r.title) ?? "Cohort homework",
      size: null,
      dueOn: null,
      dueAt: str(r.due_at),
      state: "open",
      href: null,
      note: str(r.body),
      from: nameById.get(r.created_by_user_id as string) ?? null,
      completedAt: null,
      result: null,
    });
  }

  const own = activeSeconds(
    [...sessions.values()].flatMap((s) =>
      s.answers.map((a) => ({ sessionId: s.id, seconds: a.seconds }))
    )
  );
  return { items, paceSeconds: blendedPace(own, everyone), failed };
}

/** Open homework (not done, not waiting on the tutor), for the tab badge. */
export async function countOpenHomework(
  ids: { userId: string; clerkId: string },
  taught?: Promise<TaughtRows>
): Promise<number> {
  try {
    const { items } = await loadStudentHomework(ids, { withResults: false, taught });
    return items.filter((i) => i.state === "open").length;
  } catch (error) {
    console.error("[homework] count failed:", error instanceof Error ? error.message : error);
    return 0;
  }
}
