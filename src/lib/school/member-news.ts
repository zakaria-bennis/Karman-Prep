import "server-only";
/*
 * The emails to someone whose place in a school changed: a class given to them, a new role, or their place taken
 * away. Each has a switch, off until the founder turns it on (mail/switches.ts), and none of them ever throws.
 */
import { appUrl } from "@/lib/reserve/notify";
import { postNow } from "@/lib/mail/post";
import type { Mail } from "@/lib/mail/mail";
import type { MailId } from "@/lib/mail/switches";
import { classHanded, schoolRemoved, schoolRole } from "@/lib/mail/school";
import { untypedAdmin } from "./db";

/** What it is about ends with the minute: the same thing may happen again another day. */
async function tell(id: MailId, about: string, userId: string, mail: Mail): Promise<void> {
  try {
    const { data } = await untypedAdmin()
      .from("users")
      .select("email")
      .eq("id", userId)
      .maybeSingle();
    const minute = new Date().toISOString().slice(0, 16);
    await postNow({
      id,
      about: `${about}:${minute}`,
      userId,
      to: (data?.email as string | null | undefined) ?? null,
      mail,
    });
  } catch (e) {
    console.error(`[school] ${id} was not sent`, e);
  }
}

export const tellHanded = (
  userId: string,
  p: { from: string; classId: string; className: string; fresh: boolean }
): Promise<void> =>
  tell(
    "tutor/class-handed",
    `class:${p.classId}`,
    userId,
    classHanded({ ...p, url: `${appUrl()}/school/classes/${p.classId}` })
  );

export const tellRole = (
  userId: string,
  p: { from: string; school: { id: string; name: string }; admin: boolean }
): Promise<void> =>
  tell(
    "tutor/school-role",
    `school:${p.school.id}:${p.admin ? "admin" : "teacher"}`,
    userId,
    schoolRole({ ...p, school: p.school.name, url: `${appUrl()}/school` })
  );

export const tellRemoved = (
  userId: string,
  p: { from: string; school: { id: string; name: string } }
): Promise<void> =>
  tell(
    "tutor/school-removed",
    `school:${p.school.id}`,
    userId,
    schoolRemoved({ from: p.from, school: p.school.name })
  );
