"use server";

// The one answer of /checkout/who: a parent's account becomes a parent's, then the way back to the same plan.
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { becomeParent } from "@/lib/parent/account";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";

const answer = z.object({
  who: z.enum(["student", "parent"]),
  plan: z.string().trim().max(40),
  term: z.string().trim().max(10),
});

/** Where to go on, a path on this site. Null when it was not saved. */
export async function sayWho(input: unknown): Promise<string | null> {
  const said = answer.safeParse(input);
  const { userId } = await safeAuth();
  if (!said.success || !userId) return null;
  const { who, plan, term } = said.data;
  const back = new URLSearchParams({ plan });
  if (term) back.set("term", term);
  if (who === "student") back.set("who", "student");
  else {
    const { clerkId, isImpersonating } = await resolveEffectiveClerkId(userId);
    // never a student's account somebody uses already: that one is not asked (who-for.ts)
    if (isImpersonating || !(await becomeParent(clerkId)).ok) return null;
  }
  return `/checkout/start?${back}`;
}
