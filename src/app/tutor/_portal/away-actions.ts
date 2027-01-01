"use server";

// Marking a student as away, and back again, from their page (Away.tsx).
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { tutorWriter, userIdOf } from "@/lib/tutor-portal/access";
import { whyNot } from "@/lib/tutor-portal/code-student";
import { setAway } from "@/lib/tutor-portal/away";
import { dayIn } from "@/lib/tutor-portal/paged";
import type { Done } from "./actions";

const input = z.object({
  clerkId: z.string().trim().min(1).max(128),
  /** The day they are back; null: they are back now. */
  until: z.iso.date().nullable(),
});

export async function actionSetAway(raw: z.infer<typeof input>): Promise<Done> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Pick the day they're back." };
  const { clerkId, until } = parsed.data;
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const now = Date.now();
  const today = dayIn(caller.zone, now);
  if (until !== null && until <= today)
    return { ok: false, error: "Pick a day after today, the day they're back." };
  if (until !== null && until > dayIn(caller.zone, now + 120 * 86_400_000))
    return { ok: false, error: "Pick a day in the next four months." };
  const no = await whyNot(caller, clerkId);
  if (no) return { ok: false, error: no };
  const student = await userIdOf(clerkId);
  if (!student || !(await setAway(caller.userId, student, until ?? today)))
    return { ok: false, error: "That didn't save. Try again." };
  revalidatePath("/tutor");
  return { ok: true, value: undefined };
}
