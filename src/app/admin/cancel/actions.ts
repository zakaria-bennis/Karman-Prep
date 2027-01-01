"use server";

// Canceling a Cohort seat or a Private package before its first class or session (lib/billing/cancel-seat.ts).
// Zod first, then the real admin role, then the work. It never refunds: the founder does that in Stripe.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import { CHECKOUT, CannotCancel, cancelSeat } from "@/lib/billing/cancel-seat";

type Result = { ok: true; message: string } | { ok: false; error: string };

const schema = z.object({
  checkout: z.string().regex(CHECKOUT, "That seat was not found."),
  why: z.string().trim().min(3, "Say why first.").max(300, "Keep it under 300 characters."),
  /** The cents to give back, as the page showed them. */
  shownBack: z.number().int().min(0),
});

export async function cancelSeatNow(input: unknown): Promise<Result> {
  const v = schema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form." };
  try {
    const message = await cancelSeat(await requireAdmin(), v.data);
    revalidatePath("/admin", "layout");
    return { ok: true, message };
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    if (err instanceof CannotCancel) return { ok: false, error: err.message };
    console.error("[admin/cancel]", err);
    return {
      ok: false,
      error: "The seat could not be read. Nothing was changed. Try again in a minute.",
    };
  }
}
