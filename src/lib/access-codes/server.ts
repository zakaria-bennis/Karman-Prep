// Server only: the real AccessCodeDeps, on the service-role Supabase client.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { grantPlan } from "@/lib/plans/resolve";
import type { AccessCodeDeps } from "./redeem";

const codeRow = z.object({
  id: z.string(),
  plan_id: z.enum(["practice", "pro"]),
  max_uses: z.number().int(),
  grant_days: z.number().int().nullable(),
  expires_at: z.string().nullable(),
  revoked_at: z.string().nullable(),
});

export function accessCodeDeps(
  db: SupabaseClient = createAdminClient() as unknown as SupabaseClient
): AccessCodeDeps {
  return {
    async codeByHash(hash) {
      const { data, error } = await db
        .from("access_codes")
        .select("id, plan_id, max_uses, grant_days, expires_at, revoked_at")
        .eq("code_hash", hash)
        .maybeSingle();
      if (error) throw new Error("Access code could not be read");
      if (!data) return null;
      const row = codeRow.parse(data);
      return {
        id: row.id,
        planId: row.plan_id,
        maxUses: row.max_uses,
        grantDays: row.grant_days,
        expiresAt: row.expires_at,
        revokedAt: row.revoked_at,
      };
    },
    async usersOf(codeId) {
      const { data, error } = await db
        .from("plan_grants")
        .select("user_id")
        .eq("source", "admin")
        .eq("source_ref", `code:${codeId}`);
      if (error) throw new Error("Access code uses could not be read");
      return z
        .array(z.object({ user_id: z.string() }))
        .parse(data ?? [])
        .map((r) => r.user_id);
    },
    grant: (input) => grantPlan(input),
  };
}
