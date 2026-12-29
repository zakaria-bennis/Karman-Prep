"use server";

/*
 * Spending coins in the portal's Rewards, and dressing the character. Each action works only on
 * the signed-in student's own row (or an admin's own, trying the portal as themselves), reads their
 * balance on the server, and charges the price set in rewardsData.ts (his prices, 2026-11-16),
 * never one sent by the page. An admin previewing a student can look, never spend.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { fetchUserRole, resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { createAdminClient } from "@/lib/supabase/server";
import { BOX_PRICE, PASSES, UNSURE } from "@/app/dashboard/student/_portal/rewardsData";
import { randomPrize } from "./box-prize";
import { DEFAULT_TINT, TINT_IDS, TINT_PRICE, tintPassKey } from "./glass-tints";
import { PREVIEW } from "./own-student";
import { boughtKey, daysToNext, settledPasses, spentKey, waitWords } from "./pass-wait";
import { loadHeld, loadRewardRow } from "./rewards";
import { characterIsUnlocked } from "./switch-character";

export type SpendResult = { ok: true; coins: number; owned?: string[] } | Refused;

/** Nothing was given. `unsure`: the answer was lost on the way, so whether the coins were spent is
 *  not known, and the page reads the balance again (actionHeld). */
type Refused = { ok: false; error: string; owned?: string[]; unsure?: true };

const itemId = z
  .string()
  .min(1)
  .max(60)
  .regex(/^[a-z0-9-]+$/);

/** Who may spend: the signed-in student, or an admin signed in as themselves, on their own row.
 *  Anyone else is told why not, in the page's words (an admin previewing a student, or any other
 *  kind of account). */
async function spender(): Promise<{ ok: true; clerkId: string } | { ok: false; error: string }> {
  const { userId } = await safeAuth();
  if (!userId) return { ok: false, error: "Sign in as a student to spend coins." };
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(userId);
  if (isImpersonating) return { ok: false, error: PREVIEW };
  const role = await fetchUserRole(clerkId);
  if (role !== "student" && role !== "admin")
    return { ok: false, error: "Only a student account can spend coins." };
  return { ok: true, clerkId };
}

const SAY: Record<string, string> = {
  not_enough: "Not enough coins yet.",
  owned: "That one is already yours.",
  full: "Every box has been opened.",
  max: "You have as many as you can keep.",
  failed: "No coins were spent. Try again.",
};

type Spent = { ok: boolean; error?: string; coins?: number; owned?: string[] };

/** Charges `price` and applies the prize in one step in the database (portal_spend, migration
 *  20261122040100): the balance counts everything earned less everything spent, old boxes too,
 *  under the same lock, so the same coins are never spent twice. A
 *  refusal carries the database's own word for why (SAY's keys); "failed" when it answered with an
 *  error and kept nothing; "unsure" when no answer came back, and it may have been kept. */
async function charge(
  clerkId: string,
  price: number,
  prize: { owned?: string; pass?: string; passMax?: number }
): Promise<Spent> {
  const db = createAdminClient() as unknown as SupabaseClient;
  const { data, error } = await db.rpc("portal_spend", {
    p_student: clerkId,
    p_price: price,
    p_add_owned: prize.owned ?? null,
    p_pass: prize.pass ?? null,
    p_pass_max: prize.passMax ?? null,
  });
  if (error?.code) return { ok: false, error: "failed" };
  return error || !data ? { ok: false, error: "unsure" } : (data as Spent);
}

const NOT_SPENT = { ok: false, error: SAY.failed } as const;

/** A charge's answer, in the page's words. */
function said(r: Spent): SpendResult {
  if (r.error === "unsure") return { ok: false, error: UNSURE, unsure: true };
  if (!r.ok)
    return { ok: false, error: SAY[r.error ?? ""] ?? "No coins were spent.", owned: r.owned };
  return { ok: true, coins: r.coins ?? 0, owned: r.owned };
}

const spend = async (
  clerkId: string,
  price: number,
  prize: { owned?: string; pass?: string; passMax?: number }
): Promise<SpendResult> => said(await charge(clerkId, price, prize));

