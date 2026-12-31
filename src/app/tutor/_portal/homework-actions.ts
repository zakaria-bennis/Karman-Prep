"use server";

// Assign all, on the tutor's Homework page: each student is given what the page showed for them
// (src/lib/tutor-portal/homework-offers.ts, which says why it is safe to press twice).
import { z } from "zod";
import { skill72 } from "@/lib/skills/ids72";
import { teachable, tutorWriter } from "@/lib/tutor-portal/access";
import { PLAN_ENDED } from "@/lib/tutor-portal/give-words";
import { OFFER_MAX } from "@/lib/tutor-portal/homework-list";
import { giveOffers, type OffersGiven } from "@/lib/tutor-portal/homework-offers";
import { dayIn } from "@/lib/tutor-portal/paged";
import { LIST_MAX } from "@/app/api/tutor/homework/most";
import type { Done } from "./actions";

const giveSchema = z.object({
  offers: z
    .array(
      z.object({
        clerkId: z.string().min(1).max(64),
        sets: z
          .array(
            z.object({
              skillId: z.string().refine((id) => !!skill72(id)),
              dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            })
          )
          .min(1)
          .max(OFFER_MAX)
          .refine((sets) => new Set(sets.map((x) => x.skillId)).size === sets.length),
      })
    )
    .min(1)
    .max(LIST_MAX),
});

export async function actionGiveOffers(
  input: z.infer<typeof giveSchema>
): Promise<Done<OffersGiven>> {
  const parsed = giveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That homework couldn't be assigned." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const { offers } = parsed.data;
  const yearOut = dayIn("UTC", Date.now() + 365 * 86_400_000);
  if (offers.some((o) => o.sets.some((x) => x.dueOn > yearOut)))
    return { ok: false, error: "Pick a due date within a year." };
  const done = await giveOffers(caller, offers);
  if (!done) return { ok: false, error: "Nothing was assigned. Try again." };
  // nobody, though they are on the code: the plan has ended
  const asked = offers.map((o) => o.clerkId);
  if (
    caller.kind === "affiliate" &&
    done.left.length === asked.length &&
    done.left.every((l) => l.why === "roster") &&
    (await teachable(caller, asked)).length
  )
    return { ok: false, error: PLAN_ENDED };
  return { ok: true, value: done };
}
