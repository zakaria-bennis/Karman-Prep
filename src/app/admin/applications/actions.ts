"use server";

// Applications to teach: the three rounds (src/lib/apply/rounds.ts), his notes, and deleting one with its files. Zod
// first, then the real admin role; each press that changes where somebody stands writes one line to the founder's log.
// An email goes only from the presses that say so. No press here pays anybody: a gift card is only marked as sent.
import { z } from "zod";
import { logAdmin } from "@/lib/admin/portal/activity";
import { OPEN_DAYS } from "@/lib/apply/open-account";
import { okStart, STATUS_WORD } from "@/lib/apply/rules";
import {
  ask,
  bringBack,
  decide,
  held,
  markCard,
  saveInterview,
  saveScore,
  through,
} from "@/lib/apply/rounds";
import {
  cardsOf,
  getApplication,
  openedAccount,
  remove,
  saveNote,
  type Application,
} from "@/lib/apply/store";
import { pageToken } from "@/lib/apply/token";
import { dateOnly } from "@/lib/apply/when";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import { isWaiting, sendOnce } from "@/lib/mail/again";
import type { Mail } from "@/lib/mail/mail";
import {
  applicationAccepted,
  applicationDeclined,
  applicationDone,
  applicationInvite,
  applicationThrough,
} from "@/lib/mail/tutor";
import { formatPrice, TEACH_THANKS } from "@/lib/marketing/offer";
import { appUrl } from "@/lib/reserve/notify";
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
const CHANGED: Result = {
  ok: false,
  error: "It changed since this page was opened. Reload it.",
};
const byId = z.object({ id: z.uuid() });
const round = z.enum(["call", "exam"]);
const NAME = { call: "teaching call", exam: "exam" } as const;
const note = (admin: AdminUser, a: Application, words: string) =>
  logAdmin(admin, "application", `apply:${a.id}`, `${a.name}: ${words}`);

const WENT = {
  yes: "The email is on its way.",
  waits: "The email did not go yet. If it never does, Today says so.",
  no: "The email did not go, and it will not be tried again. Write to them yourself.",
};
/** Once for each `key`: a press that comes twice writes to them once. */
async function tell(a: Application, id: string, key: string, mail: Mail): Promise<string> {
  const full = `application:${a.id}:${key}`;
  try {
    const sent = await sendOnce({ id: `tutor/${id}`, key: full, userId: null, to: a.email, mail });
    return WENT[sent ? "yes" : (await isWaiting(full)) ? "waits" : "no"];
  } catch (e) {
    console.error("[admin/applications] email", e instanceof Error ? e.message : e);
    return WENT.no;
  }
}
const pageOf = (a: Application) => `${appUrl()}/teach/next#${pageToken(a.id)}`;

/** Asks them to the call or the exam, with the times they can choose from. Asked again, they get other times. */
export async function askToRound(input: unknown): Promise<Result> {
  const schema = byId.extend({
    round,
    times: z
      .array(z.iso.datetime({ offset: true }))
      .min(1, "Add at least one time.")
      .max(12, "Twelve times at most."),
    join: z
      .url({ protocol: /^https$/, error: "The link to join must begin with https://." })
      .max(500),
  });
  return run(schema, input, async (v, admin) => {
    const times = [...new Set(v.times.map((t) => new Date(t).toISOString()))].sort();
    if (Date.parse(times[0]) <= Date.now())
      return { ok: false, error: "One of these times has passed already." };
    const a = await ask(v.id, v.round, times, v.join);
    if (!a) return CHANGED;
    await note(admin, a, `asked to the ${NAME[v.round]}`);
    const went = await tell(
      a,
      `application-${v.round}`,
      `${v.round}:asked:${times.join()}`,
      applicationInvite({
        first: a.first_name,
        round: v.round,
        thanks: formatPrice(TEACH_THANKS[v.round]),
        url: pageOf(a),
      })
    );
    return { ok: true, message: `They can choose a time now. ${went}` };
  });
}

/** The round is over. After the exam they are told the day of the decision. */
export async function roundHeld(input: unknown): Promise<Result> {
  const schema = byId.extend({
    round,
    decideBy: z
      .string()
      .refine((v) => okStart(v), "Choose the day they hear from you.")
      .optional(),
  });
  return run(schema, input, async (v, admin) => {
    if (v.round === "exam" && !v.decideBy)
      return { ok: false, error: "Choose the day they hear from you." };
    const a = await held(v.id, v.round, v.decideBy ?? null);
    if (!a) return CHANGED;
    await note(admin, a, `the ${NAME[v.round]} is over`);
    if (v.round === "call") return { ok: true, message: "Saved. Nothing was emailed." };
    const went = await tell(
      a,
      "application-done",
      `exam:held:${a.exam_held_at}`,
      applicationDone({ first: a.first_name, by: dateOnly(v.decideBy!) })
    );
    return { ok: true, message: `Saved. ${went}` };
  });
}

