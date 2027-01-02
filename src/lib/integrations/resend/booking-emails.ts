// The emails about one session: booked, moved, canceled. The student gets the student's words and each
// parent their own (src/lib/mail), all with the calendar invite. The caller looks up the people, so nothing
// here reads the database. Server only.
import { buildBookingIcs } from "@/lib/ics/builder";
import type { Mail } from "@/lib/mail/mail";
import * as parent from "@/lib/mail/parent";
import { sendMail } from "@/lib/mail/send";
import { momentAt, sessionAt } from "@/lib/mail/session-at";
import * as student from "@/lib/mail/student";
import type { CanceledBy } from "@/lib/bookings/canceled-by";
import { appUrl } from "@/lib/reserve/notify";
import type { BookingPlanTier } from "@/lib/supabase/queries/bookings";

interface BaseCtx {
  /** users.id. */
  studentId?: string;
  /** The session's id, the same for its whole life, so its event in a calendar moves with it. */
  uid: string;
  /** Which change of that event this is: 0 as booked, and higher each time after. */
  sequence?: number;
  studentEmail: string;
  studentFirstName: string;
  studentFullName: string;
  parentEmails: string[];
  /** Each parent's own time zone, by their address; null or missing when it is not known. */
  parentZones?: Record<string, string | null>;
  tutorName: string;
  start: Date;
  end: Date;
  meetingUrl?: string | null;
  /** The student's time zone, "America/New_York"; null when it is not known. */
  timeZone: string | null;
}

const ORGANIZER_EMAIL = process.env.RESEND_FROM_EMAIL || "hello@karmanprep.com";

/** The student's first: refused, it throws and the caller queues the lot. A parent's copy that fails after
 *  that is logged, never retried, so the student is not written to twice. */
async function sendAll(
  ctx: BaseCtx,
  how: "REQUEST" | "CANCEL",
  mine: Mail,
  theirs: (when: When) => Mail
) {
  const invite = (attendeeEmail: string) => ({
    attachments: [
      {
        filename: how === "CANCEL" ? "cancellation.ics" : "session.ics",
        content: Buffer.from(
          buildBookingIcs(
            {
              uid: ctx.uid,
              sequence: ctx.sequence ?? 0,
              studentName: ctx.studentFullName,
              tutorName: ctx.tutorName,
              start: ctx.start,
              end: ctx.end,
              meetingUrl: ctx.meetingUrl,
              organizerEmail: ORGANIZER_EMAIL,
              attendeeEmail,
            },
            how
          )
        ).toString("base64"),
        // the same method as in the file, or Gmail and Outlook show a plain attachment
        contentType: `text/calendar; charset=utf-8; method=${how}`,
      },
    ],
  });
  // switched off is not sent: it stays in the queue
  if (!(await sendMail(ctx.studentEmail, mine, invite(ctx.studentEmail))))
    throw new Error("email is off");
  const parents = new Set(ctx.parentEmails.filter((e) => e && e !== ctx.studentEmail));
  for (const to of parents) {
    await sendMail(to, theirs(whenFor(ctx, ctx.parentZones?.[to], ctx.timeZone)), invite(to)).catch(
      (e) => console.error("[bookings] a parent's copy was not sent", e)
    );
  }
}

/** The session's time as one reader says it, and when it was before a move. */
const whenFor = (
  ctx: BaseCtx & { oldStart?: Date },
  zone: string | null | undefined,
  near?: string | null
) => ({
  session: sessionAt(ctx.start, ctx.end, zone ?? null, near),
  was: ctx.oldStart ? momentAt(ctx.oldStart, zone ?? null, near) : "",
});
type When = ReturnType<typeof whenFor>;

const base = (ctx: BaseCtx) => ({
  first: ctx.studentFirstName === "there" ? null : ctx.studentFirstName,
  // "there" is what the callers say when the account has no name
  student: ctx.studentFirstName === "there" ? "Your student" : ctx.studentFirstName,
  tutor: ctx.tutorName,
  joinUrl: ctx.meetingUrl ?? null,
});
/** The Schedule of the child it is about. An email that waited in the queue from before may not name them. */
const parentUrl = (ctx: BaseCtx) =>
  `${appUrl()}/dashboard/parent?${ctx.studentId ? `child=${ctx.studentId}&` : ""}page=schedule`;

export async function sendBookingConfirmation(ctx: BaseCtx) {
  const b = base(ctx);
  await sendAll(
    ctx,
    "REQUEST",
    student.booked({ ...b, ...whenFor(ctx, ctx.timeZone) }),
    ({ session }) => parent.sessionNews({ ...b, session, kind: "booked", url: parentUrl(ctx) })
  );
}

export async function sendBookingReschedule(ctx: BaseCtx & { oldStart: Date }) {
  const b = base(ctx);
  await sendAll(ctx, "REQUEST", student.moved({ ...b, ...whenFor(ctx, ctx.timeZone) }), (when) =>
    parent.sessionNews({ ...b, ...when, kind: "moved", url: parentUrl(ctx) })
  );
}

export async function sendBookingCancellation(
  ctx: BaseCtx & {
    withinWindow: boolean;
    creditForfeited: boolean;
    planTier: BookingPlanTier;
    canceledBy?: CanceledBy | null;
  }
) {
  const b = base(ctx);
  // only a package is counted in hours
  const counted = ctx.planTier === "private" || ctx.planTier === "elite";
  const by = ctx.canceledBy ?? null;
  const hours = !counted ? null : ctx.creditForfeited ? "used" : "kept";
  await sendAll(
    ctx,
    "CANCEL",
    student.canceled({
      ...b,
      session: whenFor(ctx, ctx.timeZone).session,
      by,
      hours,
      url: `${appUrl()}/dashboard/student?page=schedule`,
    }),
    ({ session }) =>
      parent.sessionNews({ ...b, session, by, hours, kind: "canceled", url: parentUrl(ctx) })
  );
}
