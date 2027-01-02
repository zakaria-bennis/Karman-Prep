import "server-only";
/* Who hears that who they work with changed: a Private student's tutor, a tutor's list, a paused chat. */
import { tutorOf } from "@/lib/chat/extras";
import { stillTeaches } from "@/lib/supabase/queries/chat";
import { closedClassSeats } from "@/lib/plans/class-seat";
import { getPlan } from "@/lib/plans/resolve";
import { affiliateRanAt } from "@/lib/tutor-affiliate/rules";
import { tutorPlanStoppedAt } from "@/lib/tutor-affiliate/stopped";
import {
  classJoined as joinedClass,
  chatPaused,
  requestDeclined,
  seatEnded,
  studentLeft,
  tutorGiven,
} from "../people-news";
import {
  links,
  nameOf,
  pages,
  parentsOf,
  people,
  rowsOf,
  type Due,
  type DueLater,
  type LateReader,
  type Person,
  type Reader,
  type Run,
  typedNames,
} from "./kit";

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

type Given = {
  id: string;
  tutor_user_id: string;
  student_user_id: string;
  started_at: string;
  ended_at: string | null;
};
const GIVEN = "id, tutor_user_id, student_user_id, started_at, ended_at";

/** Private students given a tutor lately, with the tutor before. */
async function given({ db, since }: Run) {
  const now = await pages<Given>((from, to) =>
    db
      .from("tutor_assignments")
      .select(GIVEN)
      .gte("started_at", since)
      .is("ended_at", null)
      .order("id")
      .range(from, to)
  );
  if (!now.length) return { now, before: [] as Given[], who: new Map<string, Person>() };
  const before = await rowsOf<Given>(
    now.map((g) => g.student_user_id),
    (part, from, to) =>
      db
        .from("tutor_assignments")
        .select(GIVEN)
        .in("student_user_id", part)
        .not("ended_at", "is", null)
        .order("ended_at", { ascending: false })
        .order("id")
        .range(from, to)
  );
  const who = await people(
    db,
    [...now, ...before].flatMap((g) => [g.tutor_user_id, g.student_user_id])
  );
  return { now, before, who };
}

const lastOf = (g: Given, before: readonly Given[]) =>
  before.find((b) => b.student_user_id === g.student_user_id);

export const studentTutor: Reader = async (run) => {
  const { now, before, who } = await given(run);
  return now.flatMap((g) => {
    const [s, t] = [who.get(g.student_user_id), who.get(g.tutor_user_id)];
    if (!s || !t) return [];
    const was = lastOf(g, before);
    const mail = tutorGiven({
      student: null,
      tutor: nameOf(t, "Your tutor"),
      was:
        was && was.tutor_user_id !== t.id
          ? nameOf(who.get(was.tutor_user_id), "the last one")
          : null,
      url: links.student("schedule"),
    });
    return [to(s, `assigned:${g.id}`, mail)];
  });
};

export const parentTutor: Reader = async (run) => {
  const { now, before, who } = await given(run);
  const families = await parentsOf(
    run.db,
    now.map((g) => g.student_user_id)
  );
  return now.flatMap((g) => {
    const [s, t] = [who.get(g.student_user_id), who.get(g.tutor_user_id)];
    if (!s || !t) return [];
    const was = lastOf(g, before);
    return (families.get(s.id) ?? []).map((p) =>
      to(
        p,
        `assigned:${g.id}`,
        tutorGiven({
          student: nameOf(s, p.calls),
          tutor: nameOf(t, "their tutor"),
          was:
            was && was.tutor_user_id !== t.id
              ? nameOf(who.get(was.tutor_user_id), "the last one")
              : null,
          url: links.parent(s.id, "schedule"),
        })
      )
    );
  });
};

/** The tutor of a class a student was placed in, once for each time they are placed. One whose seat is closed
 *  (refunded or not paid) is not in it. */
