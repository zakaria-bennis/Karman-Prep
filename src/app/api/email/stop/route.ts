// GET  /api/email/stop?k=&u=&s=   asks once, since mail scanners open every link by themselves
// POST the same address            stops that email; the mail app's own Unsubscribe button posts here too
// The signature in the link is the credential (src/lib/email-stop/link.ts).
import { readStopLink, type EmailKind } from "@/lib/email-stop/link";
import { saveDailyEmailChoice } from "@/lib/parent/daily-email-settings";
import { resumeUpdates, stopUpdates, stoppedBy } from "@/lib/mail/stops";
import { stopSessionReminders } from "@/lib/session-reminders/settings";
import { stopStudentEmail } from "@/lib/student-email/settings";

export const runtime = "nodejs";

const page = (body: string, status = 200) =>
  new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><meta name="color-scheme" content="light dark"><title>Karman emails</title><style>body{margin:0;background:#f5f5f4;color:#1c1917;font:16px/24px 'Hanken Grotesk',Arial,sans-serif}button{min-height:44px;padding:0 24px;border:0;border-radius:22px;background:#1c1917;color:#fff;font:600 16px 'Hanken Grotesk',Arial,sans-serif;cursor:pointer}@media (prefers-color-scheme:dark){body{background:#12151c;color:#f6f1e8}button{background:#f6f1e8;color:#1c1917}}</style></head><body><main style="max-width:420px;margin:64px auto;padding:0 24px"><a href="/"><img src="/brand/karman-logo-email.png" alt="Karman" width="120" style="display:block;margin:0 0 32px"></a>${body}</main></body></html>`,
    {
      status,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "referrer-policy": "no-referrer",
      },
    }
  );
const title = (text: string) =>
  `<h1 style="margin:0 0 16px;font:400 28px/36px 'Young Serif',Georgia,serif">${text}</h1>`;

const STOP: Record<EmailKind, (userId: string) => Promise<void>> = {
  "student-daily": stopStudentEmail,
  "parent-daily": (userId) => saveDailyEmailChoice(userId, null),
  "session-reminder": stopSessionReminders,
  updates: stopUpdates,
};
/** What the page calls it: "Stop the daily email?", "The daily email is off" */
const NAME: Record<EmailKind, string> = {
  "student-daily": "daily email",
  "parent-daily": "daily email",
  "session-reminder": "session reminder",
  updates: "news and reminders",
};
const BACK: Record<EmailKind, string> = {
  "student-daily": "Your study plan is still in your portal every day.",
  "parent-daily": "You can turn it back on in your parent portal, under Account.",
  "session-reminder": "Your sessions are still in your portal.",
  updates: "You still get the ones about payments, sessions and your account.",
};

/** "The daily email is off", "News and reminders are off". */
const now = (kind: EmailKind, how: string) =>
  kind === "updates" ? `News and reminders are ${how}` : `The ${NAME[kind]} is ${how}`;

const read = (req: Request) => readStopLink(new URL(req.url).searchParams, process.env.CRON_SECRET);
const broken = () =>
  page(`${title("This link doesn&rsquo;t work")}<p>Open it again from the email.</p>`, 400);

const press = (label: string, on = false) =>
  `<form method="post">${on ? '<input type="hidden" name="on" value="1">' : ""}<button>${label}</button></form>`;
/** It is off; the progress emails have no setting in a portal that turns all of them on again, so that is here. */
const off = (kind: EmailKind) =>
  page(
    `${title(now(kind, "off"))}<p style="margin:0 0 24px">${BACK[kind]}</p>${kind === "updates" ? press("Turn them back on", true) : ""}`
  );

export async function GET(req: Request) {
  const who = read(req);
  if (!who) return broken();
  // one already stopped says so; when that cannot be read, asking again does no harm
  if (who.kind === "updates" && (await stoppedBy(who.userId).catch(() => null)) === "all")
    return off(who.kind);
  // one link stops them all: said before the press, with what goes on
  const all =
    who.kind === "updates"
      ? `<p style="margin:0 0 24px">All of them stop, not only the one you opened. ${BACK.updates}</p>`
      : "";
  return page(
    `${title(`Stop ${all ? "" : "the "}${NAME[who.kind]}?`)}${all}${press(all ? "Stop them" : "Stop the email")}`
  );
}

export async function POST(req: Request) {
  const who = read(req);
  if (!who) return broken();
  // a mail app's own button posts "List-Unsubscribe=One-Click": only our form asks for it back
  const on = who.kind === "updates" && (await req.formData().catch(() => null))?.get("on") === "1";
  try {
    if (on) {
      await resumeUpdates(who.userId);
      return page(title(now(who.kind, "back on")));
    }
    await STOP[who.kind](who.userId);
  } catch (error) {
    console.error("[email-stop] could not save", error);
    return page(
      `${title("That didn&rsquo;t save")}<p>Go back and press the button again.</p>`,
      500
    );
  }
  return off(who.kind);
}
