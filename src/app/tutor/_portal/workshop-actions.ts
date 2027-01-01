"use server";

// A tutor says that a workshop they led was held, which makes its pay (src/lib/tutor-pay/workshops.ts). The admin's
// approval comes after.
import { z } from "zod";
import { sayHeld } from "@/lib/tutor-pay/workshops";
import { tutorWriter } from "@/lib/tutor-portal/access";
import type { Done } from "./actions";

const schema = z.object({ workshopId: z.string().uuid() });

export async function actionWorkshopHeld(input: z.infer<typeof schema>): Promise<Done> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That workshop wasn't found." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  try {
    const no = await sayHeld(caller.userId, parsed.data.workshopId);
    return no ? { ok: false, error: no } : { ok: true, value: undefined };
  } catch (e) {
    console.error("[tutor portal] a workshop was not kept as held:", (e as Error).message);
    return { ok: false, error: "That didn't save. Try again." };
  }
}
