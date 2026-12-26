"use server";

// /admin/ai: who has each part of the AI, and what the founder decides about an answer a student doubted.
// Zod first, then the real admin role. Nothing is revalidated here: these pages are read fresh every time,
// and the screen that pressed asks for them again itself.
import { z } from "zod";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import { AI_PARTS, canTry, keyOf, WHO_WORDS } from "@/lib/ai/parts";
import { setSwitch } from "@/lib/ai/switches";
import { logAdmin } from "@/lib/admin/portal/activity";
import type { Shown } from "@/lib/admin/portal/as-student";
import { doubtShown } from "@/lib/admin/portal/doubt-shown";
import { remapLetterMentions } from "@/lib/quiz/shuffle";
import { decideDoubt } from "@/lib/question-ask/doubts";
import { PART_NAMES } from "./words";

type Done = { ok: true; message?: string } | { ok: false; error: string };

async function run<S extends z.ZodType>(
  schema: S,
  raw: unknown,
  work: (v: z.output<S>, admin: AdminUser) => Promise<Done>
): Promise<Done> {
  const v = schema.safeParse(raw);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form." };
  try {
    return await work(v.data, await requireAdmin());
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    console.error("[admin/ai]", err);
    return { ok: false, error: "That did not go through. Nothing was changed." };
  }
}

const switchInput = z
  .object({ part: z.enum(AI_PARTS), who: z.enum(["off", "staff", "everyone"]) })
  .refine((v) => v.who !== "staff" || canTry(v.part), "This one is off, or on for everyone.");

/** Sends the state he chose, never a flip. */
export async function switchAi(raw: unknown): Promise<Done> {
  return run(switchInput, raw, async ({ part, who }, admin) => {
    await setSwitch(part, who, admin.clerkId);
    await logAdmin(admin, "ai switch", keyOf(part), `${PART_NAMES[part]}: ${WHO_WORDS[who]}`);
    return { ok: true };
  });
}

const decision = z
  .object({
    reportId: z.string().uuid("That answer was not found."),
    karmanWas: z.enum(["wrong", "right"]),
    words: z.string().trim().max(600, "Keep it under 600 letters.").default(""),
  })
  .refine((v) => v.karmanWas === "right" || v.words, "Say what is right first.");

export async function decideAnswer(raw: unknown): Promise<Done> {
  return run(decision, raw, async ({ reportId, karmanWas, words }, admin) => {
    const said = { student: words || null, tutor: words || null };
    if (karmanWas === "wrong") {
      // he reads that student's letters; the tutor is told in the question's own
      const theirs = await doubtShown(reportId);
      if (!theirs) return { ok: false, error: "The question didn\u2019t load. Try again." };
      if (theirs.map) said.tutor = remapLetterMentions(words, theirs.map.original);
    }
    if (!(await decideDoubt(reportId, karmanWas, said, admin.clerkId)))
      return { ok: false, error: "This one was decided already." };
    return { ok: true };
  });
}

/** The question a doubted answer was about, as that student had it. Null when refused or gone. */
export async function doubtedQuestion(raw: unknown): Promise<Shown | null> {
  const v = z.object({ reportId: z.string().uuid() }).safeParse(raw);
  if (!v.success) return null;
  try {
    await requireAdmin();
    return (await doubtShown(v.data.reportId))?.shown ?? null;
  } catch (err) {
    if (!(err instanceof AdminRequiredError)) console.error("[admin/ai]", err);
    return null;
  }
}