export const classJoined: Reader = async (run) => {
  const placed = await pages<{
    user_id: string;
    joined_at: string;
    cohort: {
      id: string;
      name: string;
      tutor_user_id: string | null;
      archived_at: string | null;
    } | null;
  }>((from, to) =>
    run.db
      .from("cohort_members")
      .select(
        "user_id, joined_at, cohort:cohorts!cohort_members_cohort_id_fkey (id, name, tutor_user_id, archived_at)"
      )
      .gte("joined_at", run.since)
      .is("left_at", null)
      .order("cohort_id")
      .order("user_id")
      .range(from, to)
  );
  const open = placed.filter((m) => m.cohort?.tutor_user_id && !m.cohort.archived_at);
  const them = await people(
    run.db,
    open.flatMap((m) => [m.user_id, m.cohort!.tutor_user_id!])
  );
  const closed = await closedClassSeats(open.flatMap((m) => them.get(m.user_id)?.clerk_id ?? []));
  return open.flatMap((m) => {
    const [s, t] = [them.get(m.user_id), them.get(m.cohort!.tutor_user_id!)];
    if (!s || !t || closed.has(s.clerk_id)) return [];
    const mail = joinedClass({
      student: nameOf(s, "A student"),
      className: m.cohort!.name,
      url: links.tutor(`?student=${encodeURIComponent(s.clerk_id)}`),
    });
    return [to(t, `joined:${m.cohort!.id}:${m.user_id}:${m.joined_at}`, mail)];
  });
};

/** The tutor a student was taken from: a Private student who has another now, or one who left their class. A refund
 *  has its own email ("tutor/student-refunded"), and ends neither. */
export const tutorLost: Reader = async (run) => {
  const { now, before, who } = await given(run);
  const out: Due[] = [];
  for (const g of now) {
    const was = lastOf(g, before);
    const old = was && was.tutor_user_id !== g.tutor_user_id && who.get(was.tutor_user_id);
    const s = who.get(g.student_user_id);
    if (!was || !old || !s || was.ended_at! < run.since) continue;
    out.push(
      to(
        old,
        `unassigned:${was.id}`,
        studentLeft({ student: nameOf(s, "Your student"), className: null, url: links.tutor() })
      )
    );
  }
  const left = await pages<{
    user_id: string;
    left_at: string;
    cohort: {
      id: string;
      name: string;
      tutor_user_id: string | null;
      archived_at: string | null;
    } | null;
  }>((from, to) =>
    run.db
      .from("cohort_members")
      .select(
        "user_id, left_at, cohort:cohorts!cohort_members_cohort_id_fkey (id, name, tutor_user_id, archived_at)"
      )
      .gte("left_at", run.since)
      .order("cohort_id")
      .order("user_id")
      .range(from, to)
  );
  // a class that closed empties itself, and its tutor heard that already (classes/tell-tutor.ts)
  const open = left.filter((l) => l.cohort?.tutor_user_id && !l.cohort.archived_at);
  const them = await people(
    run.db,
    open.flatMap((l) => [l.user_id, l.cohort!.tutor_user_id!])
  );
  for (const l of open) {
    const [s, t] = [them.get(l.user_id), them.get(l.cohort!.tutor_user_id!)];
    if (!s || !t) continue;
    // moved to another class of the same tutor's, or now theirs in Private: still their student
    if ((await tutorOf(s.id, { strict: true }))?.tutorUuid === t.id) continue;
    const mail = studentLeft({
      student: nameOf(s, "A student"),
      className: l.cohort!.name,
      url: links.tutor(),
    });
    out.push(to(t, `left:${l.cohort!.id}:${l.user_id}:${l.left_at}`, mail));
  }
  return out;
};

/** Whether what gave these students Pro still did when they were taken off: a tutor's plan that ran, a school's
 *  time that was not over. One already on Free loses nothing. */
