import "server-only";
/*
 * A student whose SAT date moved past the one their Private hours (or a Cohort seat with no class yet) follow,
 * and the yes that keeps Pro open until the new one (founder, 2026-12-28). Their own tutor and the admin find
 * it on Today, until one of them agrees or the student's date changes. Whoever calls keepProOpen has checked
 * that the person is that student's tutor or an admin.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { endKeptPlans } from "@/lib/checkout/package-rules";
import { centralDay } from "@/lib/dates/test-day";
import { accessDateOf, moveLeft, waitingDate } from "@/lib/plans/access-date";
import { cohortSatFor, NO_COHORT_SATS } from "@/lib/plans/cohort-sat";
import type { ProUntil } from "@/lib/plans/keep-pro-words";
import type { PlanDataSource } from "@/lib/plans/plan-data";
import { isPurchaseAccessOpen } from "@/lib/plans/purchase-access";
import { readOnce } from "@/lib/plans/request-source";
import { getPlan, isGrantCurrent } from "@/lib/plans/resolve";
import { recordSatDateMove, satDateMovesOf } from "@/lib/plans/sat-date-moves";
import { supabasePlanDataSource } from "@/lib/plans/supabase-source";
import { untypedAdmin } from "@/lib/school/db";
import { allPages, chunks } from "@/lib/tutor-portal/paged";

const PRIVATE = ["private-10", "private-20"];
const PACKAGES = [...PRIVATE, "cohort"];
/** An environment without SITE_PASSWORD: getPlan reads only what was paid or granted. */
const PAID_ONLY = {} as const;

export interface DateAsk extends ProUntil {
  /** The student's date now (YYYY-MM-DD), which waits for a yes. */
  date: string;
  /** It is for Private hours, so there is a tutor to ask. */
  tutor: boolean;
  /** When the student saved it (ISO). */
  at: string;
}

/** The later date a student has saved that their access does not follow yet; null when there is none, or
 *  when something else keeps Pro open for them (their class, a plan of their own). */
export async function dateAskOf(
  clerkId: string,
  now: Date = new Date(),
  from: PlanDataSource = supabasePlanDataSource()
): Promise<Omit<DateAsk, "hours"> | null> {
  const source = readOnce(from);
  const [grants, moves] = await Promise.all([
    source.grants(clerkId),
    source.satDateMoves?.(clerkId) ?? [],
  ]);
  const held = grants.filter(
    (g) => g.source === "purchase" && PACKAGES.includes(g.planId) && isGrantCurrent(g, now)
  );
  if (!held.length || !moves.length) return null;
  const refs = held.flatMap((g) => (g.planId === "cohort" && g.sourceRef ? [g.sourceRef] : []));
  const [saved, sats, plan] = await Promise.all([
    source.satTestDate(clerkId),
    refs.length ? source.cohortSats(clerkId, refs) : NO_COHORT_SATS,
    getPlan(clerkId, source, now, PAID_ONLY),
  ]);
  if (plan.sources.some((s) => s.kind !== "purchase" && s.planId !== "practice")) return null;
  let ask: Omit<DateAsk, "hours"> | null = null;
  for (const g of held) {
    const own = g.planId === "cohort" ? cohortSatFor(sats, g) : null;
    if (own) {
      if (isPurchaseAccessOpen(own, now)) return null;
      continue;
    }
    const access = accessDateOf({ saved, moves, since: g.startsAt });
    const date = waitingDate(access, now);
    // one package that reaches the date is enough
    if (!date || !access.day) return null;
    if (ask && ask.until >= access.day) continue;
    ask = {
      date,
      until: access.day,
      over: !isPurchaseAccessOpen(access.day, now),
      tutor: held.some((x) => PRIVATE.includes(x.planId)),
      at: moves[moves.length - 1].at,
    };
  }
  return ask;
}

/** The same, with whether hours keep Pro open meanwhile: what the student, their tutor and the admin read. */
export async function dateAskWithHours(
  clerkId: string,
  now: Date = new Date()
): Promise<DateAsk | null> {
  const source = supabasePlanDataSource();
  const ask = await dateAskOf(clerkId, now, source);
  if (!ask) return null;
  // not known: said as if there were some, which is what the plan then does
  const hours = ask.tutor
    ? await Promise.resolve(source.privateHoursLeft?.(clerkId) ?? false).catch(() => true)
    : false;
  return { ...ask, hours };
}

/** For a student with Private hours: whether their one move to a later SAT date is still theirs (`left`), and the
 *  date it is counted from (`day`), which stands also while they have no date ticked. Null for everyone else,
 *  with no date yet, and while something else keeps Pro open for them. */
