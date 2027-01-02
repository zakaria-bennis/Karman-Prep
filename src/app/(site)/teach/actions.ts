"use server";

// Applying to teach at Karman (/teach). The first screen makes the application, and every change after it is saved. This
// browser holds its key in a cookie no script can read (apply/token.ts); every call here goes by that key and by nothing
// the page sends. The files go to /api/teach/part. Nobody is accepted or turned down here.
import { A_DAY, firstMissing, LINK_DAYS, PART, type At } from "@/lib/apply/rules";
import { beginFile, beginLesson, finish, newest, rowsOf, stopped } from "@/lib/apply/files";
import { keptOf, sentOf, type Kept, type Sent } from "@/lib/apply/kept";
import type { Shown } from "@/lib/apply/questions";
import type { Arrived } from "@/lib/apply/rules";
import {
  beginSchema,
  fileSchema,
  finishSchema,
  idSchema,
  lessonSchema,
  saveSchema,
  tokenSchema,
} from "@/lib/apply/schema";
import {
  begin,
  endLink,
  heldBy,
  isLink,
  makeLink,
  openLink,
  remove,
  save,
  submit,
  typedOf,
  type Application,
} from "@/lib/apply/store";
import { hashOf, heldHash, hold, letGo, linkUntil, newToken, pageToken } from "@/lib/apply/token";
import { hearBy, zoneOr } from "@/lib/apply/when";
import { sendMail } from "@/lib/mail/send";
import { applicationLink, applicationReceived } from "@/lib/mail/tutor";
import { TEACH_THANKS } from "@/lib/marketing/offer";
import { appUrl, later, referenceOf, tellFounder } from "@/lib/reserve/notify";
import { connectionRoomToday, roomToday } from "@/lib/security/day-limit";
import { actionIp, withinLimit } from "@/lib/security/rate-limit";

/** `many`: too often. `gone`: this browser has no open application. `tries`: as many as we take. `bad`: not a thing the
 *  page sends. */
type No = { ok: false; why: "many" | "gone" | "server" | "bad" | "tries" };
type Yes<T> = { ok: true } & T;
const no = (why: No["why"]): No => ({ ok: false, why });

async function tried<T>(
  what: string,
  limit: "form" | "ai",
  work: () => Promise<Yes<T> | No>
): Promise<Yes<T> | No> {
  try {
    if (!(await withinLimit(limit, await actionIp()))) return no("many");
    return await work();
  } catch (e) {
    console.error(`[teach] ${what}:`, e instanceof Error ? e.message : e);
    return no("server");
  }
}
/** The open application of this browser, and the hash of its key. */
async function mine(): Promise<{ app: Application & { guest: boolean }; held: string } | null> {
  const held = await heldHash();
  const app = held && (await heldBy(held));
  return app && app.status === "started" ? { app, held } : null;
}

/** The first screen: who they are. Makes the application, or changes the one this browser has open. */
export async function beginApplication(input: unknown): Promise<Yes<{ rev: number }> | No> {
  const v = beginSchema.safeParse(input);
  // a filled trap is a bot: it is told nothing useful
  if (!v.success) return no("bad");
  const a = v.data.answers as Parameters<typeof begin>[0];
  if (firstMissing(a, {}) === "you") return no("bad");
  return tried("begin", "form", async () => {
    const had = await mine();
    if (had) {
      const saved = await save(had.app.id, { rev: had.app.rev, step: "reach", answers: a });
      return saved ? { ok: true, rev: saved.now.rev } : no("gone");
    }
    const email = String(a.email).toLowerCase();
    if (
      !(await roomToday(`apply:${email}`, A_DAY.email)) ||
      !(await connectionRoomToday("apply-from", await actionIp(), A_DAY.connection))
    )
      return no("many");
    const key = newToken();
    const made = await begin(a, hashOf(key));
    await hold(key);
    return { ok: true, rev: made.rev };
  });
}

