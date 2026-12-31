import "server-only";
// What the portal's pages read when they open, for GET /api/play/state. These were server actions,
// and Next.js runs a page's actions one at a time, so a Start tapped while one was still reading
// waited behind it (start speed, 2026-12-04). A plain GET is not queued.
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { livePracticeFor, type LivePractice } from "@/lib/school/practice";
import type { PlayScope, TrialScope } from "../types";
import { endlessBest } from "./play-runs";
import { saverOffer, type SaverOffer } from "./saver";
import { trialStanding } from "./trials";

/** The Second chances a student holds (bought on Rewards). */
export async function secondChancesOf(clerkId: string): Promise<number> {
  const { data } = await (createAdminClient() as unknown as SupabaseClient)
    .from("portal_rewards")
    .select("passes")
    .eq("student_id", clerkId)
    .maybeSingle();
  const passes = (data as { passes?: Record<string, number> } | null)?.passes ?? {};
  return passes["Second chance"] ?? 0;
}

export type PageReads = {
  "saver-offer": SaverOffer | null;
  "second-chances": number;
  /** The practice the student's class is in now. */
  "class-practice": LivePractice | null;
  "endless-best": Awaited<ReturnType<typeof endlessBest>>;
  "trial-standing": Awaited<ReturnType<typeof trialStanding>>;
};

export type PageRead =
  | { what: "saver-offer" }
  | { what: "second-chances" }
  | { what: "class-practice" }
  | { what: "endless-best"; scope: PlayScope }
  | { what: "trial-standing"; scope: TrialScope };

export async function readForPage(
  clerkId: string,
  read: PageRead
): Promise<PageReads[PageRead["what"]]> {
  switch (read.what) {
    case "saver-offer":
      return saverOffer(clerkId);
    case "second-chances":
      return secondChancesOf(clerkId);
    case "class-practice":
      return livePracticeFor(clerkId);
    case "endless-best":
      return endlessBest(clerkId, read.scope);
    case "trial-standing":
      return trialStanding(clerkId, read.scope);
  }
}