export async function ownMoveLeft(
  clerkId: string,
  now: Date = new Date(),
  from: PlanDataSource = supabasePlanDataSource()
): Promise<{ left: boolean; day: string } | null> {
  const source = readOnce(from);
  const held = (await source.grants(clerkId)).filter(
    (g) => g.source === "purchase" && PRIVATE.includes(g.planId) && isGrantCurrent(g, now)
  );
  if (!held.length) return null;
  const [saved, moves, plan] = await Promise.all([
    source.satTestDate(clerkId),
    source.satDateMoves?.(clerkId) ?? [],
    getPlan(clerkId, source, now, PAID_ONLY),
  ]);
  if (plan.sources.some((s) => s.kind !== "purchase" && s.planId !== "practice")) return null;
  // one package that would follow the next date is enough
  const each = held.map((g) => {
    const input = { saved, moves, since: g.startsAt };
    return { left: moveLeft(input, now), day: accessDateOf(input).day };
  });
  if (each.some((e) => e.left === null)) return null;
  const theirs = each.filter((e) => e.left);
  const days = (theirs.length ? theirs : each).flatMap((e) => e.day ?? []).sort();
  return days[0] ? { left: theirs.length > 0, day: days[0] } : null;
}

export interface StudentAsk extends DateAsk {
  /** users.id */
  userId: string;
  clerkId: string;
  name: string;
}

/** Every student with a date waiting for a yes, or those among `only` (Clerk ids). Throws when a list
 *  cannot be read. */
export async function dateAsks(
  only?: readonly string[],
  now: Date = new Date()
): Promise<StudentAsk[]> {
  if (only && !only.length) return [];
  const db = untypedAdmin() as unknown as SupabaseClient;
  const bought = (
    await Promise.all(
      (only ? chunks(only) : [null]).map((ids) =>
        allPages<{ user_id: string }>(
          (from, to) => {
            const q = db
              .from("plan_grants")
              .select("user_id")
              .eq("source", "purchase")
              .in("plan_id", PACKAGES)
              .is("revoked_at", null);
            return (ids ? q.in("user_id", ids) : q).order("id").range(from, to);
          },
          { strict: true }
        )
      )
    )
  ).flat();
  const buyers = [...new Set(bought.map((g) => g.user_id))];
  if (!buyers.length) return [];
  type Who = {
    id: string;
    clerk_id: string;
    first_name: string | null;
    last_name: string | null;
    email: string | null;
  };
  const [people, moves] = await Promise.all([
    Promise.all(
      chunks(buyers).map((ids) =>
        allPages<Who>(
          (from, to) =>
            db
              .from("users")
              .select("id, clerk_id, first_name, last_name, email")
              .in("clerk_id", ids)
              .gte("sat_test_date", centralDay(now))
              .order("id")
              .range(from, to),
          { strict: true }
        )
      )
    ).then((all) => all.flat()),
    satDateMovesOf(db, buyers),
  ]);
  // read one by one only for those who moved a date at all
  const moved = people.filter((p) => moves.has(p.clerk_id));
  const out: StudentAsk[] = [];
  for (const some of chunks(moved, 8))
    out.push(
      ...(
        await Promise.all(
          some.map(async (p): Promise<StudentAsk[]> => {
            const ask = await dateAskWithHours(p.clerk_id, now);
            const name = [p.first_name, p.last_name].filter(Boolean).join(" ") || p.email;
            return ask
              ? [{ ...ask, userId: p.id, clerkId: p.clerk_id, name: name || "A student" }]
              : [];
          })
        )
      ).flat()
    );
  return out;
}

/** Agrees to the date the student has now, once: access follows it from then on. `date` is the one the
 *  person was shown, so a yes is never given to another. Said again after it was given, it is fine. */
export async function keepProOpen(input: {
  clerkId: string;
  date: string;
  /** users.id of the tutor or admin who agrees. */
  by: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const ask = await dateAskOf(input.clerkId);
    if (!ask) return { ok: true };
    if (ask.date !== input.date)
      return { ok: false, error: "Their SAT date changed. Open this page again to see it." };
    const kept = await recordSatDateMove(untypedAdmin() as unknown as SupabaseClient, {
      clerkId: input.clerkId,
      from: ask.date,
      to: ask.date,
      agreedBy: input.by,
    });
    if (!kept) return { ok: false, error: "That didn't save. Try again." };
  } catch (e) {
    console.error("[keep-pro] could not agree to a date:", e);
    return { ok: false, error: "That didn't save. Try again." };
  }
  // a package that counts again ends the plan it had kept, as when a later date is saved
  await endKeptPlans(input.clerkId).catch((e: unknown) =>
    console.error("[keep-pro] ending a kept plan failed:", e)
  );
  return { ok: true };
}