/** Chance for a box, from the platform's own source: a number from 0 up to, never reaching, 1. */
const chance = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;

/** How many times a box picks again when another tab won the same thing in the same moment. */
const BOX_TRIES = 4;

export type BoxResult = { ok: true; coins: number; owned: string[]; prizeId: string } | Refused;

/** Opens a box. What it gives is decided here, by chance, among the things the student has not
 *  won yet (box-prize.ts): the page sends nothing and shows only what comes back, so it never shows
 *  a prize that was not kept. The database keeps the prize and takes the price in one step, and
 *  refuses a thing already won, so two tabs opening at once each get a thing of their own. */
export async function actionOpenBox(): Promise<BoxResult> {
  const me = await spender();
  if (!me.ok) return me;
  const { clerkId } = me;
  const db = createAdminClient() as unknown as SupabaseClient;
  for (let tries = 0; tries < BOX_TRIES; tries++) {
    let owned: string[];
    try {
      owned = (await loadRewardRow(db, clerkId)).owned;
    } catch {
      return NOT_SPENT;
    }
    const prizeId = randomPrize(owned, chance);
    if (!prizeId) return { ok: false, error: SAY.full, owned };
    const r = await charge(clerkId, BOX_PRICE, { owned: prizeId });
    // another tab won this very thing a moment ago: nothing was charged, so pick again
    if (r.error === "owned") continue;
    const out = said(r);
    if (!out.ok) return out;
    return { ok: true, coins: out.coins, owned: out.owned ?? [...owned, prizeId], prizeId };
  }
  return NOT_SPENT;
}

/** What the student holds this moment, read again when an answer was lost on its way. */
export async function actionHeld(): Promise<
  { ok: true; coins: number; owned: string[]; passes: Record<string, number> } | { ok: false }
> {
  const me = await spender();
  if (!me.ok) return { ok: false };
  try {
    const db = createAdminClient() as unknown as SupabaseClient;
    return { ok: true, ...(await loadHeld(db, me.clerkId, Date.now())) };
  } catch {
    return { ok: false };
  }
}

/** How many times a purchase looks again when the student's row changed under it. */
const TURN_TRIES = 4;
type Turn = { ok: true; giveBack: () => Promise<unknown> } | { ok: false; error: string };

/** Marks now as the day a pass was bought, before its coins are taken: of two tabs buying at once, one marks and
 *  the other is told when the next is. The mark is written only on the passes as they were read. */
async function takeTurn(clerkId: string, name: string, everyDays: number): Promise<Turn> {
  const db = createAdminClient() as unknown as SupabaseClient;
  const write = (passes: Record<string, number>, over: Record<string, number>) =>
    db
      .from("portal_rewards")
      .update({ passes })
      .eq("student_id", clerkId)
      .eq("passes", JSON.stringify(over))
      .select("student_id");
  /** Takes the mark made at `at` off again, leaving a pass another tab bought meanwhile. */
  const unmark = async (at: number, before: Record<string, number>) => {
    for (let tries = 0; tries < TURN_TRIES; tries++) {
      const row = await loadRewardRow(db, clerkId).catch(() => null);
      if (row?.passes[boughtKey(name)] !== at) return;
      const back = { ...row.passes };
      for (const key of [boughtKey(name), spentKey(name)])
        if (key in before) back[key] = before[key];
        else delete back[key];
      const { data, error } = await write(back, row.passes);
      if (error || data?.length) return;
    }
  };
  for (let tries = 0; tries < TURN_TRIES; tries++) {
    const row = await loadRewardRow(db, clerkId).catch(() => null);
    if (!row) return NOT_SPENT;
    const now = Date.now();
    const held = settledPasses(row.passes, row.spent, now);
    const wait = daysToNext(name, everyDays, held, now);
    if (wait) return { ok: false, error: `You can buy the next one ${waitWords(wait)}.` };
    const marked = { ...held, [boughtKey(name)]: now, [spentKey(name)]: row.spent };
    const { data, error } = await write(marked, row.passes);
    if (error) return NOT_SPENT;
    if (data?.length) return { ok: true, giveBack: () => unmark(now, held) };
    // nothing kept yet for a student who never spent a coin: their row is made, then marked
    const made = await db
      .from("portal_rewards")
      .upsert({ student_id: clerkId }, { onConflict: "student_id", ignoreDuplicates: true });
    if (made.error) return NOT_SPENT;
  }
  return NOT_SPENT;
}

