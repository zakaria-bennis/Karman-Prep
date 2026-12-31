"use client";
import { MATCHING_WORDS } from "@/lib/portal/placement-pending";

/** Whoever paid for a tutor waits for the founder to choose them: a class, or their own after the call. */
export function DoneSummary({ tier }: { tier: string }) {
  const waits = tier === "small_group" || tier === "private" || tier === "elite";
  return <p className="text-sm text-ivory">{waits ? MATCHING_WORDS : "You\u2019re all set."}</p>;
}
