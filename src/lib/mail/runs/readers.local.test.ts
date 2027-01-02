// Every email's reader against the LOCAL database: that its reads name real tables and columns, and that what it
// writes has no empty facts. Nothing is sent, and the rows
// it writes it takes out again. Runs only when MAILS_LOCAL=1 and the Supabase URL is this
// machine's own; MAILS_SHOW=1 prints what each one would send:
//   MAILS_LOCAL=1 NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_SERVICE_ROLE_KEY=... \
//     npx vitest run mail/runs/readers.local
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { untypedAdmin } from "@/lib/school/db";
import { drawMail } from "../mail";
import type { MailId } from "../switches";
import { DAY, ago } from "./kit";
import { READERS, runMails } from "./run";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const local = process.env.MAILS_LOCAL === "1" && /^http:\/\/(127\.0\.0\.1|localhost):/.test(url);
/** The moments that open every window: this week's afternoon and evening, Sunday evening, and the SAT's own days. */
const MOMENTS = (
  process.env.MAILS_AT ??
  "2026-12-23T12:20Z,2026-12-23T17:00Z,2026-12-23T22:30Z,2026-12-28T00:00Z,2027-02-27T23:00Z,2027-03-06T00:00Z,2027-03-06T22:00Z,2027-03-19T17:00Z"
)
  .split(",")
  .map((s) => new Date(s));

describe.runIf(local)("each reader, on the local database", () => {
  const seen: string[] = [];
  afterAll(() => {
    if (process.env.MAILS_SHOW) console.info(seen.join("\n"));
  });
  it.each(Object.keys(READERS) as MailId[])(
    "%s",
    async (id) => {
      let due = 0;
      for (const now of MOMENTS)
        for (const d of await READERS[id]!({ db: untypedAdmin(), now, since: ago(now, DAY) })) {
          due += 1;
          const mail = "write" in d ? await d.write() : d.mail;
          if (!mail) continue;
          const { subject, text } = drawMail(mail);
          expect(`${subject} ${text}`).not.toMatch(/undefined|null|NaN|Invalid Date|\[object/);
          seen.push(
            `${id} | ${d.to ? "to someone" : "NO ADDRESS"} | ${d.about}\n   ${subject}\n   ${text.replace(/\s+/g, " ").slice(0, 330)}`
          );
        }
      seen.push(`${id}: ${due}`);
    },
    60_000
  );

  it("sends each one once, and only while its switch is on", async () => {
    const db = untypedAdmin();
    const { data: set } = await db.from("mail_switches").select("mail").limit(1);
    if (set?.length) return; // someone's own switches are set here: leave them alone
    const id = "tutor/tutor-booked";
    const dir = await mkdtemp(join(tmpdir(), "mails-"));
    vi.stubEnv("DEV_MAIL_LOG", join(dir, "mail.jsonl"));
    const now = new Date("2026-12-23T22:30Z");
    try {
      expect(await runMails(now)).toEqual({ sent: 0, failed: 0 });
      await db
        .from("mail_switches")
        .insert({ mail: id, is_on: true, changed_at: "2026-12-01T00:00Z" });
      const due = await READERS[id]!({ db, now, since: ago(now, DAY) });
      expect(await runMails(now)).toEqual({ sent: due.length, failed: 0 });
      expect(await runMails(now)).toEqual({ sent: 0, failed: 0 });
    } finally {
      vi.unstubAllEnvs();
      await db.from("mail_switches").delete().eq("mail", id);
      await db.from("mail_log").delete().eq("mail", id);
      await rm(dir, { recursive: true });
    }
  }, 60_000);
});
