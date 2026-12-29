"use server";

// Applying to teach at Karman (/teach). Three calls: the first step makes the application, each file asks
// for the one place it may be sent to, and the last checks everything again and sends it. The files go
// straight from the browser to private storage, so a 50 MB video never passes through our server.
// The founder is emailed when one arrives; the applicant gets a confirmation. Nobody is accepted or turned
// down by anything here: a person decides, in /admin/applications.
import type { z } from "zod";
import { fileProblem, type ApplyFile } from "@/lib/apply/rules";
import { aboutSchema, fileSchema, ownSchema, teachingSchema } from "@/lib/apply/schema";
import { filesOf, isOpen, saveAbout, submit, uploadLink, type Own } from "@/lib/apply/store";
import { sendMail } from "@/lib/mail/send";
import { applicationReceived } from "@/lib/mail/tutor";
import { appUrl, later, referenceOf, tellFounder } from "@/lib/reserve/notify";
import { takeAsk } from "@/lib/question-ask/limit";
import { actionIp, withinLimit } from "@/lib/security/rate-limit";

export type Fields = Partial<Record<string, string>>;
type Bad = { ok: false; fields: Fields } | { ok: false; error: "server" | "many" | "gone" };

/** Applications begun in a day for one email address, and from one connection (a campus shares one). */
const A_DAY = { email: 5, connection: 40 };

/** Whether another application may begin today. A count that could not be read turns nobody away. */
async function roomToday(email: string): Promise<boolean> {
  const full = async (key: string, most: number) => {
    const taken = await takeAsk(key, most);
    return !taken.ok && taken.why === "limit";
  };
  const ip = await actionIp();
  return !(
    (await full(`apply:${email}`, A_DAY.email)) ||
    (ip !== "unknown" && (await full(`apply-from:${ip}`, A_DAY.connection)))
  );
}

const allowed = async () => withinLimit("form", await actionIp());

function fieldsOf(error: z.ZodError): Fields {
  const fields: Fields = {};
  for (const i of error.issues) fields[String(i.path[0] ?? "form")] ??= i.message;
  return fields;
}

const failed = (what: string, e: unknown): Bad => {
  console.error(`[apply] ${what}:`, e instanceof Error ? e.message : e);
  return { ok: false, error: "server" };
};

/** Step 1: who they are. Makes the application, or changes the one this browser began. */
export async function startApplication(
  input: Record<string, string>,
  was?: Own | null
): Promise<{ ok: true; own: Own } | Bad> {
  const parsed = aboutSchema.safeParse(input ?? {});
  if (!parsed.success) {
    const fields = fieldsOf(parsed.error);
    // a filled trap is a bot: it is told nothing useful
    return fields.website ? { ok: false, error: "server" } : { ok: false, fields };
  }
  if (!(await allowed())) return { ok: false, error: "many" };
  const own = ownSchema.safeParse(was);
  const { name, email, phone } = parsed.data;
  try {
    if (!(await roomToday(email.toLowerCase()))) return { ok: false, error: "many" };
    return {
      ok: true,
      own: await saveAbout({ name, email, phone }, own.success ? own.data : null),
    };
  } catch (e) {
    return failed("could not start", e);
  }
}

/** Where to send the resume or the video. */
export async function applicationUpload(
  who: Own,
  file: { kind: ApplyFile; size: number; type: string }
): Promise<{ ok: true; url: string } | Bad> {
  const own = ownSchema.safeParse(who);
  const f = fileSchema.safeParse(file);
  if (!own.success || !f.success) return { ok: false, error: "server" };
  const problem = fileProblem(f.data.kind, f.data);
  if (problem) return { ok: false, fields: { [f.data.kind]: problem } };
  if (!(await allowed())) return { ok: false, error: "many" };
  try {
    if (!(await isOpen(own.data))) return { ok: false, error: "gone" };
    return { ok: true, url: await uploadLink(own.data, f.data.kind) };
  } catch (e) {
    return failed("no upload link", e);
  }
}

/** The last step: everything is checked again, both files must have arrived, and it is sent. */
export async function sendApplication(
  who: Own,
  input: Record<string, string>,
  videoSeconds: number | null
): Promise<{ ok: true; reference: string } | Bad> {
  const own = ownSchema.safeParse(who);
  if (!own.success) return { ok: false, error: "gone" };
  const parsed = teachingSchema.safeParse(input ?? {});
  if (!parsed.success) return { ok: false, fields: fieldsOf(parsed.error) };
  if (!(await allowed())) return { ok: false, error: "many" };
  try {
    const there = await filesOf(own.data.id);
    const fields: Fields = {
      ...(there.has("resume") ? {} : { resume: "Add your resume as a PDF." }),
      ...(there.has("video") ? {} : { video: "Add your video. It's the part we look at most." }),
    };
    if (Object.keys(fields).length) return { ok: false, fields };
    const seconds =
      typeof videoSeconds === "number" && videoSeconds >= 0 && videoSeconds <= 600
        ? Math.round(videoSeconds)
        : null;
    const a = await submit(own.data, parsed.data, seconds);
    if (!a) return { ok: false, error: "gone" };
    const reference = referenceOf(a.id);
    later(() =>
      Promise.allSettled([
        tellFounder(
          `New application to teach: ${a.name}`,
          [
            `${a.name} (${a.occupation}) applied to teach ${a.subjects}.`,
            `SAT score: ${a.sat_score ?? "not given"}`,
            `Email: ${a.email}`,
            `Phone: ${a.phone ?? "not given"}`,
            "",
            `Their resume and video: ${appUrl()}/admin/applications/${a.id}`,
          ],
          a.email
        ),
        sendMail(
          a.email,
          applicationReceived({ first: a.name.split(" ")[0] || null, reference })
        ).catch((e) => console.error("[apply] confirmation not sent:", (e as Error).message)),
      ])
    );
    return { ok: true, reference };
  } catch (e) {
    return failed("could not send", e);
  }
}
