// Homework chosen for the students who have none (the tutor's Homework page), and giving it. Server only.
//   What is chosen comes from two places and nothing else: what the transcript of the student's last session with
//   this tutor says was taught, and the study plan. A student with neither is offered nothing.
//   Giving it is safe to press twice, or from two tabs at once: every row's id is made from the student's homework
//   as it stood, so a second press either sees the first one's rows or makes the same ids, which the table refuses.
//   A student is given all of theirs or none of it, and one that fails leaves the others alone.
import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { currentSkillId, SKILLS72, skill72 } from "@/lib/skills/ids72";
import { dayKey } from "@/lib/student/streak";
import { sundayOf, type Focus } from "@/lib/study-plan/engine";
import { createAdminClient } from "@/lib/supabase/server";
import { assignable, type TutorCaller } from "./access";
import { finishedSets } from "./finished-sets";
import { homeworkFrom } from "./findings";
import { loadFindings } from "./findings-server";
import { finishedAt } from "./homework-done";
import { chooseOffer, hasHomework, OFFER_MAX, type OfferSkill } from "./homework-list";
import { homeworkOff } from "./homework-off";
import { allPages, chunks, dayIn, needed } from "./paged";
import { skillsNamed } from "./status";

const db = () => createAdminClient() as unknown as SupabaseClient;
const DAY = 86_400_000;
/** A session longer ago than this is no longer what they are on. */
const TAUGHT_DAYS = 14;

const idOf = new Map(SKILLS72.map((s) => [s.name, s.id]));
const named = (body: string) => skillsNamed(body).map((name) => idOf.get(name)!);

type Person = { id: string; clerk_id: string };
/** What the last session taught, and when it was. */
type Taught = { skills: string[]; at: string };

/** An outside tutor's own sessions: the transcript kept with each. */
async function taughtOwn(
  tutorId: string,
  people: readonly Person[],
  nowMs: number
): Promise<Map<string, Taught>> {
  const rows = await needed<{ student_user_id: string; starts_at: string; transcript: string }>(
    () =>
      db()
        .from("tutor_own_sessions")
        .select("student_user_id, starts_at, transcript")
        .eq("tutor_user_id", tutorId)
        .in(
          "student_user_id",
          people.map((p) => p.id)
        )
        .is("canceled_at", null)
        .is("no_show_at", null)
        .not("transcript", "is", null)
        .gte("starts_at", new Date(nowMs - TAUGHT_DAYS * DAY).toISOString())
        .lte("starts_at", new Date(nowMs).toISOString())
        .order("starts_at", { ascending: false })
  );
  const out = new Map<string, Taught>();
  for (const r of rows)
    if (!out.has(r.student_user_id))
      out.set(r.student_user_id, { skills: named(r.transcript), at: r.starts_at });
  return out;
}

/** A Karman tutor's: a Private session's transcript, or the class's. What was read in it for this student
 *  (student-memory) comes before the skills it names; whoever missed the class was not taught in it. */
async function taughtHere(
  tutorId: string,
  people: readonly Person[],
  nowMs: number
): Promise<Map<string, Taught>> {
  const d = db();
  const ids = people.map((p) => p.id);
  const members = await needed<{ user_id: string; cohort_id: string }>(() =>
    d.from("cohort_members").select("user_id, cohort_id").in("user_id", ids).is("left_at", null)
  );
  const classes = [...new Set(members.map((m) => m.cohort_id))];
  type Kept = {
    id: string;
    body: string;
    student_user_id: string | null;
    cohort_id: string | null;
    session_id: string | null;
    created_at: string;
  };
  const kept = await needed<Kept>(() =>
    d
      .from("session_transcripts")
      .select("id, body, student_user_id, cohort_id, session_id, created_at")
      .eq("tutor_user_id", tutorId)
      .or(
        [
          `student_user_id.in.(${ids.join(",")})`,
          ...(classes.length ? [`cohort_id.in.(${classes.join(",")})`] : []),
        ].join(",")
      )
      .gte("created_at", new Date(nowMs - TAUGHT_DAYS * DAY).toISOString())
      .order("created_at", { ascending: false })
      .limit(200)
  );
  if (!kept.length) return new Map();
  const sessions = kept.flatMap((k) => k.session_id ?? []);
  const [notes, marks] = await Promise.all([
    needed<{ student_user_id: string; skill_id: string; seen_in: string[] | null }>(() =>
      d
        .from("student_notes")
        .select("student_user_id, skill_id, seen_in")
        .in("student_user_id", ids)
        .eq("kind", "taught")
    ),
    sessions.length
      ? needed<{ session_id: string; student_user_id: string }>(() =>
          d
            .from("class_attendance")
            .select("session_id, student_user_id")
            .in("session_id", sessions)
            .eq("present", false)
        )
      : [],
  ]);
  const out = new Map<string, Taught>();
  for (const id of ids) {
    const mine = members.filter((m) => m.user_id === id).map((m) => m.cohort_id);
    const last = kept.find(
      (k) =>
        k.student_user_id === id ||
        (k.cohort_id !== null &&
          mine.includes(k.cohort_id) &&
          !marks.some((m) => m.session_id === k.session_id && m.student_user_id === id))
    );
    if (!last) continue;
    const heard = notes
      .filter((n) => n.student_user_id === id && n.seen_in?.includes(last.id))
      .map((n) => currentSkillId(n.skill_id));
    out.set(id, { skills: heard.length ? heard : named(last.body), at: last.created_at });
  }
  return out;
}

