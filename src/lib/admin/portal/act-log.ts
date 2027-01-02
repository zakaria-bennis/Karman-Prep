import "server-only";
/*
 * Lines in the founder's log about a person. The line names them, and its subject always holds the users.id of
 * everyone it names: deleting a person blanks every line whose subject holds their id (erase_person). Written
 * after the act, and it never throws: a log that fails never makes the act look failed.
 */
import type { AdminUser } from "@/lib/auth/admin-guard";
import { logAdmin, type OnlyKept } from "./activity";
import { adb, fullName, rows, type Row } from "./db";

/** These answer something that waited on him, so Today counts them as done. */
type Finished =
  | "pay approved"
  | "placed in class"
  | "tutor given"
  | "start set"
  | "scholarship approved"
  | "scholarship rejected"
  | "score report checked"
  | "pro claim decided";
type Who = string | { clerk: string };

/** What stands between what was done and the reason he typed. */
export const WHY = " Why: ";
const GIVEN = "plan given" satisfies OnlyKept;

async function personOf(who: Who): Promise<{ id: string | null; name: string }> {
  const { data } = await adb()
    .from("users")
    .select("id, first_name, last_name, email")
    .eq(typeof who === "string" ? "id" : "clerk_id", typeof who === "string" ? who : who.clerk)
    .maybeSingle();
  const u = data as Row | null;
  if (!u) return { id: typeof who === "string" ? who : null, name: "someone" };
  const name = fullName(u);
  // a name that somebody else has too says which of them by the email
  const same =
    u.email && u.email !== name
      ? await adb()
          .from("users")
          .select("id")
          .eq("first_name", u.first_name ?? "")
          .eq("last_name", u.last_name ?? "")
          .neq("id", u.id)
          .limit(1)
      : null;
  return { id: String(u.id), name: same?.data?.length ? `${name}, ${u.email}` : name };
}

/** One line about one or two people (users.id, or the sign-in id), named in the order they are given. */
export async function logAbout(
  admin: Pick<AdminUser, "userId">,
  action: OnlyKept | Finished,
  who: Who | Who[],
  words: (...names: string[]) => string
): Promise<void> {
  try {
    const people = await Promise.all((Array.isArray(who) ? who : [who]).map(personOf));
    const ids = people.flatMap((p) => p.id ?? []);
    await logAdmin(
      admin,
      action,
      `person:${ids.join(":") || "unknown"}`,
      words(...people.map((p) => p.name))
    );
  } catch (err) {
    console.error("[admin] could not log", action, err instanceof Error ? err.message : err);
  }
}

/** One line by an admin known only by their sign-in id. Name nobody in it. */
export async function logByClerk(
  clerkId: string,
  action: OnlyKept,
  subject: string,
  words: string
): Promise<void> {
  try {
    const { id } = await personOf({ clerk: clerkId });
    if (id) await logAdmin({ userId: id }, action, subject, words);
    else console.error("[admin] could not log", action, "no such admin");
  } catch (err) {
    console.error("[admin] could not log", action, err instanceof Error ? err.message : err);
  }
}

/** A plan given, with the reason he typed, which the person's page shows again (whyGiven). */
export const logPlanGiven = (
  admin: Pick<AdminUser, "userId">,
  userId: string,
  plan: string,
  until: string | null,
  why: string
) =>
  logAbout(
    admin,
    GIVEN,
    userId,
    (name) => `Gave ${name} ${plan}${until ? ` through ${until}` : ""}.${WHY}${why}`
  );

/** Why each plan an admin gave this person was given, by the plan's id. One read, and none when nobody gave one. */
export async function whyGiven(
  userId: string,
  grants: ReadonlyArray<{ id: string; source: string; sourceRef: string | null; startsAt: string }>
): Promise<Map<string, string>> {
  const given = grants.filter((g) => g.source === "admin");
  const why = new Map<string, string>();
  if (!given.length) return why;
  const lines = await rows<{ at: string; admin_id: string | null; words: string }>(
    adb()
      .from("admin_activity")
      .select("at, admin_id, words")
      .eq("action", GIVEN)
      .eq("subject", `person:${userId}`)
      .order("at", { ascending: false })
      .limit(20)
  );
  for (const g of given) {
    // the line is written just after the plan; the two clocks may differ a little
    const line = lines.find(
      (l) => l.admin_id === g.sourceRef && Date.parse(l.at) >= Date.parse(g.startsAt) - 60_000
    );
    const at = line?.words.indexOf(WHY) ?? -1;
    if (line && at >= 0) why.set(g.id, line.words.slice(at + WHY.length));
  }
  return why;
}
