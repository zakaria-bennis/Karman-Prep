"use server";
/* The student's flashcards: what comes back and when, read when the cards open and saved as they are answered. */
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { addDayKey } from "@/lib/dates/calendar-days";
import { untypedAdmin } from "@/lib/school/db";
import { dayKey } from "@/lib/student/streak";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { cardById } from "./flashcards";
import { FURTHEST_DAYS, type CardStates } from "./returns";
import { readCardStates, writeCardStates } from "./returns-store";

const input = z.object({
  /** Whose cards the page thinks they are: a device can be shared. */
  who: z.string().min(1).max(100),
  cards: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        state: z
          .object({
            step: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
            due: z.iso.date().nullable(),
          })
          .refine((s) => (s.step === 3) === (s.due === null))
          .nullable(),
        at: z.number().int().positive(),
      })
    )
    .min(1)
    .max(100),
});

export type CardsRead =
  | { ok: true; who: string; states: CardStates; /** Somebody looking on. */ watching: boolean }
  | { ok: false };

export async function loadCardsAction(): Promise<CardsRead> {
  const { userId } = await safeAuth();
  if (!userId) return { ok: false };
  try {
    const { clerkId, isImpersonating } = await resolveEffectiveClerkId(userId);
    const states = await readCardStates(untypedAdmin(), clerkId);
    return { ok: true, who: clerkId, states, watching: isImpersonating };
  } catch (error) {
    console.error("[flashcards] could not read the cards", error);
    return { ok: false };
  }
}

/** `drop`: these answers can never be saved to this account, so the page lets go of them. */
export async function saveCardsAction(raw: unknown): Promise<{ ok: boolean; drop?: true }> {
  const { userId } = await safeAuth();
  if (!userId) return { ok: false };
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, drop: true };
  try {
    const { clerkId, isImpersonating } = await resolveEffectiveClerkId(userId);
    if (isImpersonating) return { ok: true };
    if (parsed.data.who !== clerkId) return { ok: false, drop: true };
    const now = Date.now();
    const last = addDayKey(dayKey(now), FURTHEST_DAYS + 1);
    const saves = parsed.data.cards
      .filter((c) => cardById(c.id) && (!c.state?.due || c.state.due <= last))
      // a device whose clock runs ahead does not shut out the answers after it
      .map((c) => ({ ...c, at: Math.min(c.at, now) }));
    if (saves.length) await writeCardStates(untypedAdmin(), clerkId, saves);
    return { ok: true };
  } catch (error) {
    console.error("[flashcards] could not save the cards", error);
    return { ok: false };
  }
}