async function givenPro(db: Run["db"], tutors: readonly string[], students: readonly string[]) {
  const [plans, grants] = await Promise.all([
    rowsOf<{
      user_id: string;
      stripe_subscription_id: string;
      status: string;
      current_period_end: string | null;
      created_at: string | null;
      trial_end: string | null;
      canceled_at: string | null;
    }>(tutors, (part, from, to) =>
      db
        .from("subscriptions")
        .select(
          "user_id, stripe_subscription_id, status, current_period_end, created_at, trial_end, canceled_at"
        )
        .eq("plan_id", "tutor-affiliate")
        .in("user_id", part)
        .order("id")
        .range(from, to)
    ),
    rowsOf<{ user_id: string; source_ref: string; expires_at: string | null }>(
      students,
      (part, from, to) =>
        db
          .from("plan_grants")
          .select("user_id, source_ref, expires_at")
          .eq("source", "school")
          .in("user_id", part)
          .order("id")
          .range(from, to)
    ),
  ]);
  const paid = await Promise.all(
    plans.map(async (s) => ({
      ...s,
      stopped_at: await tutorPlanStoppedAt({
        id: s.stripe_subscription_id,
        status: s.status,
        createdAt: s.created_at,
        trialEnd: s.trial_end,
      }),
    }))
  );
  return {
    tutor: (tutor: string | undefined, at: string) =>
      paid.some(
        (s) =>
          s.user_id === tutor &&
          affiliateRanAt(
            {
              status: s.status,
              currentPeriodEnd: s.current_period_end,
              createdAt: s.created_at,
              trialEnd: s.trial_end,
              canceledAt: s.canceled_at,
              stoppedAt: s.stopped_at,
            },
            at
          )
      ),
    school: (student: string | undefined, school: string, at: string) =>
      grants.some(
        (g) =>
          g.user_id === student &&
          g.source_ref === school &&
          (!g.expires_at || Date.parse(g.expires_at) > Date.parse(at))
      ),
  };
}

/** A student whose tutor or school took them off, with nothing of their own to go on with. */
export const seatEnds: LateReader = async ({ db, since }) => {
  const [codes, seats] = await Promise.all([
    pages<{
      id: string;
      student_user_id: string;
      removed_at: string;
      group: { tutor_user_id: string } | null;
    }>((from, to) =>
      db
        .from("tutor_affiliate_redemptions")
        .select("id, student_user_id, removed_at, group:tutor_affiliates (tutor_user_id)")
        .gte("removed_at", since)
        // one who left by themselves knows
        .neq("removed_by", "student")
        .order("id")
        .range(from, to)
    ),
    pages<{
      id: string;
      student_user_id: string;
      removed_by_user_id: string | null;
      removed_at: string;
      school_id: string;
      class: { archived_at: string | null } | null;
      school: { name: string } | null;
    }>((from, to) =>
      db
        .from("school_seats")
        .select(
          "id, student_user_id, removed_by_user_id, removed_at, school_id, class:school_classes!school_seats_class_id_fkey (archived_at), school:schools (name)"
        )
        .gte("removed_at", since)
        .order("id")
        .range(from, to)
    ),
  ]);
  const who = await people(db, [
    ...codes.flatMap((c) => [c.student_user_id, c.group?.tutor_user_id ?? c.student_user_id]),
    ...seats.map((s) => s.student_user_id),
  ]);
  const clerk = (id: string | undefined) => who.get(id ?? "")?.clerk_id;
  const had = await givenPro(
    db,
    codes.flatMap((c) => clerk(c.group?.tutor_user_id) ?? []),
    seats.flatMap((s) => clerk(s.student_user_id) ?? [])
  );
  const gone = [
    ...codes.map((c) => ({
      about: `code:${c.id}`,
      student: who.get(c.student_user_id),
      by: nameOf(who.get(c.group?.tutor_user_id ?? ""), "Your tutor"),
      school: false,
      closed: false,
      pro: had.tutor(clerk(c.group?.tutor_user_id), c.removed_at),
    })),
    // one who left by themselves, or took another class's code, knows
    ...seats
      .filter((s) => s.removed_by_user_id !== s.student_user_id)
      .map((s) => ({
        about: `seat:${s.id}`,
        student: who.get(s.student_user_id),
        by: s.school?.name ?? "Your school",
        school: true,
        closed: !!s.class?.archived_at,
        pro: had.school(clerk(s.student_user_id), s.school_id, s.removed_at),
      })),
  ];
  return gone.flatMap(({ about, student, by, school, closed, pro }) =>
    student && pro
      ? [
          late(student, about, async () =>
            // one with a plan of their own, or moved to another class, lost nothing
            (await getPlan(student.clerk_id)).planId === "free"
              ? seatEnded({ by, school, closed, url: links.student() })
              : null
          ),
        ]
      : []
  );
};

