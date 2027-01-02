"use server";

// Every email that is still off turned on at once. The ones already on keep the day they began, and nobody is written
// to about what already happened, as with each switch (actions.ts).
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import { logAdmin } from "@/lib/admin/portal/activity";
import { adb } from "@/lib/admin/portal/db";
import { MAIL_IDS } from "@/lib/mail/switches";
import { TIMED_IDS, timedOn } from "@/lib/mail/timed";

export async function turnAllOn(): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const admin = await requireAdmin();
    const db = adb();
    const [had, timed] = await Promise.all([
      db.from("mail_switches").select("mail").eq("is_on", true),
      timedOn(),
    ]);
    if (had.error) throw new Error(had.error.message);
    const on = new Set(((had.data ?? []) as { mail: string }[]).map((r) => r.mail));
    const off = [...MAIL_IDS.filter((id) => !on.has(id)), ...TIMED_IDS.filter((id) => !timed[id])];
    if (!off.length) return { ok: true };
    const changed_at = new Date().toISOString();
    const { error } = await db.from("mail_switches").upsert(
      off.map((mail) => ({ mail, is_on: true, changed_at, changed_by: admin.userId })),
      { onConflict: "mail" }
    );
    if (error) throw new Error(error.message);
    await logAdmin(
      admin,
      "email on",
      "mail:all",
      `Turned on ${off.length === 1 ? "the last email" : `${off.length} emails`} at once`
    );
    return { ok: true };
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    console.error("[admin/emails] all on", err);
    return { ok: false, error: "That did not go through. Nothing was changed." };
  }
}
