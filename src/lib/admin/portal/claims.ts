import "server-only";
/* Every student on a plan that carries the guarantee (Cohort, Private 10, Private 20), with where they
 * stand: starting score, target and points gained (guaranteeFor, from offer.ts's GUARANTEE). */
import { guaranteeFor, type GuaranteeStatus } from "@/lib/parent/guarantee";
import { loadScoredExams } from "@/lib/portal/exam-scores";
import { predictionOf, type ScoredExam } from "@/lib/portal/predicted";
import { lateBuyers } from "@/lib/guarantee/late-buyers";
import { adb, fullName, rows } from "./db";
import { loadOfficialStarts, startStanding, type StartState } from "@/lib/guarantee/official-start";

export interface Guaranteed {
  id: string;
  name: string;
  plan: string;
  /** Null for a Cohort paid for after its first class, which has no guarantee (`late`). */
  status: GuaranteeStatus | null;
  late: boolean;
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
  const [scores, starts, late] = await Promise.all([
    loadScoredExams(
      db,
      users.map((u) => u.clerk_id),
      "admin-claims"
    ).catch(() => new Map<string, ScoredExam[]>()),
    // the guarantee's official start (placement exam or a score report that counts), never practice
    loadOfficialStarts(
      db,
      users.map((u) => u.clerk_id)
    ).catch(() => null as Map<string, StartState> | null),
    lateBuyers(
      db,
      users.map((u) => u.clerk_id)
    ),
  ]);
  const seen = new Set<string>();
  const out: Guaranteed[] = [];
  for (const g of grants) {
    const u = users.find((x) => x.clerk_id === g.user_id || x.id === g.user_id);
    if (!u || seen.has(u.id)) continue;
    seen.add(u.id);
    out.push({
      id: u.id,
      name: fullName(u),
      plan:
        g.plan_id === "cohort"
          ? "Cohort"
          : g.plan_id === "private-20"
            ? "Private 20"
            : "Private 10",
      late: late.has(u.clerk_id),
      status: late.has(u.clerk_id)
        ? null
        : guaranteeFor(
            g.plan_id,
            starts?.get(u.clerk_id)?.start?.score ?? null,
            predictionOf(scores.get(u.clerk_id) ?? [], Date.now()).now
          ),
      start: startStanding(starts?.get(u.clerk_id)),
    });
  }
  // the ones waiting on an admin first: a voided start or a report in review
  const waits = (g: (typeof out)[number]) => g.start === "review" || g.start === "voided";
  return out.sort((a, b) => Number(waits(b)) - Number(waits(a)));
}
