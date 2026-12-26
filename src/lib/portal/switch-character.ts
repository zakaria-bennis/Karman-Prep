/*
 * Whether a student may have a character with them: asked on the server when they switch, from the same
 * facts and by the same rule as the Rewards page (characterProgress.ts), so the two never disagree.
 */
import "server-only";
import { crewOf, isUnlocked } from "@/app/dashboard/student/_portal/characterProgress";
import { studentContextFor } from "@/lib/student/context";
import { loadPortalData } from "./load";

export async function characterIsUnlocked(
  clerkId: string,
  face: string,
  now: string
): Promise<boolean> {
  // everyone has Karman
  if (face === "fox") return true;
  const ctx = await studentContextFor(clerkId);
  if (!ctx) return false;
  const asked = crewOf(await loadPortalData(ctx), now).find((c) => c.face === face);
  return !!asked && isUnlocked(asked);
}
