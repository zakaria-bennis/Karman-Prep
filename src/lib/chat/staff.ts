import "server-only";
// Which senders are Karman's own (tutors and admins), by their role. A chat is read every few seconds and
// a role hardly ever changes, so what was read is kept for a few minutes.
import { createAdminClient } from "@/lib/supabase/server";

const KEEP_MS = 5 * 60_000;
const known = new Map<string, { staff: boolean; until: number }>();

export async function staffAmong(
  ids: readonly string[],
  now = Date.now()
): Promise<ReadonlySet<string>> {
  const asked = [...new Set(ids)];
  const unread = asked.filter((id) => (known.get(id)?.until ?? 0) <= now);
  if (unread.length) {
    const { data, error } = await createAdminClient()
      .from("users")
      .select("id, role")
      .in("id", unread);
    // not read: nobody new is called staff, and the next read asks again
    if (error) console.error("[chat] the senders' roles could not be read:", error.message);
    if (known.size > 5000) known.clear();
    for (const u of (data ?? []) as { id: string; role: string | null }[])
      known.set(u.id, { staff: u.role === "tutor" || u.role === "admin", until: now + KEEP_MS });
  }
  return new Set(asked.filter((id) => known.get(id)?.staff));
}
