import "server-only";
// Admin, Emails: the emails with a switch, in the order a family meets them, and which are on.
import { heldBack } from "@/lib/mail/kinds";
import { SAMPLES } from "@/lib/mail/samples";
import { isMailId } from "@/lib/mail/switches";
import { TIMED, TIMED_IDS, timedOn } from "@/lib/mail/timed";
import { adb } from "./db";

export interface SwitchedEmail {
  id: string;
  /** When it goes: "They finish the level check". */
  when: string;
  subject: string;
  on: boolean;
  /** It advertises and there is no postal address yet, so it does not go out, on or off (mail/kinds.ts). */
  held: boolean;
}
export interface EmailGroup {
  to: "student" | "parent" | "tutor";
  name: string;
  emails: SwitchedEmail[];
}

/** The emails that go out by the clock (mail/timed.ts): a name, a note and a switch, no picture. */
export interface TimedEmail {
  id: string;
  to: "student" | "parent";
  name: string;
  note: string;
  on: boolean;
}

export async function loadTimed(): Promise<TimedEmail[] | null> {
  try {
    const on = await timedOn();
    return TIMED_IDS.map((id) => {
      const { to, name, note } = TIMED[id];
      return { id, to, name, note, on: on[id] };
    });
  } catch (e) {
    console.error("[admin/emails] the timed switches could not be read", e);
    return null;
  }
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
    g.emails.push({
      id,
      when: s.when,
      subject: s.mail.subject,
      on: on.has(id),
      held: !!heldBack(id),
    });
  }
  return groups;
}