/** An answer, or a step. `kept` comes back when another window changed it meanwhile, and when it was sent there. */
export async function saveAnswers(
  input: unknown
): Promise<Yes<{ rev: number; kept: Kept | null }> | No> {
  const v = saveSchema.safeParse(input);
  if (!v.success) return no("bad");
  return tried("save", "ai", async () => {
    const held = await heldHash();
    const app = held && (await heldBy(held));
    if (!app) return no("gone");
    const saved = await save(app.id, { ...v.data, answers: v.data.answers as never });
    if (!saved) {
      const over = await heldBy(held);
      return over ? { ok: true, rev: 0, kept: await keptOf(over, over.guest) } : no("gone");
    }
    return {
      ok: true,
      rev: saved.now.rev,
      kept: saved.behind ? await keptOf(saved.now, app.guest) : null,
    };
  });
}

/** A place for a file that was chosen; its parts go to /api/teach/part. */
export async function placeFile(input: unknown): Promise<Yes<{ id: string; part: number }> | No> {
  const v = fileSchema.safeParse(input);
  if (!v.success) return no("bad");
  return tried("file", "ai", async () => {
    const own = await mine();
    if (!own) return no("gone");
    const row = await beginFile(own.app.id, v.data.kind, v.data.name);
    return row ? { ok: true, id: row.id, part: PART } : no("tries");
  });
}

/** Record was pressed, and it is recording: now a question is chosen, and written down with the time. */
export async function askQuestion(
  input: unknown
): Promise<Yes<{ id: string; part: number; question: Shown }> | No> {
  const v = lessonSchema.safeParse(input);
  if (!v.success) return no("bad");
  return tried("question", "ai", async () => {
    const own = await mine();
    if (!own) return no("gone");
    const given = await beginLesson(own.app.id, v.data.of);
    return given ? { ok: true, part: PART, ...given } : no("tries");
  });
}

/** Finish was pressed. What is left of the recording can come later. */
export async function stopLesson(input: unknown): Promise<Yes<object> | No> {
  const v = idSchema.safeParse(input);
  if (!v.success) return no("bad");
  return tried("stop", "ai", async () => {
    const own = await mine();
    if (!own) return no("gone");
    await stopped(own.app.id, v.data.id);
    return { ok: true };
  });
}

/** Every part is there. `problem`: what the file turned out to be. */
export async function wholeFile(
  input: unknown
): Promise<Yes<{ file: Arrived } | { problem: string }> | No> {
  const v = finishSchema.safeParse(input);
  if (!v.success) return no("bad");
  return tried("whole", "ai", async () => {
    const own = await mine();
    if (!own) return no("gone");
    const got = await finish(own.app.id, v.data.id, v.data.count);
    if (got === "gone") return no("gone");
    return typeof got === "string" ? { ok: true, problem: got } : { ok: true, file: got };
  });
}

/* ---------- a laptop ---------- */

