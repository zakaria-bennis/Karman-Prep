// The plans of many students at once (a tutor's Homework page): the rule is getPlan's, asked for each one,
// but the subscriptions and grants it starts from are read once for all of them. Only a student who bought
// a Cohort or Private plan has more to read. Server only.
import "server-only";
import { chunks } from "@/lib/tutor-portal/paged";
import { getPlan, type ResolvedPlan } from "./resolve";
import { grantsOfMany, supabasePlanDataSource } from "./supabase-source";

/** Each student's plan by Clerk id; null for one whose plan could not be worked out. */
export async function getPlans(
  clerkIds: readonly string[]
): Promise<Map<string, ResolvedPlan | null>> {
  const ids = [...new Set(clerkIds)];
  if (ids.length === 0) return new Map();
  const base = supabasePlanDataSource();
  const grants = (await Promise.all(chunks(ids).map((part) => grantsOfMany(part)))).flat();
  const sponsors = grants.flatMap((g) => g.sponsorUserId ?? []);
  const subscriptions = (
    await Promise.all(
      chunks([...new Set([...ids, ...sponsors])]).map((part) => base.subscriptions(part))
    )
  ).flat();
  const source = {
    ...base,
    grants: async (id: string) => grants.filter((g) => g.userId === id),
    // read above for all of them; nothing here counts Free's questions
    everyGrant: undefined,
    freeStart: undefined,
    subscriptions: async (of: readonly string[]) =>
      subscriptions.filter((s) => of.includes(s.userId)),
  };
  return new Map(
    await Promise.all(
      ids.map(async (id) => [id, await getPlan(id, source).catch(() => null)] as const)
    )
  );
}
