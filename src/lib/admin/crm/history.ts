import "server-only";
/*
 * What an admin changed on a contact, kept in the founder's log (admin_activity) and read back for the contact's
 * History. The subject is the contact's own page id (u-<users.id>, l-<lead id>, pe-<student users.id>), never their
 * email, and only someone with an account is named: deleting an account blanks the lines that hold its id.
 */
import type { AdminUser } from "@/lib/auth/admin-guard";
import { adminNames, logAdmin, type OnlyKept } from "@/lib/admin/portal/activity";
import { WHY } from "@/lib/admin/portal/act-log";
import { adb, fullName, rows, type Row } from "@/lib/admin/portal/db";
import { exactly } from "@/lib/db/exact-email";
import type { Contact, CrmEvent, EventKind } from "./types";

type ContactAct = Extract<OnlyKept, `contact ${string}`>;
const ACTS: ContactAct[] = [
  "contact stage",
  "contact owner",
  "contact tag",
  "contact note deleted",
];

/** The page id of the contact kept under this key (an email, or user:<users.id>), and what the log calls them. */
async function contactOf(key: string): Promise<{ id: string; name: string }> {
  const db = adb();
  const who = "id, first_name, last_name, email";
  const own = key.startsWith("user:") ? key.slice("user:".length) : null;
  const users = db.from("users").select(who);
  const [u] = await rows<Row>(
    (own ? users.eq("id", own) : users.ilike("email", exactly(key))).limit(1)
  );
  if (u || own) return { id: `u-${u?.id ?? own}`, name: u ? fullName(u) : "someone" };
  const [lead] = await rows<Row>(
    db.from("marketing_leads").select("id").ilike("email", exactly(key)).limit(1)
  );
  if (lead) return { id: `l-${lead.id}`, name: "a lead" };
  const [kid] = await rows<Row>(
    db.from("users").select("id").ilike("parent_email_collected", exactly(key)).limit(1)
  );
  return { id: kid ? `pe-${kid.id}` : "unknown", name: "a parent" };
}

/** One line in the log: what was done, then who it was about. Never throws. */
export async function logContact(
  admin: Pick<AdminUser, "userId">,
  key: string,
  action: ContactAct,
  did: string
): Promise<void> {
  try {
    const { id, name } = await contactOf(key);
    await logAdmin(admin, action, `contact:${id}`, `${did}: ${name}`);
  } catch (err) {
    console.error("[admin] could not log", action, err instanceof Error ? err.message : err);
  }
}

/** What an admin did to the account itself, kept under person:<users.id>. Each says who it was, and why where a reason
 *  was typed, so it takes the place of the bare line the tables give for the same moment. */
const ON_ACCOUNT: Record<string, RegExp | null> = {
  "role changed": null,
  "plan given": /^Given .* by an admin$/,
  "plan ended": / withdrawn$/,
  "placed in class": /^(Placed in|Left) a cohort$/,
  "taken out of class": /^Left a cohort$/,
  "tutor given": null,
  "tutor taken away": null,
  "family linked": /^Linked to /,
  "family unlinked": null,
  "retake given": null,
};
/** The line is written just after the act; the two clocks may differ a little. */
const SAME_MS = 60_000;

/** A contact's History: what happened to them, with what an admin changed, newest first. */
export async function historyOf(p: Pick<Contact, "ids" | "events">): Promise<CrmEvent[]> {
  type Line = { at: string; admin_id: string | null; action: string; words: string };
  const read = () => adb().from("admin_activity").select("at, admin_id, action, words");
  const people = p.ids.flatMap((id) => (id.startsWith("u-") ? [id.slice(2)] : []));
  const [kept, ...done] = await Promise.all([
    rows<Line>(
      read()
        .in(
          "subject",
          p.ids.map((id) => `contact:${id}`)
        )
        .in("action", ACTS)
        .order("at", { ascending: false })
        .limit(200)
    ),
    // the subject names everyone in the line, so theirs is looked for inside it
    ...people.map((id) =>
      rows<Line>(
        read()
          .like("subject", `person:%${id}%`)
          .in("action", Object.keys(ON_ACCOUNT))
          .order("at", { ascending: false })
          .limit(200)
      )
    ),
  ]);
  const acts = done.flat();
  const names = await adminNames([...kept, ...acts].map((l) => l.admin_id));
  const by = (l: Line) => {
    const name = names.get(l.admin_id ?? "");
    return name ? `By ${name}` : undefined;
  };
  // every change of stage is in the log since it is kept there; before that only the last one is known
  const staged = kept.some((l) => l.action === "contact stage");
  const at = (e: CrmEvent) => Date.parse(e.at);
  return [
    ...p.events.filter(
      (e) =>
        !(staged && e.kind === "stage") &&
        !acts.some(
          (l) =>
            ON_ACCOUNT[l.action]?.test(e.title) && Math.abs(Date.parse(l.at) - at(e)) <= SAME_MS
        )
    ),
    ...acts.map((l): CrmEvent => {
      const [title, ...why] = l.words.split(WHY);
      const detail = [why.length > 0 && `Why: ${why.join(WHY)}`, by(l)].filter(Boolean).join(" · ");
      return { at: l.at, kind: "stage", title, detail: detail || undefined };
    }),
    ...kept.map((l): CrmEvent => {
      const end = l.words.lastIndexOf(": ");
      return {
        at: l.at,
        kind: "stage",
        title: end > 0 ? l.words.slice(0, end) : l.words,
        detail: by(l),
      };
    }),
  ].sort((a, b) => at(b) - at(a));
}

/** What an admin does, or what happens to them, is not the person being seen. */
const NOT_THEIRS: ReadonlySet<EventKind> = new Set([
  "note",
  "task",
  "stage",
  "family",
  "cohort",
  "refund",
]);

/** When they last did something themselves; null when nothing shows it. */
export function lastSeen(events: readonly CrmEvent[], now: number): string | null {
  const theirs = events.filter(
    (e) => !e.byOthers && !NOT_THEIRS.has(e.kind) && Date.parse(e.at) <= now
  );
  return theirs.reduce<string | null>(
    (last, e) => (!last || Date.parse(e.at) > Date.parse(last) ? e.at : last),
    null
  );
}