/** A new private link; the one before it, and the laptop it was opened on, are let go. Only its hash stays here. */
export async function newLink(): Promise<Yes<{ token: string }> | No> {
  return tried("link", "ai", async () => {
    const own = await mine();
    if (!own) return no("gone");
    const token = newToken();
    const made = await makeLink(own.app.id, own.held, hashOf(token), linkUntil());
    return made ? { ok: true, token } : no("gone");
  });
}
export async function turnLinkOff(): Promise<Yes<object> | No> {
  return tried("link off", "ai", async () => {
    const own = await mine();
    if (!own) return no("gone");
    await endLink(own.app.id, own.held);
    return { ok: true };
  });
}
/** Only to the address in the application, and only its own link. */
export async function mailLink(input: unknown): Promise<Yes<object> | No> {
  const v = tokenSchema.safeParse(input);
  if (!v.success) return no("bad");
  return tried("mail link", "form", async () => {
    const own = await mine();
    if (!own || !(await isLink(own.app.id, hashOf(v.data.token)))) return no("gone");
    if (!(await roomToday(`apply-link:${own.app.email}`, A_DAY.links))) return no("many");
    const went = await sendMail(
      own.app.email,
      applicationLink({
        first: own.app.first_name,
        url: `${appUrl()}/teach#${v.data.token}`,
        days: LINK_DAYS,
      })
    );
    return went ? { ok: true } : no("server");
  });
}
/** The link was opened here. The first browser to open it is the only one. */
export async function takeLink(
  input: unknown
): Promise<Yes<{ kept: Kept | null }> | { ok: false; why: "used" | "over" | No["why"] }> {
  const v = tokenSchema.safeParse(input);
  if (!v.success) return { ok: false, why: "over" };
  let said: "used" | "over" | null = null;
  const r = await tried("open link", "ai", async () => {
    const key = newToken();
    const held = await heldHash();
    const got = await openLink(hashOf(v.data.token), held, hashOf(key));
    if (typeof got === "string") {
      said = got;
      return no("gone");
    }
    // the phone it was made on, or this laptop again: it holds its own key already
    const has = held ? await heldBy(held) : null;
    if (has?.id === got.app.id) return { ok: true, kept: await keptOf(got.app, has.guest) };
    await hold(key);
    return { ok: true, kept: await keptOf(got.app, true) };
  });
  return !r.ok && said ? { ok: false, why: said } : r;
}

/* ---------- the end ---------- */

/** Everything is checked again, both lessons and both files must have arrived, and it is sent: once. `missing` is the
 *  first screen that is not done. */
export async function sendApplication(): Promise<Yes<{ sent: Sent } | { missing: At }> | No> {
  return tried("send", "form", async () => {
    const held = await heldHash();
    const app = held && (await heldBy(held));
    if (!app) return no("gone");
    // pressed twice, or sent in the other window
    const already = app.status !== "started" && sentOf(app);
    if (already) return { ok: true, sent: already };
    const files = newest(await rowsOf(app.id));
    const missing = firstMissing(typedOf(app), files);
    if (missing) return { ok: true, missing };
    if (!(await roomToday(`apply-sent:${app.email}`, A_DAY.email))) return no("many");
    const went = await submit(app.id);
    if (!went) {
      const now = await heldBy(held);
      const sent = now && sentOf(now);
      return sent ? { ok: true, sent } : no("gone");
    }
    later(() => tell(went, Number(!!files.reading) + Number(!!files.math)));
    return { ok: true, sent: sentOf(went)! };
  });
}

async function tell(a: Application, lessons: number) {
  const from = [a.state, a.country].filter(Boolean).join(", ");
  await Promise.allSettled([
    tellFounder(
      `New application to teach: ${a.name}`,
      [
        `${a.name} applied to teach, from ${from}.`,
        `Hours a week: ${a.hours}`,
        `Can start: ${a.starts}`,
        `Email: ${a.email}`,
        `Phone: ${a.phone}`,
        "",
        `Their lessons, score report and resume: ${appUrl()}/admin/applications/${a.id}`,
      ],
      a.email
    ),
    sendMail(
      a.email,
      applicationReceived({
        first: a.first_name,
        lessons,
        hear: hearBy(a.submitted_at!, TEACH_THANKS.hearDays, zoneOr(a.zone)),
        reference: referenceOf(a.id),
        url: `${appUrl()}/teach/next#${pageToken(a.id)}`,
      })
    ).catch((e) => console.error("[teach] confirmation not sent:", (e as Error).message)),
  ]);
}

/** Start over: what they filled in is deleted, with its files. After sending, only this browser forgets it. */
export async function startOver(): Promise<Yes<object> | No> {
  return tried("start over", "ai", async () => {
    const own = await mine();
    if (own?.app.guest) return no("gone");
    if (own) await remove(own.app.id);
    await letGo();
    return { ok: true };
  });
}
