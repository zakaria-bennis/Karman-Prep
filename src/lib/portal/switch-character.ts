/*
 * Whether a student may have a character with them: asked on the server when they switch, from the same
 * facts and by the same rule as the Rewards page (characterProgress.ts), so the two never disagree.
 */
import "server-only";
import { crewOf, isUnlocked } from "@/app/dashboard/student/_portal/characterProgress";
import { studentContextFor } from "@/lib/student/context";
import { keepMet } from "./characters-kept";
import { loadPortalData, startPortalReads } from "./load";
import type { RewardRow } from "./rewards";

export async function characterIsUnlocked(
  clerkId: string,
  face: string,
  row: Pick<RewardRow, "face" | "unlocked">
): Promise<boolean> {
  // everyone has Karman, and one unlocked before is theirs for good
  if (face === "fox" || row.unlocked.includes(face)) return true;
  const ctx = await studentContextFor(clerkId);
  if (!ctx) return false;
  const data = await loadPortalData(ctx, startPortalReads(clerkId, Date.now(), true), {
    sittings: "none",
  });
  await keepMet(clerkId, data);
  const asked = crewOf(data, row.face).find((c) => c.face === face);
  return !!asked && isUnlocked(asked);
}
