import "server-only";
/* Every student on a plan that carries the guarantee (Cohort, Private 10, Private 20), with where they
 * stand: starting score, target and points gained (guaranteeFor, from offer.ts's GUARANTEE). */
import { guaranteeFor, type GuaranteeStatus } from "@/lib/parent/guarantee";
import { predictedScore } from "@/lib/progress-glance/levels";
import { loadScoreHistory } from "@/lib/progress-glance/server";
import { adb, fullName, rows } from "./db";
import { loadOfficialStarts, startStanding, type StartState } from "@/lib/guarantee/official-start";

export interface Guaranteed {
  id: string;
  name: string;
  plan: string;
  status: GuaranteeStatus | null;
  /** The start's standing: "unknown" when it could not be read, never shown as no start. */
  start: ReturnType<typeof startStanding>;
}

export async function loadGuaranteed(): Promise<Guaranteed[]> {
  const db = adb();
  const grants = await rows<{ user_id: string; plan_id: string }>(
    db
      .from("plan_grants")
      .select("user_id, plan_id")
      .in("plan_id", ["cohort", "private-10", "private-20"])
      .is("revoked_at", null)
  );
  const keys = [...new Set(grants.map((g) => g.user_id))];
  if (!keys.length) return [];
  const uuids = keys.filter((k) => /^[0-9a-f-]{36}$/i.test(k));
  const cols = "id, clerk_id, first_name, last_name, email";
  type U = {
    id: string;
    clerk_id: string;
    first_name: string | null;
    last_name: string | null;
    email: string | null;
  };
  const users = [
    ...(await rows<U>(db.from("users").select(cols).in("clerk_id", keys))),
    ...(uuids.length ? await rows<U>(db.from("users").select(cols).in("id", uuids)) : []),
  ];
  const ids = [...new Set(users.map((u) => u.id))];
  const [scores, starts] = await Promise.all([
    loadScoreHistory(ids, db).catch(
      () => new Map<string, { takenAt: string; low: number; high: number }[]>()
    ),
    // the guarantee's official start (placement exam or a score report that counts), never practice
    loadOfficialStarts(
      db,
      users.map((u) => u.clerk_id)
    ).catch(() => null as Map<string, StartState> | null),
  ]);
  const seen = new Set<string>();
  const out: Guaranteed[] = [];
  for (const g of grants) {
    const u = users.find((x) => x.clerk_id === g.user_id || x.id === g.user_id);
    if (!u || seen.has(u.id)) continue;
    seen.add(u.id);
    const pred = (scores.get(u.id) ?? []).map((s) => predictedScore(s.low, s.high));
    out.push({
      id: u.id,
      name: fullName(u),
      plan:
        g.plan_id === "cohort"
          ? "Cohort"
          : g.plan_id === "private-20"
            ? "Private 20"
            : "Private 10",
      status: guaranteeFor(
        g.plan_id,
        starts?.get(u.clerk_id)?.start?.score ?? null,
        pred.at(-1) ?? null
      ),
      start: startStanding(starts?.get(u.clerk_id)),
    });
  }
  // the ones waiting on an admin first: a voided start or a report in review
  const waits = (g: (typeof out)[number]) => g.start === "review" || g.start === "voided";
  return out.sort((a, b) => Number(waits(b)) - Number(waits(a)));
}