/** The skills chosen for each of these students, by Clerk id: none when there is nothing to choose from, and null
 *  when it could not be read. */
export async function loadOffers(
  caller: Pick<TutorCaller, "userId" | "kind">,
  clerkIds: readonly string[],
  nowMs = Date.now()
): Promise<Record<string, OfferSkill[] | null>> {
  if (!clerkIds.length) return {};
  const d = db();
  const people = await needed<Person>(() =>
    d
      .from("users")
      .select("id, clerk_id")
      .in("clerk_id", [...clerkIds])
  );
  if (!people.length) return {};
  const [findings, plans, taught, sets] = await Promise.all([
    Promise.all(people.map((p) => loadFindings(p.clerk_id, nowMs))),
    needed<{ user_id: string; focus: Focus | null }>(() =>
      d
        .from("study_plans")
        .select("user_id, focus")
        .in(
          "user_id",
          people.map((p) => p.id)
        )
    ).catch(() => []),
    (caller.kind === "affiliate" ? taughtOwn : taughtHere)(caller.userId, people, nowMs).catch(
      (e: unknown) => {
        console.error("[tutor homework] what was taught could not be read:", e);
        return null;
      }
    ),
    finishedSets(d, clerkIds),
  ]);
  const week = sundayOf(dayKey(nowMs));
  return Object.fromEntries(
    people.map((p, i) => {
      const read = findings[i];
      const last = taught?.get(p.id);
      // practiced since that session: they have done it
      const since = (last?.skills ?? []).filter(
        (id) =>
          !finishedAt(
            { kind: "skill_practice", target_id: id, created_at: last!.at },
            sets.filter((r) => r.student_id === p.clerk_id)
          )
      );
      // the plan the student keeps, this week's skills; else the same reading of their work that makes one
      const focus = plans.find((x) => x.user_id === p.id)?.focus;
      const own = focus?.week === week ? focus.skills.map(currentSkillId) : [];
      const costly = read ? homeworkFrom(read, [], OFFER_MAX).map((x) => x.id) : [];
      const plan = [...new Set([...own, ...costly])];
      const skills = chooseOffer({ taught: since, plan });
      return [p.clerk_id, skills.length || (read && taught) ? skills : null];
    })
  );
}

export type OfferLeft = "roster" | "has" | "failed";
export interface OffersGiven {
  /** Clerk ids given theirs by this press. */
  given: string[];
  left: { clerkId: string; why: OfferLeft }[];
}
export interface Offer {
  clerkId: string;
  sets: { skillId: string; dueOn: string }[];
}

/** The id of a student's nth new row, from every row they have ever had: the same for two presses that saw the
 *  same homework, and never one used before. */
