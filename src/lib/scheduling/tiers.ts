// ============================================================
// Display names and caps for the scheduling codes still stored on
// `bookings.plan_tier` and `cohorts.tier`: small_group (the Cohort),
// private, elite. Those codes predate the plan ladder in
// src/lib/marketing/offer.ts (founder, 2026-11-08) and stay until
// the database is renamed. Never show a code, or an old plan name,
// to anyone: always go through tierLabel().
// ============================================================

import { MARCH_PROGRAM } from "@/lib/marketing/offer";

export type SchedulingTier = "small_group" | "private" | "elite";

const TIER_LABELS: Record<SchedulingTier, string> = {
  small_group: "Cohort",
  private: "Private tutoring",
  elite: "Private tutoring",
};

export function tierLabel(tier: SchedulingTier): string {
  return TIER_LABELS[tier];
}

/** For values read as plain strings (e.g. `subscriptions.tier`): the label
 *  for a scheduling code, otherwise the value unchanged. */
export function tierLabelOf(value: string): string {
  return Object.prototype.hasOwnProperty.call(TIER_LABELS, value)
    ? TIER_LABELS[value as SchedulingTier]
    : value;
}

/** Most students a Cohort class may hold: MARCH_PROGRAM.paidSeats. The
 *  database constraint `cohort_size_within_tier_cap` (migration
 *  20261108120000) must match. */
export const COHORT_CAP = MARCH_PROGRAM.paidSeats;

/** Most students any class may hold: the weekly live session (tier "group"). The same constraint says it. */
export const LARGEST_CLASS = 250;