/** Buys a pass, up to as many as may be kept, and no sooner after the last than its card says. */
export async function actionBuyPass(input: { name: string }): Promise<SpendResult> {
  const { name } = z.object({ name: z.string().min(1).max(60) }).parse(input);
  const pass = PASSES.find((p) => p.name === name);
  if (!pass) return { ok: false, error: "No such pass." };
  const me = await spender();
  if (!me.ok) return me;
  const { clerkId } = me;
  const turn = pass.everyDays ? await takeTurn(clerkId, name, pass.everyDays) : null;
  if (turn && !turn.ok) return turn;
  const r = await spend(clerkId, pass.price, { pass: name, passMax: pass.bank });
  // refused: nothing was bought. Not known (`unsure`): the mark stays until it is (settledPasses)
  if (turn && !r.ok && !r.unsure) await turn.giveBack();
  return r;
}

/** Buys a glass tint (glass-tints.ts): held like a pass, one at most, at the one price kept there.
 *  Picking it is a Settings choice, saved with the others. */
export async function actionBuyTint(input: { id: string }): Promise<SpendResult> {
  const parsed = z.object({ id: z.enum(TINT_IDS) }).safeParse(input);
  if (!parsed.success || parsed.data.id === DEFAULT_TINT)
    return { ok: false, error: "No such glass." };
  const me = await spender();
  if (!me.ok) return me;
  const { clerkId } = me;
  const r = await spend(clerkId, TINT_PRICE, { pass: tintPassKey(parsed.data.id), passMax: 1 });
  return !r.ok && r.error === SAY.max ? { ...r, error: SAY.owned } : r;
}

/** What the character has on: only things the student has won. Writes only the outfit, and nothing at all
 *  when the student's things cannot be read. */
export async function actionWear(input: {
  outfit: Record<string, string | undefined>;
}): Promise<{ ok: boolean }> {
  const parsed = z
    .object({
      outfit: z.record(z.string().max(20), itemId.optional()),
    })
    .parse(input);
  const me = await spender();
  if (!me.ok) return { ok: false };
  const { clerkId } = me;
  const db = createAdminClient() as unknown as SupabaseClient;
  let owned: string[];
  try {
    owned = (await loadRewardRow(db, clerkId)).owned;
  } catch {
    return { ok: false };
  }
  const outfit = Object.fromEntries(
    Object.entries(parsed.outfit).filter(
      (e): e is [string, string] => typeof e[1] === "string" && owned.includes(e[1])
    )
  );
  const { error } = await db.from("portal_rewards").upsert({
    student_id: clerkId,
    outfit,
    updated_at: new Date().toISOString(),
  });
  return { ok: !error };
}

/** The character that comes along with the student everywhere: only one they have unlocked, worked out here
 *  the way Rewards shows it, never taken from the page. Writes only the face. */
export async function actionSwitchCharacter(input: { face: string }): Promise<{ ok: boolean }> {
  const parsed = z.object({ face: itemId }).safeParse(input);
  const me = parsed.success ? await spender() : null;
  if (!parsed.success || !me?.ok) return { ok: false };
  const { face } = parsed.data;
  const { clerkId } = me;
  const db = createAdminClient() as unknown as SupabaseClient;
  try {
    const row = await loadRewardRow(db, clerkId);
    if (row.face === face) return { ok: true };
    if (!(await characterIsUnlocked(clerkId, face, row))) return { ok: false };
  } catch {
    return { ok: false };
  }
  const { error } = await db
    .from("portal_rewards")
    .upsert({ student_id: clerkId, face, updated_at: new Date().toISOString() });
  return { ok: !error };
}
