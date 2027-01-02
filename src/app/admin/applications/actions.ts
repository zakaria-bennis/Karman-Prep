"use server";

// Applications to teach: move one along, keep a note on it, or delete it with its files. Zod first, then
// the real admin role; each writes one line to the founder's log. Accept and Decline
// each email the applicant, because he pressed them; nothing else here does.
import { z } from "zod";
import { logAdmin } from "@/lib/admin/portal/activity";
import { STATUS_WORD } from "@/lib/apply/rules";
import { CHANGED } from "@/lib/admin/changed";
import { decide, openedAccount, remove, saveNote } from "@/lib/apply/store";
import { OPEN_DAYS } from "@/lib/apply/open-account";
import { isWaiting, sendOnce } from "@/lib/mail/again";
import { applicationAccepted, applicationDeclined } from "@/lib/mail/tutor";
import { appUrl } from "@/lib/reserve/notify";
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
      const who = await decide(id, status, admin.userId);
      if (!who) {
        const opened = status === "declined" ? await openedAccount(id) : null;
        return {
          ok: false,
          error:
            opened === "tutor"
              ? "They already opened their tutor account. To take it away, change their role in People."
              : opened === "closed"
                ? "Their tutor account is closed already, so there is nothing left to decline."
                : "It changed since this page was opened. Reload it.",
        };
      }
      await logAdmin(admin, "application", `apply:${id}`, `${who.name}: ${STATUS_WORD[status]}`);
      const moved = `Moved to ${STATUS_WORD[status]}.`;
      if (status !== "accepted" && status !== "declined")
        return { ok: true, message: `${moved} Nothing was emailed.` };
      const sent = await tell(id, status, who).catch((e: unknown) => {
        console.error("[admin/applications] email", e instanceof Error ? e.message : e);
        return "no" as const;
      });
      return {
        ok: true,
        message: `${moved} ${WENT[sent]}`,
      };
    }
  );
}

const WENT = {
  yes: "The email is on its way.",
  waits: "The email did not go yet. If it never does, Today says so.",
  no: "The email did not go, and it will not be tried again. Write to them yourself.",
};

/** Once for each time he decides: moved back to New and accepted again, they get a fresh link. */
async function tell(
  id: string,
  status: "accepted" | "declined",
  who: { name: string; email: string; at: string }
): Promise<keyof typeof WENT> {
  const first = who.name.trim().split(/\s+/)[0] || null;
  const key = `application:${id}:${status}:${who.at}`;
  const sent = await sendOnce({
    id: `tutor/application-${status}`,
    key,
    userId: null,
    to: who.email,
    mail:
      status === "accepted"
        ? applicationAccepted({ first, url: `${appUrl()}/join/teach`, days: OPEN_DAYS })
        : applicationDeclined({ first }),
  });
  if (sent) return "yes";
  return (await isWaiting(key)) ? "waits" : "no";
}

export async function noteApplication(input: unknown): Promise<Result> {
  return run(
    z.object({
      id: z.uuid(),
      note: z.string().trim().max(4000, "Keep the note shorter."),
      was: z.string(),
    }),
    input,
    async ({ id, note, was }) => {
      if (!(await saveNote(id, { note, was }))) return { ok: false, error: CHANGED };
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