/** A parent whose request a student said no to: the link they sent, by the name they gave it, or the one that waited in
 *  the student's Settings. Not once they are connected after all: "You can't see their practice" came with "Leo said
 *  yes". The link's name goes as they connect (closeRequestsFor). */
export const declined: Reader = async ({ db, since }) => {
  const [links_, asked] = await Promise.all([
    pages<{ id: string; parent_user_id: string; student_label: string }>((from, to) =>
      db
        .from("student_invites")
        .select("id, parent_user_id, student_label")
        .gte("declined_at", since)
        .not("student_label", "is", null)
        .order("id")
        .range(from, to)
    ),
    pages<{ id: string; student_user_id: string; claimed_by_user_id: string | null }>((from, to) =>
      db
        .from("parent_invites")
        .select("id, student_user_id, claimed_by_user_id")
        .gte("declined_at", since)
        .not("claimed_by_user_id", "is", null)
        .order("id")
        .range(from, to)
    ),
  ]);
  const who = await people(db, [
    ...links_.map((l) => l.parent_user_id),
    ...asked.flatMap((a) => [a.student_user_id, a.claimed_by_user_id!]),
  ]);
  const typed = await typedNames(
    db,
    asked.map((a) => ({
      parent_user_id: a.claimed_by_user_id!,
      student_user_id: a.student_user_id,
    })),
    who
  );
  const pair = (parent: string | null, student: string) => `${parent} ${student}`;
  const now = new Set(
    (
      await rowsOf<{ parent_user_id: string; student_user_id: string }>(
        asked.map((a) => a.student_user_id),
        (part, from, to) =>
          db
            .from("parent_student_links")
            .select("parent_user_id, student_user_id")
            .in("student_user_id", part)
            .order("student_user_id")
            .order("parent_user_id")
            .range(from, to)
      )
    ).map((l) => pair(l.parent_user_id, l.student_user_id))
  );
  const all = [
    ...links_.map((l) => ({
      about: `link:${l.id}`,
      parent: who.get(l.parent_user_id),
      student: l.student_label,
    })),
    ...asked
      .filter((a) => !now.has(pair(a.claimed_by_user_id, a.student_user_id)))
      .map((a) => ({
        about: `asked:${a.id}`,
        parent: who.get(a.claimed_by_user_id!),
        student:
          who.get(a.student_user_id)?.first_name ??
          typed.get(`${a.claimed_by_user_id} ${a.student_user_id}`) ??
          null,
      })),
  ];
  return all.flatMap(({ about, parent, student }) =>
    parent ? [to(parent, about, requestDeclined({ student, url: links.parentAccount() }))] : []
  );
};

/** The tutor who can read what happened and end the pause (chat/pause.ts). With none, only Admin can. */
export const paused: Reader = async ({ db, since }) => {
  const now = await pages<{ user_id: string; paused_at: string }>((from, to) =>
    db
      .from("chat_standing")
      .select("user_id, paused_at")
      .gte("paused_at", since)
      .order("user_id")
      .range(from, to)
  );
  const out: Due[] = [];
  for (const p of now) {
    const mine = await tutorOf(p.user_id, { strict: true });
    if (!mine || !(await stillTeaches(mine.tutorUuid))) continue;
    const who = await people(db, [p.user_id, mine.tutorUuid]);
    const [s, t] = [who.get(p.user_id), who.get(mine.tutorUuid)];
    if (!s || !t) continue;
    out.push(
      to(
        t,
        `paused:${p.user_id}:${p.paused_at}`,
        chatPaused({
          student: nameOf(s),
          url: links.tutor(`?page=chat&with=${encodeURIComponent(s.clerk_id)}`),
        })
      )
    );
  }
  return out;
};
