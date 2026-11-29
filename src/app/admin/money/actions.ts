"use server";

// Saves today's monthly recurring revenue as a point on the chart (revenue_snapshots). The nightly job
// does the same; this is the button for "now". Real admin role, checked on the server.
import { revalidatePath } from "next/cache";
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import { takeRevenueSnapshot } from "@/lib/admin/money/snapshot";
import { createAdminClient } from "@/lib/supabase/server";

export async function snapshotNow(): Promise<
  { ok: true; message: string } | { ok: false; error: string }
> {
  try {
    await requireAdmin();
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    throw err;
  }
  const r = await takeRevenueSnapshot(createAdminClient());
  if (!r.ok) return r;
  revalidatePath("/admin/money");
  return { ok: true, message: "Saved today's point." };
}
