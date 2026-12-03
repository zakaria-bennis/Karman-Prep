/*
 * Who is signed in to the student portal, and their account's row: read once per page load and shared
 * by the student layout and page (speed pass, 2026-12-03: each read them for itself, one after the
 * other).
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import { safeAuth } from "@/lib/auth/dev-auth";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { createAdminClient } from "@/lib/supabase/server";

/** Who is signed in, and whose portal they see (an admin may view a student's); null when signed out.
 *  Read once per page load and shared by the student layout and page. */
export const signedInStudent = cache(
  async (): Promise<{ clerkId: string; isImpersonating: boolean } | null> => {
    const { userId: realUserId } = await safeAuth();
    if (!realUserId) return null;
    const { clerkId, isImpersonating } = await resolveEffectiveClerkId(realUserId);
    return { clerkId, isImpersonating };
  }
);

/** The account's whole users row, read once per page load and shared by the student layout and page;
 *  null when there is none. */
export const accountRow = cache(
  async (clerkId: string): Promise<Record<string, unknown> | null> => {
    const db = createAdminClient() as unknown as SupabaseClient;
    const { data } = await db.from("users").select("*").eq("clerk_id", clerkId).maybeSingle();
    return (data ?? null) as Record<string, unknown> | null;
  }
);
