// Server only. Access codes (founder, 2026-12-18): a code the founder gives to chosen testers; typed
// in Settings it gives the signed-in account a plan for free. The database keeps only the code's
// SHA-256 (public.access_codes), so the code is in no file, no page and no browser. A redemption is
// a plan grant (source "admin", sourceRef "code:<id>"), so getPlan reads it like any other, and the
// same account typing the same code again changes nothing.
import { z } from "zod";
import type { GrantResult, GrantPlanInput } from "@/lib/plans/resolve";

/** What the action accepts: the code as typed. */
export const redeemAccessCodeSchema = z.object({ code: z.string().trim().min(1).max(64) }).strict();

/** Capitals, with spaces and dashes taken out: "kp-ab12 cd" and "KPAB12CD" are the same code. */
export const normalizeCode = (code: string): string => code.toUpperCase().replace(/[\s-]+/g, "");

export async function hashCode(code: string): Promise<string> {
  const bytes = new TextEncoder().encode(normalizeCode(code));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export interface AccessCode {
  id: string;
  planId: "practice" | "pro";
  maxUses: number;
  grantDays: number | null;
  expiresAt: string | null;
  revokedAt: string | null;
}

export interface AccessCodeDeps {
  codeByHash(hash: string): Promise<AccessCode | null>;
  /** Accounts that hold or held a grant from this code, first come first; `ended` when it was taken back. */
  usersOf(codeId: string): Promise<{ userId: string; ended: boolean }[]>;
  /** Takes back this account's grant from the code. */
  takeBack(codeId: string, userId: string): Promise<void>;
  grant(input: GrantPlanInput): Promise<GrantResult>;
}

export type RedeemAccessResult =
  | { ok: true; planId: AccessCode["planId"]; endsAt: string | null }
  | { ok: false; reason: "unknown" | "used-up" };

const DAY = 86_400_000;

export async function redeemAccessCode(
  deps: AccessCodeDeps,
  input: { userId: string; code: string },
  now: Date = new Date()
): Promise<RedeemAccessResult> {
  const { code } = redeemAccessCodeSchema.parse({ code: input.code });
  const found = await deps.codeByHash(await hashCode(code));
  // a stopped or expired code answers as a wrong one: nothing is said about codes that exist
  if (
    !found ||
    found.revokedAt !== null ||
    (found.expiresAt !== null && Date.parse(found.expiresAt) <= now.getTime())
  )
    return { ok: false, reason: "unknown" };
  const users = await deps.usersOf(found.id);
  const mine = users.find((u) => u.userId === input.userId);
  // the founder ended it: typing the code again does not bring it back
  if (mine?.ended) return { ok: false, reason: "unknown" };
  if (!mine && users.length >= found.maxUses) return { ok: false, reason: "used-up" };
  const expiresAt =
    found.grantDays === null ? undefined : new Date(now.getTime() + found.grantDays * DAY);
  const { grant } = await deps.grant({
    userId: input.userId,
    planId: found.planId,
    source: "admin",
    sourceRef: `code:${found.id}`,
    expiresAt,
  });
  // several accounts can pass the count above at the same moment: counted again now that each is
  // written, only the first ones in keep theirs
  if (!mine) {
    const place = (await deps.usersOf(found.id)).findIndex((u) => u.userId === input.userId);
    if (place >= found.maxUses) {
      await deps.takeBack(found.id, input.userId);
      return { ok: false, reason: "used-up" };
    }
  }
  return { ok: true, planId: found.planId, endsAt: grant.expiresAt };
}
