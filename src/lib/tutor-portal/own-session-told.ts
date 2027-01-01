// An outside tutor moved a session of their own, and the family is told right away (founder, 2026-12-30): the
// student, and the parents, by the address the tutor saved for them and by any parent's account. A reply goes
// to the tutor. Never throws: the session has moved whatever becomes of the emails, and the tutor is told who
// did not get one. Server only.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadBookingPeople } from "@/lib/bookings/emails";
import { ownMoved } from "@/lib/mail/own-session";
import { sendMail } from "@/lib/mail/send";
import { momentAt, sessionAt } from "@/lib/mail/session-at";
import { takeAsk } from "@/lib/question-ask/limit";
import { appUrl } from "@/lib/reserve/notify";
import { createAdminClient } from "@/lib/supabase/server";
import { firstNameOr, fullNameOr } from "./person-name";
import { movedKey } from "./own-session-words";

export interface Told {
  student: boolean;
  /** "none": no address to write to. */
  parents: "sent" | "failed" | "none";
}

/** Moves a tutor's families are emailed about in a day: far more than a full week moved, and a stop on
 *  someone filling an inbox. */
const TOLD_A_DAY = 80;

/** The people who hear of a change, and where: the student, and every parents' address once, the one the tutor saved
 *  too. Null when they can't be read. */
export async function familyOf(tutorUserId: string, studentUserId: string) {
  const db = createAdminClient() as unknown as SupabaseClient;
  const [people, saved] = await Promise.all([
    loadBookingPeople({ student_id: studentUserId, tutor_id: tutorUserId }),
    db
      .from("tutor_affiliate_redemptions")
      .select("parent_email")
      .eq("student_user_id", studentUserId)
      .is("removed_at", null)
      .maybeSingle(),
  ]);
  if (!people || saved.error) return null;
  const own = (saved.data as { parent_email: string | null } | null)?.parent_email;
  const student = people.student.email;
  const parents = [
    ...new Set([...people.parentEmails, own ?? ""].map((e) => e.trim().toLowerCase())),
  ].filter((e) => e && e !== student?.toLowerCase());
  return { people, student, parents };
}

export async function tellMoved(m: {
  tutor: { userId: string; zone: string; email: string | null };
  studentUserId: string;
  /** The session, and then the weeks after it that moved too. */
  sessionIds: string[];
  from: string;
  to: string;
  minutes: number;
  joinUrl: string | null;
}): Promise<Told> {
  const none: Told = { student: false, parents: "failed" };
  // each press is news of its own: the same move, back and made again, is told again
  const press = crypto.randomUUID();
  try {
    const db = createAdminClient() as unknown as SupabaseClient;
    const family = await familyOf(m.tutor.userId, m.studentUserId);
    if (!family) return none;
    if (!(await takeAsk(`own-moved:${m.tutor.userId}`, TOLD_A_DAY)).ok) return none;
    const { people, student, parents } = family;
    const start = new Date(m.to);
    const words = {
      student: firstNameOr(people.student, "Your student"),
      tutor: fullNameOr(people.tutor, "Your tutor"),
      later: m.sessionIds.length - 1,
      joinUrl: m.joinUrl,
      // these students have no Schedule: Today names the session
      url: `${appUrl()}/dashboard/student`,
    };
    const end = new Date(start.getTime() + m.minutes * 60_000);
    const zones = new Map(
      Object.entries(people.parentZones).map(([email, zone]) => [email.trim().toLowerCase(), zone])
    );
    const send = (to: string, who: "student" | "parent") => {
      const own = who === "student" ? people.student.time_zone : (zones.get(to) ?? null);
      // not known: their student's, else the tutor's, and then the zone is named
      const near = who === "student" ? m.tutor.zone : (people.student.time_zone ?? m.tutor.zone);
      const when = {
        session: sessionAt(start, end, own, near),
        was: momentAt(new Date(m.from), own, near),
      };
      return sendMail(to, ownMoved({ ...words, ...when, to: who }), {
        replyTo: m.tutor.email ?? undefined,
        once: `own-moved:${press}:${to}`,
      }).catch((e: unknown) => {
        console.error("[tutor] a family was not told of a move:", (e as Error)?.message ?? e);
        return false;
      });
    };
    const [mine, ...theirs] = await Promise.all([
      student ? send(student, "student") : false,
      ...parents.map((p) => send(p, "parent")),
    ]);
    if (mine || theirs.some(Boolean)) {
      const { error } = await db.from("mail_log").upsert(
        m.sessionIds.map((id) => ({
          key: movedKey(id),
          mail: "own-moved",
          user_id: m.studentUserId,
          status: "sent",
        })),
        { onConflict: "key", ignoreDuplicates: true }
      );
      if (error) console.error("[tutor] a told move was not kept:", error.message);
    }
    return {
      student: mine,
      parents: !theirs.length ? "none" : theirs.every(Boolean) ? "sent" : "failed",
    };
  } catch (e) {
    console.error("[tutor] a family was not told of a move:", (e as Error)?.message ?? e);
    return none;
  }
}
