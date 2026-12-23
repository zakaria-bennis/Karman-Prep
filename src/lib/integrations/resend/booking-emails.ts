// The emails about one session: booked, moved, canceled. The student gets the student's words and each
// parent their own (src/lib/mail), all with the calendar invite. The caller looks up the people, so nothing
// here reads the database. Server only.
import { buildBookingIcs } from "@/lib/ics/builder";
import type { Mail } from "@/lib/mail/mail";
import * as parent from "@/lib/mail/parent";
import { sendMail } from "@/lib/mail/send";
import * as student from "@/lib/mail/student";
import { appUrl } from "@/lib/reserve/notify";
import type { BookingPlanTier } from "@/lib/supabase/queries/bookings";

interface BaseCtx {
  /** cal_booking_uid: stays the same when a session moves, so the calendar event moves too. */
  uid: string;
  studentEmail: string;
  studentFirstName: string;
  studentFullName: string;
  parentEmails: string[];
  tutorName: string;
  start: Date;
  end: Date;
  meetingUrl?: string | null;
  /** The time zone the times are said in, "America/New_York". */
  timeZone: string;
}

const ORGANIZER_EMAIL = process.env.RESEND_FROM_EMAIL || "hello@karmanprep.com";

const day = (d: Date, timeZone: string) =>
  d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone });
const clock = (d: Date, timeZone: string, zone: boolean) =>
  d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
    ...(zone ? { timeZoneName: "short" } : {}),
  });

/** "Tuesday, January 5" and "5:00 to 6:00 PM CST" (or "11:30 AM to 12:30 PM CST"). */
export function sessionAt(start: Date, end: Date, timeZone: string): student.Session {
  const [from, to] = [clock(start, timeZone, false), clock(end, timeZone, true)];
  const half = from.slice(-2);
  return {
    day: day(start, timeZone),
    time: `${to.includes(` ${half} `) || to.includes(`\u202f${half} `) ? from.slice(0, -3) : from} to ${to}`,
  };
}

/** The student's first: refused, it throws and the caller queues the lot. A parent's copy that fails after
 *  that is logged, never retried, so the student is not written to twice. */
async function sendAll(ctx: BaseCtx, how: "REQUEST" | "CANCEL", mine: Mail, theirs: Mail) {
  const ics = buildBookingIcs(
    {
      uid: ctx.uid,
      studentName: ctx.studentFullName,
      tutorName: ctx.tutorName,
      start: ctx.start,
      end: ctx.end,
      meetingUrl: ctx.meetingUrl,
      organizerEmail: ORGANIZER_EMAIL,
    },
    how
  );
  const attachments = [
    {
      filename: how === "CANCEL" ? "cancellation.ics" : "session.ics",
      content: Buffer.from(ics).toString("base64"),
    },
  ];
  // switched off is not sent: it stays in the queue
  if (!(await sendMail(ctx.studentEmail, mine, { attachments }))) throw new Error("email is off");
  const parents = new Set(ctx.parentEmails.filter((e) => e && e !== ctx.studentEmail));
  for (const to of parents) {
    await sendMail(to, theirs, { attachments }).catch((e) =>
      console.error("[bookings] a parent's copy was not sent", e)
    );
  }
}

const base = (ctx: BaseCtx) => ({
  first: ctx.studentFirstName === "there" ? null : ctx.studentFirstName,
  // "there" is what the callers say when the account has no name
  student: ctx.studentFirstName === "there" ? "Your student" : ctx.studentFirstName,
  tutor: ctx.tutorName,
  session: sessionAt(ctx.start, ctx.end, ctx.timeZone),
  joinUrl: ctx.meetingUrl ?? null,
});
const parentUrl = () => `${appUrl()}/dashboard/parent`;

export async function sendBookingConfirmation(ctx: BaseCtx) {
  const b = base(ctx);
  await sendAll(
    ctx,
    "REQUEST",
    student.booked(b),
    parent.sessionNews({ ...b, kind: "booked", url: parentUrl() })
  );
}

export async function sendBookingReschedule(ctx: BaseCtx & { oldStart: Date }) {
  const b = base(ctx);
  const was = `${day(ctx.oldStart, ctx.timeZone)}, ${clock(ctx.oldStart, ctx.timeZone, true)}`;
  await sendAll(
    ctx,
    "REQUEST",
    student.moved({ ...b, was }),
    parent.sessionNews({ ...b, was, kind: "moved", url: parentUrl() })
  );
}

export async function sendBookingCancellation(
  ctx: BaseCtx & { withinWindow: boolean; creditForfeited: boolean; planTier: BookingPlanTier }
) {
  const b = base(ctx);
  // only a package is counted in hours
  const counted = ctx.planTier === "private" || ctx.planTier === "elite";
  const hours = !counted ? null : ctx.creditForfeited ? "used" : "kept";
  await sendAll(
    ctx,
    "CANCEL",
    student.canceled({ ...b, hours, url: `${appUrl()}/dashboard/student?page=schedule` }),
    parent.sessionNews({ ...b, hours, kind: "canceled", url: parentUrl() })
  );
}
