"use server";

// Applications to teach: move one along, keep a note on it, or delete it with its files. Zod first, then
// the real admin role; each writes one line to the founder's log. Nothing here emails the applicant.
import { z } from "zod";
import { logAdmin } from "@/lib/admin/portal/activity";
import { STATUS_WORD } from "@/lib/apply/rules";
import { decide, remove, saveNote } from "@/lib/apply/store";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import type { Result } from "../_portal/client";

async function run<S extends z.ZodType>(
  schema: S,
  input: unknown,
  work: (v: z.output<S>, admin: AdminUser) => Promise<Result>
): Promise<Result> {
  const v = schema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form." };
  try {
    return await work(v.data, await requireAdmin());
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    console.error("[admin/applications]", err instanceof Error ? err.message : err);
    return { ok: false, error: "That did not go through. Try again." };
  }
}

export async function decideApplication(input: unknown): Promise<Result> {
  return run(
    z.object({ id: z.uuid(), status: z.enum(["new", "call", "accepted", "declined"]) }),
    input,
    async ({ id, status }, admin) => {
      const name = await decide(id, status, admin.userId);
      if (!name) return { ok: false, error: "That application is not there any more." };
      await logAdmin(admin, "application", `apply:${id}`, `${name}: ${STATUS_WORD[status]}`);
      return { ok: true, message: `Moved to ${STATUS_WORD[status]}. Nothing was emailed.` };
    }
  );
}

export async function noteApplication(input: unknown): Promise<Result> {
  return run(
    z.object({ id: z.uuid(), note: z.string().trim().max(4000, "Keep the note shorter.") }),
    input,
    async ({ id, note }) => {
      await saveNote(id, note);
      return { ok: true, message: "Saved." };
    }
  );
}

export async function deleteApplication(input: unknown): Promise<Result> {
  return run(z.object({ id: z.uuid() }), input, async ({ id }, admin) => {
    await remove(id);
    // no name: the point of deleting is that nothing about them stays
    await logAdmin(admin, "application", `apply:${id}`, "An application was deleted");
    return { ok: true };
  });
}
