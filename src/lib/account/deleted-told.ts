import "server-only";
/*
 * A student's account was deleted: a connected parent who pays and their tutor are told, and nobody else (founder,
 * 2026-12-30). Who they are is read before the account's rows go, and the emails leave after. None of it throws: an
 * email never stops a deletion.
 */
import { tutorOf } from "@/lib/chat/extras";
import { ifOn } from "@/lib/mail/money-kit";
import { accountDeletedPayer, accountDeletedTutor } from "@/lib/mail/people-news";
import { post } from "@/lib/mail/post";
import { links, nameOf, parentsOf, people, rows, type Person } from "@/lib/mail/runs/kit";
import { billingSource } from "@/lib/parent/billing";
import { untypedAdmin } from "@/lib/school/db";

export interface ToTell {
  studentId: string;
  student: string;
  payers: Person[];
  tutors: Person[];
}

/** Null for anyone but a student, or when it could not be read. */
export async function whoToTell(studentId: string): Promise<ToTell | null> {
  try {
    const db = untypedAdmin();
    const s = (await people(db, [studentId])).get(studentId);
    if (s?.role !== "student") return null;
    const [parents, own, outside] = await Promise.all([
      parentsOf(db, [studentId]),
      tutorOf(studentId, { strict: true }),
      rows<{ affiliate_id: string }>(
        db
          .from("tutor_affiliate_redemptions")
          .select("affiliate_id")
          .eq("student_user_id", studentId)
          .is("removed_at", null)
      ),
    ]);
    const payers: Person[] = [];
    for (const p of parents.get(studentId) ?? [])
      if ((await billingSource(db, s.clerk_id, { clerkId: p.clerk_id, email: p.email })).payer)
        payers.push(p);
    const groups = outside.length
      ? await rows<{ tutor_user_id: string }>(
          db
            .from("tutor_affiliates")
            .select("tutor_user_id")
            .in(
              "id",
              outside.map((o) => o.affiliate_id)
            )
        )
      : [];
    const ids = [own?.tutorUuid, ...groups.map((g) => g.tutor_user_id)];
    const tutors = await people(
      db,
      ids.filter((id): id is string => !!id)
    );
    return { studentId, student: nameOf(s), payers, tutors: [...tutors.values()] };
  } catch (e) {
    console.error("[account] who to tell of a deletion was not read", e);
    return null;
  }
}

/** `stillOpen`: a plan that does not renew by itself is left for the founder to settle. */
export const tellDeleted = (to: ToTell | null, stillOpen: boolean) =>
  ifOn(["parent/account-deleted", "tutor/account-deleted"], async (on) => {
    if (!to) return;
    const about = `deleted:${to.studentId}`;
    const send = async (id: "parent/account-deleted" | "tutor/account-deleted", all: Person[]) => {
      if (!on.has(id)) return;
      const mail =
        id === "parent/account-deleted"
          ? accountDeletedPayer({ student: to.student, stillOpen })
          : accountDeletedTutor({ student: to.student, url: links.tutor() });
      for (const p of all)
        await post({ id, about, userId: p.id, to: p.email, mail }).catch((e: unknown) =>
          console.error(`[account] ${id} was not sent`, e)
        );
    };
    await send("parent/account-deleted", to.payers);
    await send("tutor/account-deleted", to.tutors);
  });