/** They go on to the exam. The gift card is in the email only when it is marked as sent. */
export async function goesOn(input: unknown): Promise<Result> {
  return run(byId, input, async ({ id }, admin) => {
    const a = await through(id);
    if (!a) return CHANGED;
    await note(admin, a, "goes on to the exam");
    const went = await tell(
      a,
      "application-through",
      "call:through",
      applicationThrough({
        first: a.first_name,
        card: a.call_card_at ? formatPrice(TEACH_THANKS.call) : null,
      })
    );
    return { ok: true, message: `Saved. ${went}` };
  });
}

/** He sent the thank-you himself. One of each to a person, on whatever application. */
export async function cardSent(input: unknown): Promise<Result> {
  return run(byId.extend({ round }), input, async (v, admin) => {
    const was = await getApplication(v.id);
    if (!was) return CHANGED;
    if ((await cardsOf(was.email))[v.round])
      return { ok: false, error: `This person was sent their thank-you for the ${NAME[v.round]}.` };
    const a = await markCard(v.id, v.round);
    if (!a) return CHANGED;
    await note(admin, a, `${formatPrice(TEACH_THANKS[v.round])} marked as sent`);
    return { ok: true, message: "Marked as sent. Nothing was paid or emailed from here." };
  });
}

/** What they said to his two questions on the call. */
export async function interviewNotes(input: unknown): Promise<Result> {
  const words = z.string().trim().max(4000, "Keep it shorter.");
  return run(byId.extend({ why: words, student: words }), input, async (v) => {
    return (await saveInterview(v.id, v.why, v.student))
      ? { ok: true, message: "Saved." }
      : CHANGED;
  });
}

/** Only here: the applicant is never told. */
export async function examScore(input: unknown): Promise<Result> {
  const schema = byId.extend({
    score: z
      .number()
      .int()
      .min(400, "An SAT score is 400 to 1600.")
      .max(1600, "An SAT score is 400 to 1600.")
      .multipleOf(10, "An SAT score ends in 0.")
      .nullable(),
  });
  return run(schema, input, async (v) =>
    (await saveScore(v.id, v.score)) ? { ok: true, message: "Saved. Only you see it." } : CHANGED
  );
}

/** Yes, after all three rounds, or no at any time. Both email them. */
export async function decideApplication(input: unknown): Promise<Result> {
  return run(byId.extend({ yes: z.boolean() }), input, async ({ id, yes }, admin) => {
    const who = await decide(id, yes, admin.userId);
    if (!who) {
      const opened = yes ? null : await openedAccount(id);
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
    const word = STATUS_WORD[yes ? "accepted" : "declined"];
    await note(admin, who.app, word);
    const first = who.first || null;
    const went = await tell(
      who.app,
      `application-${yes ? "accepted" : "declined"}`,
      `${yes ? "accepted" : "declined"}:${who.at}`,
      yes
        ? applicationAccepted({ first, url: `${appUrl()}/join/teach`, days: OPEN_DAYS })
        : applicationDeclined({ first, met: !!who.app.call_held_at })
    );
    return { ok: true, message: `${word}. ${went}` };
  });
}

/** A no taken back. */
export async function takeBack(input: unknown): Promise<Result> {
  return run(byId, input, async ({ id }, admin) => {
    const a = await bringBack(id);
    if (!a) return CHANGED;
    await note(admin, a, `back at ${STATUS_WORD[a.status]}`);
    return { ok: true, message: `Back at ${STATUS_WORD[a.status]}. Nothing was emailed.` };
  });
}

export async function noteApplication(input: unknown): Promise<Result> {
  return run(
    byId.extend({ note: z.string().trim().max(4000, "Keep the note shorter.") }),
    input,
    async (v) => {
      await saveNote(v.id, v.note);
      return { ok: true, message: "Saved." };
    }
  );
}

export async function deleteApplication(input: unknown): Promise<Result> {
  return run(byId, input, async ({ id }, admin) => {
    await remove(id);
    // no name: the point of deleting is that nothing about them stays
    await logAdmin(admin, "application", `apply:${id}`, "An application was deleted");
    return { ok: true };
  });
}
