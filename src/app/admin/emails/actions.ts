"use server";

// Emails: turn one on or off, see one, and send one to yourself. Zod first, then the real admin role. A switch
// writes one line to the founder's log. Turning one on writes to nobody about what already happened: the emails
// start from this moment (src/lib/mail/runs/run.ts).
import { z } from "zod";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import { logAdmin } from "@/lib/admin/portal/activity";
import { adb } from "@/lib/admin/portal/db";
import { drawMail } from "@/lib/mail/mail";
import { SAMPLES } from "@/lib/mail/samples";
import { sendMail } from "@/lib/mail/send";
import { SWITCHED, isMailId, type MailId } from "@/lib/mail/switches";
import { TIMED, isTimedId, timedOn } from "@/lib/mail/timed";

type Done<T = unknown> = ({ ok: true; message?: string } & T) | { ok: false; error: string };

const mailId = z.string().refine(isMailId, "That email was not found.");
const switchId = z
  .string()
  .refine((id) => isMailId(id) || isTimedId(id), "That email was not found.");
const sampleOf = (id: string) => SAMPLES.find((s) => `${s.to}/${s.id}` === id)!;

async function run<S extends z.ZodType, T>(
  schema: S,
  input: unknown,
  work: (v: z.output<S>, admin: AdminUser) => Promise<Done<T>>,
  failed = "That did not go through. Nothing was changed."
): Promise<Done<T>> {
  const v = schema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form." };
  try {
    return await work(v.data, await requireAdmin());
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    console.error("[admin/emails]", err);
    return { ok: false, error: failed };
  }
}

/** Sends the state he chose, never a flip. Turned on again while on, it keeps the day it began. */
export async function switchEmail(input: unknown): Promise<Done> {
  return run(z.object({ id: switchId, on: z.boolean() }), input, async ({ id, on }, admin) => {
    const db = adb();
    if (isTimedId(id)) {
      if ((await timedOn())[id] === on) return { ok: true };
    } else {
      const had = await db.from("mail_switches").select("is_on").eq("mail", id).maybeSingle();
      if (had.error) throw new Error(had.error.message);
      if (((had.data as { is_on: boolean } | null)?.is_on ?? false) === on) return { ok: true };
    }
    const { error } = await db.from("mail_switches").upsert(
      {
        mail: id,
        is_on: on,
        changed_at: new Date().toISOString(),
        changed_by: admin.userId,
      },
      { onConflict: "mail" }
    );
    if (error) throw new Error(error.message);
    const when = isTimedId(id) ? `${TIMED[id].name} (${TIMED[id].to})` : sampleOf(id).when;
    await logAdmin(
      admin,
      on ? "email on" : "email off",
      `mail:${id}`,
      `Turned ${on ? "on" : "off"} the email: ${when}`
    );
    return { ok: true };
  });
}

/** The email as its reader sees it, about an invented student. */
export async function seeEmail(input: unknown): Promise<Done<{ html: string }>> {
  return run(
    z.object({ id: mailId }),
    input,
    async ({ id }) => ({
      ok: true,
      html: drawMail(sampleOf(id).mail, { stop: SWITCHED[id as MailId].stop ? "#" : undefined })
        .html,
    }),
    "The email could not be shown. Close it and open it again."
  );
}

/** The same one, to the address of whoever pressed. */
export async function sendMeEmail(input: unknown): Promise<Done> {
  return run(
    z.object({ id: mailId }),
    input,
    async ({ id }, admin): Promise<Done> => {
      const { data, error } = await adb()
        .from("users")
        .select("email")
        .eq("id", admin.userId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      const to = (data as { email: string | null } | null)?.email;
      if (!to) return { ok: false, error: "Your account has no email address." };
      // one that advertises may always be seen by whoever decides about it
      if (!(await sendMail(to, { ...sampleOf(id).mail, offer: undefined })))
        return { ok: false, error: "Email is not set up here, so nothing was sent." };
      return { ok: true, message: `Sent to ${to}.` };
    },
    "The email could not be sent. Try again in a moment."
  );
}
