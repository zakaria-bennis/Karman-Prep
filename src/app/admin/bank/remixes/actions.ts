"use server";

// Taking a remix out of use, and putting one back. Writes question_remixes.status only: never the bank,
// never what a student was given or answered. Zod first, then the real admin role.
// Nothing is revalidated here: these pages are read fresh every time, and the screen that pressed asks
// for them again itself. Doing it here would hold the answer until the whole page was drawn.
import { z } from "zod";
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import { logAdmin } from "@/lib/admin/portal/activity";
import { adb } from "@/lib/admin/portal/db";
import { loadRemixPair, type RemixPair } from "@/lib/admin/portal/remixes";

type Result = { ok: true; message: string } | { ok: false; error: string };
const input = z.object({ remixId: z.string().uuid("That remix was not found.") });

async function move(
  raw: unknown,
  from: "ready" | "pulled",
  to: "ready" | "pulled"
): Promise<Result> {
  const v = input.safeParse(raw);
  if (!v.success) return { ok: false, error: "That remix was not found." };
  try {
    const admin = await requireAdmin();
    // only from the state the press expects, so a second press or an old page changes nothing
    const { data, error } = await adb()
      .from("question_remixes")
      .update({ status: to })
      .eq("id", v.data.remixId)
      .eq("status", from)
      .select("id");
    if (error) throw new Error(error.message);
    if (!data?.length)
      return {
        ok: false,
        error: to === "pulled" ? "It is out already." : "It is not one that was taken out.",
      };
    await logAdmin(
      admin,
      to === "pulled" ? "remix pulled" : "remix put back",
      `remix:${v.data.remixId}`,
      to === "pulled" ? "Pulled a remix" : "Put a remix back"
    );
    return {
      ok: true,
      message: to === "pulled" ? "Out. Nobody else gets it." : "Students can get it again.",
    };
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    console.error("[admin/remixes]", err);
    return { ok: false, error: "That did not go through. Nothing was changed." };
  }
}

/** Nobody else is given it; whoever has it already keeps their answer. */
export async function pullRemix(raw: unknown): Promise<Result> {
  return move(raw, "ready", "pulled");
}

export async function putRemixBack(raw: unknown): Promise<Result> {
  return move(raw, "pulled", "ready");
}

/** One remix beside the question it came from: read when its row is opened. Null when refused or gone. */
export async function remixPair(raw: unknown): Promise<RemixPair | null> {
  const v = input.safeParse(raw);
  if (!v.success) return null;
  try {
    await requireAdmin();
    return await loadRemixPair(v.data.remixId);
  } catch (err) {
    if (!(err instanceof AdminRequiredError)) console.error("[admin/remixes]", err);
    return null;
  }
}
