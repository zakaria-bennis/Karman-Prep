import "server-only";
/*
 * One page load asks for the student's plan in several places: the portal's own plan, the guarantee, the
 * claim window. Here they share one read of each table (speed round, 2026-12-27). Kept for the request
 * only (React's cache(), which keeps nothing outside a page's own render), so a payment counts at once on
 * the next load. A read that failed is not kept: the next one to ask tries again.
 */
import { cache } from "react";
import type { PlanDataSource } from "./plan-data";
import { supabasePlanDataSource } from "./supabase-source";

export function readOnce(source: PlanDataSource): PlanDataSource {
  const kept = new Map<string, Promise<unknown>>();
  const once =
    <A extends unknown[], T>(name: string, read: (...args: A) => Promise<T>) =>
    (...args: A): Promise<T> => {
      const key = JSON.stringify([name, ...args]);
      const held = kept.get(key) as Promise<T> | undefined;
      if (held) return held;
      const asked = read(...args);
      kept.set(key, asked);
      asked.catch(() => kept.delete(key));
      return asked;
    };
  // one read of the grants serves the plan and the class seat (class-seat.ts)
  const every = source.everyGrant && once("grants", source.everyGrant);
  return {
    ...source,
    subscriptions: once("subscriptions", source.subscriptions),
    grants: every
      ? async (userId) => (await every(userId)).filter((g) => g.revokedAt === null)
      : once("grants", source.grants),
    ...(every ? { everyGrant: every } : {}),
    satTestDate: once("sat", source.satTestDate),
    ...(source.satDateMoves ? { satDateMoves: once("moves", source.satDateMoves) } : {}),
    cohortSats: once("cohort", source.cohortSats),
    ...(source.freeStart ? { freeStart: once("free start", source.freeStart) } : {}),
    testerPlan: once("tester", source.testerPlan),
    ...(source.depositSeats ? { depositSeats: once("deposits", source.depositSeats) } : {}),
    ...(source.privateHoursLeft
      ? { privateHoursLeft: once("hours", source.privateHoursLeft) }
      : {}),
  };
}

export const requestPlanSource = cache((): PlanDataSource => readOnce(supabasePlanDataSource()));
