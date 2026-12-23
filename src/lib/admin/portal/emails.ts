import "server-only";
// Admin, Emails: the emails with a switch, in the order a family meets them, and which are on.
import { SAMPLES } from "@/lib/mail/samples";
import { isMailId } from "@/lib/mail/switches";
import { adb } from "./db";

export interface SwitchedEmail {
  id: string;
  /** When it goes: "They finish the level check". */
  when: string;
  subject: string;
  on: boolean;
}
export interface EmailGroup {
  to: "student" | "parent" | "tutor";
  name: string;
  emails: SwitchedEmail[];
}

/** Null when the switches could not be read: a switch is never shown the wrong way round. */
export async function loadEmails(): Promise<EmailGroup[] | null> {
  const { data, error } = await adb().from("mail_switches").select("mail, is_on");
  if (error) {
    console.error("[admin/emails] the switches could not be read", error.message);
    return null;
  }
  const on = new Set(
    ((data ?? []) as { mail: string; is_on: boolean }[]).filter((r) => r.is_on).map((r) => r.mail)
  );
  const groups: EmailGroup[] = [];
  for (const s of SAMPLES) {
    const id = `${s.to}/${s.id}`;
    if (!isMailId(id)) continue;
    let g = groups.find((x) => x.to === s.to && x.name === s.group);
    if (!g) groups.push((g = { to: s.to, name: s.group, emails: [] }));
    g.emails.push({ id, when: s.when, subject: s.mail.subject, on: on.has(id) });
  }
  return groups;
}
