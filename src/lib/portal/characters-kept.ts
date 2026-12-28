/*
 * Server only. An unlocked character is the student's for good (founder, 2026-12-26). The server keeps it the moment it
 * sees the challenge met: when a set, a Daily 10 or an exam that can do it is finished, and on each of the student's own
 * portal loads, which also keeps what was met before this existed. The page never says what is unlocked, and nothing
 * takes one away.
 */
import "server-only";
import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { metNow, type CrewData } from "@/app/dashboard/student/_portal/characterProgress";
import type { PlayResult } from "@/lib/play/types";
import { STRONG_LEVEL } from "@/lib/play/mastery";
import { createAdminClient } from "@/lib/supabase/server";
import type { PortalData } from "./data";

/** Keeps every character whose challenge is met in this data and that is not kept yet. Nothing is kept while the
 *  progress or the rewards could not be read: what is missing there proves nothing. Never throws: the next load tries
 *  again. */
export async function keepMet(clerkId: string, data: CrewData & Pick<PortalData, "unread">) {
  if (data.unread?.some((part) => part === "progress" || part === "rewards")) return;
  const met = metNow(data).filter((face) => !data.rewards.unlocked.includes(face));
  if (!met.length) return;
  const db = createAdminClient() as unknown as SupabaseClient;
  const { error } = await db.rpc("portal_unlock", { p_student: clerkId, p_faces: met }).then(
    (r) => r,
    (e: unknown) => ({ error: e as { message?: string } })
  );
  if (error) console.error("[characters] not kept yet:", error.message);
}

/** Reads where the student stands now, and keeps what is met. */
export async function rememberCharacters(clerkId: string) {
  const [{ studentContextFor }, { loadPortalData, startPortalReads }] = await Promise.all([
    import("@/lib/student/context"),
    import("./load"),
  ]);
  const ctx = await studentContextFor(clerkId);
  if (!ctx) return;
  const early = startPortalReads(clerkId, Date.now(), true);
  await keepMet(clerkId, await loadPortalData(ctx, early, { sittings: "none" }));
}

/** The same, behind the answer the student is waiting for. */
export function rememberSoon(clerkId: string) {
  try {
    after(() =>
      rememberCharacters(clerkId).catch((e: unknown) =>
        console.error("[characters] not looked at:", e instanceof Error ? e.message : e)
      )
    );
  } catch {
    // not inside a request (a test or a script): the next portal load keeps them
  }
}

/** Whether a finished activity brought a skill to Gold: the one kind of progress that can be lost again. */
export const reachedGold = (play: Pick<PlayResult, "level" | "moves"> | undefined): boolean =>
  [play?.level, ...(play?.moves ?? [])].some((m) => !!m && m.to > m.from && m.to >= STRONG_LEVEL);
