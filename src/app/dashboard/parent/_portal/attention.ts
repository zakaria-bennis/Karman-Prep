// What needs the parent, most urgent first: Home's one line, with the button that deals with it (founder,
// 2026-12-30: "a little banner that pops up on top, especially if it's something for payments"). The rest wait
// on their own pages. Nothing here is news for its own sake: a line shows only while there is something to do
// or to read. Pure.
import { SUPPORT } from "@/lib/tutor-parent/model";
import { startMissingLine } from "@/lib/guarantee/start-words";
import { LOW_HOURS, hoursWords } from "@/lib/parent/low-hours";
import { monthDay } from "@/lib/parent/promise";
import type { ChildView, ParentView } from "@/lib/parent/view";
import type { Tone } from "@/components/portal-kit/kit";
import type { Page } from "./nav";

export interface Attention {
  say: string;
  tone: Tone;
  /** The button's words. */
  act: string;
  /** The page the button opens. */
  to: Page;
}

type Facts = Pick<
  ChildView,
  | "billing"
  | "paused"
  | "thread"
  | "letters"
  | "private"
  | "hours"
  | "start"
  | "promise"
  | "guaranteed"
  | "firstName"
>;

/** `seats`: paid ones whose student is not connected; Account holds their links and payments. */
export function attentionOf(
  child: Facts,
  seats: Pick<ParentView["seats"][number], "name" | "path">[] = []
): Attention | null {
  // only the one who pays can put it right
  if (child.billing.status === "past_due" && child.billing.canManage)
    return {
      say: `${child.firstName}'s payment failed`,
      tone: "bad",
      act: "Change card",
      to: "account",
    };
  // everyone who follows the student sees that the class is off, whoever pays for it
  if (child.paused)
    return { say: "The Cohort is paused", tone: "bad", act: "See why", to: "account" };
  const letter = child.letters.findLast((m) => m.from === "tutor" && !m.readAt);
  const reply = child.thread.some((m) => m.from === "staff" && !m.readAt);
  if (letter || reply)
    return {
      // a tutor may write first, or send a session's status: only an answer is "back"
      say: !letter
        ? `${SUPPORT} wrote back`
        : `${letter.who ?? "The tutor"} ${child.letters.some((m) => m.from === "parent") && letter.kind !== "status" ? "wrote back" : "wrote to you"}`,
      tone: "good",
      act: "Read",
      to: "chat",
    };
  // paid for another student, whose link is still to be sent
  const unsent = seats.filter((s) => s.path);
  if (unsent.length)
    return {
      say:
        unsent.length > 1
          ? `${unsent.length} seats wait for their students`
          : `${unsent[0].name ?? "Your student"}'s seat waits for them`,
      tone: "calm",
      act: "Send link",
      to: "account",
    };
  // Account has the hours and the way to add more
  if (child.private && child.hours && child.hours.left <= LOW_HOURS) {
    const left = hoursWords(child.hours.left);
    return {
      say: `${left[0].toUpperCase()}${left.slice(1)} left to book`,
      tone: "warn",
      act: "See hours",
      to: "account",
    };
  }
  const guarantee = { act: "Open", to: "guarantee" } as const;
  if (child.guaranteed && child.start === "none")
    return { say: startMissingLine(child.firstName), tone: "calm", ...guarantee };
  if (child.guaranteed && child.promise?.state === "lost")
    return { say: "The score guarantee has ended.", tone: "bad", ...guarantee };
  if (child.guaranteed && child.promise)
    for (const r of child.promise.requirements)
      if (r.state === "warn" && r.say)
        return {
          say: r.makeUp
            ? `A missed weekly test must be made up by ${monthDay(r.makeUp.by)}.`
            : r.say,
          tone: "warn",
          ...guarantee,
        };
  return null;
}
