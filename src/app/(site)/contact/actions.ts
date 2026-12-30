"use server";

// A message from the Contact page (ContactChat.tsx). It is checked again here, sorted into one of
// the page's four subjects (lib/contact/sort.ts) and emailed to that subject's address, with the visitor as the
// reply address. Nothing is stored, and nothing is sent to the visitor: a form that
// emails whatever address is typed into it can be used to bother strangers. The page says "Sent" only once the
// email provider has taken it.
import { createHash } from "node:crypto";
import { z } from "zod";
import { DESKS, SUBJECTS, sortMessage, type Subject } from "@/lib/contact/sort";
import { FROM, resend } from "@/lib/integrations/resend/client";
import { sendCheckedEmail } from "@/lib/integrations/resend/send-checked-email";
import { captured } from "@/lib/mail/capture";
import {
  CONTACT_RULES,
  type ContactField,
  type ContactProblem,
} from "@/lib/marketing/contact-rules";
import { savedName } from "@/lib/marketing/lead-rules";
import { actionIp, withinLimit } from "@/lib/security/rate-limit";

export type ContactProblems = Partial<Record<ContactField, ContactProblem>>;

export type ContactResult =
  | { ok: true }
  | { ok: false; fields: ContactProblems }
  | { ok: false; error: "server" | "many" };

const FIELDS = ["name", "email", "message"] as const;

const schema = z.object({
  name: z.string().max(400).transform(savedName),
  email: z
    .string()
    .max(400)
    .transform((v) => v.trim().toLowerCase()),
  message: z
    .string()
    // control characters go, line breaks and tabs stay
    .transform((v) =>
      v
        .replace(/\r\n?/g, "\n")
        .replace(/[^\P{Cc}\n\t]/gu, "")
        .trim()
    ),
  /** One name per message, made on the visitor's screen: a second try never arrives twice. */
  id: z.string().regex(/^[\w-]{8,64}$/),
  /** A hidden field people never see; anything in it means a bot filled the form. */
  company: z.string().optional(),
});

/** The provider already took this message under its key, with something in it different. */
const takenAlready = (e: unknown) =>
  e instanceof Error &&
  (e.cause as { name?: string } | undefined)?.name === "invalid_idempotent_request";

export async function sendContact(input: Record<string, string>): Promise<ContactResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "server" };
  // a filled trap gets the same quiet "sent" a person gets, so the bot learns nothing
  if (parsed.data.company) return { ok: true };
  const fields: ContactProblems = {};
  for (const k of FIELDS) {
    const wrong = CONTACT_RULES[k](parsed.data[k]);
    if (wrong) fields[k] = wrong;
  }
  if (Object.keys(fields).length) return { ok: false, fields };
  if (!(await withinLimit("form", await actionIp()))) return { ok: false, error: "many" };

  const { name, email, message, id } = parsed.data;
  const lines = [`${name} (${email}) wrote on the Contact page:`, "", message];
  const sorted = await sortMessage(message);
  const title = (s: Subject) => `${DESKS[s].label}: message from ${name}`;
  try {
    if (await captured(title(sorted), lines, DESKS[sorted].to)) return { ok: true };
    const inbox = process.env.ADMIN_NOTIFICATION_EMAIL;
    if (!inbox || !process.env.RESEND_API_KEY) throw new Error("the admin inbox is not set up");
    const once = createHash("sha256").update([id, name, email, message].join("\n")).digest("hex");
    const sendAs = (s: Subject) =>
      sendCheckedEmail(
        resend,
        {
          from: FROM,
          to: DESKS[s].to,
          // the four addresses only forward, and mail from our own sender is not proven to get through them.
          // Until it is, the inbox every message reached before gets a copy (2026-12-29)
          bcc: inbox,
          replyTo: email,
          subject: title(s),
          text: `${lines.join("\n")}\n`,
        },
        { idempotencyKey: `contact/${once}` }
      );
    // A second try may be sorted differently, and the provider refuses one key with two different emails. The
    // first try was then one of the other subjects: asked for as it was, the provider answers that it has it,
    // and nothing is sent twice
    const tries = [sorted, ...SUBJECTS.filter((s) => s !== sorted)];
    for (const [i, s] of tries.entries()) {
      try {
        await sendAs(s);
        break;
      } catch (e) {
        if (!takenAlready(e) || i === tries.length - 1) throw e;
      }
    }
    return { ok: true };
  } catch (e) {
    console.error("[contact] not sent:", e instanceof Error ? e.message : "unknown");
    return { ok: false, error: "server" };
  }
}