function rowId(studentId: string, had: readonly string[], n: number): string {
  const hex = createHash("sha256")
    .update(["offer", studentId, ...[...had].sort(), n].join("|"))
    .digest("hex");
  const variant = ((parseInt(hex[16], 16) & 3) | 8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const TAKEN = "23505";

/** Gives each student what was chosen for them. Null when who they are could not be read: nothing was given. */
export async function giveOffers(
  caller: TutorCaller,
  offers: readonly Offer[],
  nowMs = Date.now()
): Promise<OffersGiven | null> {
  const d = db();
  const by = new Map(offers.map((o) => [o.clerkId, o]));
  const asked = [...by.keys()];
  type Had = {
    id: string;
    student_user_id: string;
    kind: string;
    target_id: string | null;
    due_on: string | null;
    status: string;
    created_at: string;
  };
  let people: (Person & { time_zone: string | null })[];
  let had: Had[];
  let sets: Awaited<ReturnType<typeof finishedSets>>;
  try {
    const mine = await assignable(caller, asked);
    if (!mine.length)
      return { given: [], left: asked.map((clerkId) => ({ clerkId, why: "roster" })) };
    people = await needed(() =>
      d.from("users").select("id, clerk_id, time_zone").in("clerk_id", mine)
    );
    if (caller.kind === "staff") {
      const members = await needed<{ user_id: string; cohort: { status: string } | null }>(() =>
        d
          .from("cohort_members")
          .select("user_id, cohort:cohorts!cohort_members_cohort_id_fkey(status)")
          .in(
            "user_id",
            people.map((p) => p.id)
          )
          .is("left_at", null)
      );
      const off = await homeworkOff(
        people.map((p) => {
          const seats = members.filter((m) => m.user_id === p.id);
          return {
            clerkId: p.clerk_id,
            track: seats.length ? "cohort" : "private",
            over: seats.length > 0 && seats.every((m) => m.cohort?.status === "completed"),
          };
        })
      );
      people = people.filter((p) => !off.has(p.clerk_id));
    }
    // every row they ever had, the ones taken back too, in one read: what the ids are made from
    had = people.length
      ? await allPages<Had>(
          (from, to) =>
            d
              .from("tutor_homework")
              .select("id, student_user_id, kind, target_id, due_on, status, created_at")
              .in(
                "student_user_id",
                people.map((p) => p.id)
              )
              .order("id")
              .range(from, to),
          { strict: true }
        )
      : [];
    sets = had.length
      ? await finishedSets(
          d,
          people.map((p) => p.clerk_id)
        )
      : [];
  } catch (e) {
    console.error("[tutor homework] nothing was given:", e);
    return null;
  }

  const found = new Set(people.map((p) => p.clerk_id));
  const out: OffersGiven = {
    given: [],
    left: asked.filter((id) => !found.has(id)).map((clerkId) => ({ clerkId, why: "roster" })),
  };
  const give = async (p: (typeof people)[number]): Promise<OfferLeft | null> => {
    const mine = had.filter((h) => h.student_user_id === p.id);
    const today = dayIn(p.time_zone || caller.zone, nowMs);
    const runs = sets.filter((r) => r.student_id === p.clerk_id);
    const now = mine
      .filter((h) => h.status !== "cancelled")
      .map((h) => ({ dueOn: h.due_on, done: h.status === "completed" || !!finishedAt(h, runs) }));
    if (hasHomework(now, today)) return "has";
    const old = mine.map((h) => h.id);
    const rows = by.get(p.clerk_id)!.sets.map((set, n) => ({
      id: rowId(p.id, old, n),
      student_user_id: p.id,
      assigned_by_user_id: caller.userId,
      kind: "skill_practice",
      target_id: set.skillId,
      title: skill72(set.skillId)!.name,
      note: null,
      // a page left open past midnight: never due on a day that is over
      due_on: set.dueOn < today ? today : set.dueOn,
      status: "assigned",
    }));
    const save = async () => {
      try {
        const { error } = await d.from("tutor_homework").insert(rows);
        return error ? error.code || "lost" : null;
      } catch {
        return "lost";
      }
    };
    const first = await save();
    if (!first) return null;
    if (first === TAKEN) return "has";
    const second = await save();
    // the first try went in after all and only its answer was lost
    if (!second || second === TAKEN) return null;
    console.error("[tutor homework] one student's was not saved:", second);
    return "failed";
  };
  // ten at a time
  for (const some of chunks(people, 10)) {
    const done = await Promise.all(some.map(give));
    some.forEach((p, i) => {
      const why = done[i];
      if (why) out.left.push({ clerkId: p.clerk_id, why });
      else out.given.push(p.clerk_id);
    });
  }
  return out;
}
