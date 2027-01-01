"use server";
/*
 * The parent portal's actions. Each one checks the signed-in parent on the server (never a form
 * field), validates its input with Zod, re-checks the parent's link to the student, and answers with
 * a result the page shows. Nothing here sends an email or a text: a message lands in the team's inbox
 * in admin, where the tutor's note and the team's answer come back.
 */
import { after } from "next/server";
import { z } from "zod";
import {
  createTestCustomer,
  customerPortalUrl,
  isPayer,
  mayCreateTestCustomer,
} from "@/lib/billing-portal/stripe";
import { PARENT_CHOICE_IDS, type ParentChoice } from "@/lib/mail/parent-choices";
import { chooseMail } from "@/lib/mail/stops";
import { billingSource } from "@/lib/parent/billing";
import { DAILY_EMAIL_TIMES, isTimeZone } from "@/lib/parent/daily-email-schedule";
import { saveDailyEmailChoice, saveParentTimeZone } from "@/lib/parent/daily-email-settings";
import { claimWithCode } from "@/lib/parent/invites";
import { LINK_CODE_PATTERN, normalizeLinkCode } from "@/lib/parent/parent-invite-model";
import {
  markStaffRead,
  parentMessagesToday,
  postFamilyMessage,
  saveAlertPrefs,
} from "@/lib/parent/messages";
import {
  assistantMayRead,
  NEEDS_SESSION,
  sendMessageInput,
  type ChatWith,
} from "@/lib/parent/messages-model";
import { paidBy } from "@/lib/parent/seats";
import { requireParentContext, sessionsFor, type ParentContext } from "@/lib/parent/server";
import { VIEWING_AS } from "@/lib/parent/view";
import type { SeatReceipt } from "@/lib/parent/view";
import { seatReceipts } from "@/lib/reserve/seat-receipts";
import { untypedAdmin } from "@/lib/school/db";
import { claudeAssistant } from "@/lib/message-assistant/claude";
import { isAssistantOn, readFamily } from "@/lib/message-assistant/server";
import { createAdminClient } from "@/lib/supabase/server";
import { SUPPORT, TOO_FAST, tooFast } from "@/lib/tutor-parent/model";
import { parentRead, parentWrites, sentLately } from "@/lib/tutor-parent/server";

export type Result = { ok: true; text: string; url?: string } | { ok: false; text: string };

const AGAIN = "That didn't save. Try again in a minute.";
const studentId = z.string().uuid();

/** An admin viewing as this parent changes nothing (review S5), as in the student and tutor portals. */
const viewingAs = (ctx: ParentContext): Result | null =>
  ctx.viewingAs ? { ok: false, text: VIEWING_AS } : null;

/** The parent's own student, or null. Admins may act only for students linked to them. */
function ownChild(ctx: ParentContext, id: unknown) {
  const parsed = studentId.safeParse(id);
  if (!parsed.success) return null;
  return ctx.children.find((c) => c.id === parsed.data) ?? null;
}

const NOT_PAYER =
  "Billing opens only for the person who paid. Ask them, or write to Karman support in Chat.";

/** Opens Stripe's customer portal (card, invoices, cancelling) for the parent who paid, and for no
 *  other linked parent. Stripe's own cancel stays on here (review of PR 406, 2026-12-17): it is
 *  the paying parent's way out of a plan that is not a renewing Pro one; those also
 *  have Karman's own rows above the link (billing-actions.ts, naming the child). */
export async function openBillingAction(id: string): Promise<Result> {
  const ctx = await requireParentContext();
  const refused = viewingAs(ctx);
  if (refused) return refused;
  const child = ownChild(ctx, id);
  if (!child) return { ok: false, text: "That student isn't connected to you." };
  const supabase = createAdminClient();
  // the plan's own customer, or the Cohort seat's (src/lib/parent/billing.ts)
  const source = await billingSource(untypedAdmin(), child.clerkId, ctx.viewer);
  if (!source.customerId)
    return { ok: false, text: `${child.firstName}'s plan has no card to manage here.` };
  let customerId = source.customerId;
  if (source.placeholder && !mayCreateTestCustomer())
    return { ok: false, text: "Billing isn't set up for this account yet." };
  try {
    if (source.placeholder) {
      const placeholder = customerId;
      customerId = await createTestCustomer({
        email: ctx.viewer.email,
        name: child.name,
        metadata: { student_clerk_id: child.clerkId, replaced_placeholder: placeholder },
      });
      const { error } = await supabase
        .from("subscriptions")
        .update({ stripe_customer_id: customerId })
        .eq("user_id", child.clerkId)
        .eq("stripe_customer_id", placeholder);
      if (error) throw error;
      if (!(await isPayer(customerId, ctx.viewer))) return { ok: false, text: NOT_PAYER };
    } else if (!source.payer) return { ok: false, text: NOT_PAYER };
    const url = await customerPortalUrl(
      customerId,
      `/dashboard/parent?child=${child.id}&page=account`,
      { cancel: true }
    );
    return { ok: true, text: "Opening Stripe", url };
  } catch (error) {
    console.error("[parent] billing portal failed", error);
    return { ok: false, text: "Stripe couldn't open billing. Try again in a minute." };
  }
}

/** Billing for a paid Cohort seat, for the account that paid for it. It needs no connection to the
 *  student (review S7): the payment is the parent's own, whatever the student answers. */
export async function openSeatBillingAction(id: string): Promise<Result> {
  const ctx = await requireParentContext();
  const refused = viewingAs(ctx);
  if (refused) return refused;
  const customer = await seatCustomer(id, ctx.viewer.clerkId);
  if (!customer) return { ok: false, text: NOT_PAYER };
  try {
    const url = await customerPortalUrl(customer, "/dashboard/parent", {
      cancel: true,
    });
    return { ok: true, text: "Opening Stripe", url };
  } catch (error) {
    console.error("[parent] seat billing portal failed", error);
    return { ok: false, text: "Stripe couldn't open billing. Try again in a minute." };
  }
}

/** What was paid for a seat, to the account that paid for it. */
export async function seatReceiptsAction(
  id: string
): Promise<{ ok: true; receipts: SeatReceipt[] } | { ok: false }> {
  const ctx = await requireParentContext();
  if (viewingAs(ctx)) return { ok: false };
  try {
    const customer = await seatCustomer(id, ctx.viewer.clerkId);
    return customer ? { ok: true, receipts: await seatReceipts(customer) } : { ok: false };
  } catch (error) {
    console.error("[parent] the seat's receipts were not read", error);
    return { ok: false };
  }
}

/** The seat's own Stripe customer, for the account that paid for it; null for anyone else. */
async function seatCustomer(id: string, clerkId: string): Promise<string | null> {
  const parsed = z.string().uuid().safeParse(id);
  if (!parsed.success) return null;
  const { data } = await untypedAdmin()
    .from("seat_reservations")
    .select("stripe_customer_id, details")
    .eq("id", parsed.data)
    .in("status", ["paid", "placed"])
    .maybeSingle();
  return data && paidBy(data, clerkId) ? (data.stripe_customer_id as string) : null;
}

const linkCode = z
  .string()
  .max(20)
  .transform(normalizeLinkCode)
  .refine((code) => LINK_CODE_PATTERN.test(code));

/** A parent types the code from their student's "Invite a parent". That asks the student, who
 *  confirms them by name in their own Account; nothing is linked before that. Wrong codes are
 *  limited (src/lib/parent/invites.ts). */
export async function linkWithCodeAction(code: string): Promise<Result> {
  const ctx = await requireParentContext();
  const refused = viewingAs(ctx);
  if (refused) return refused;
  if (ctx.isAdmin) return { ok: false, text: "An admin account can't be linked to a student." };
  const parsed = linkCode.safeParse(String(code ?? ""));
  const wrong = "That code didn't work. Check it, or ask for a new one: each code works once.";
  // eight characters that no code can have (an O for a 0) are a wrong code, not a short one
  if (!parsed.success)
    return {
      ok: false,
      text:
        String(code ?? "").replace(/[^a-z0-9]/gi, "").length === 8
          ? wrong
          : "Codes are 8 letters and numbers, like K7Q2-MP4X.",
    };
  const result = await claimWithCode(parsed.data, ctx.viewer.userId);
  if (result.outcome === "claimed" || result.outcome === "yours")
    return {
      ok: true,
      text: `Sent to ${result.studentFirstName}. Once they confirm in their Account, they appear here.`,
    };
  return {
    ok: false,
    text:
      result.outcome === "limit"
        ? "Too many codes tried today. Try again tomorrow, or open the link in your student's email."
        : result.outcome === "busy"
          ? "Codes are paused for a little while. Try again in an hour, or open the link in the email."
          : result.outcome === "self"
            ? "That code is for your own account."
            : wrong,
  };
}

const dailyEmail = z.object({
  time: z.union([z.enum(DAILY_EMAIL_TIMES), z.literal("off")]),
  zone: z.string().refine(isTimeZone),
});

/** When the daily email arrives and in which time zone, or off. */
export async function saveDailyEmailAction(input: { time: string; zone: string }): Promise<Result> {
  const ctx = await requireParentContext();
  const refused = viewingAs(ctx);
  if (refused) return refused;
  const parsed = dailyEmail.safeParse(input);
  if (!parsed.success) return { ok: false, text: "Pick a time and a time zone from the lists." };
  try {
    await Promise.all([
      saveDailyEmailChoice(ctx.viewer.userId, parsed.data.time === "off" ? null : parsed.data.time),
      saveParentTimeZone(ctx.viewer.userId, parsed.data.zone),
    ]);
  } catch (error) {
    console.error("[parent] daily email time could not be saved", error);
    return { ok: false, text: AGAIN };
  }
  return { ok: true, text: parsed.data.time === "off" ? "Daily email off" : "Saved" };
}

const alerts = z.object({ lateHomework: z.boolean(), missedSession: z.boolean() });

/** Which alerts the parent wants. Alerts send nothing until PARENT_ALERTS=on. */
export async function saveAlertsAction(input: {
  lateHomework: boolean;
  missedSession: boolean;
}): Promise<Result> {
  const ctx = await requireParentContext();
  const refused = viewingAs(ctx);
  if (refused) return refused;
  const parsed = alerts.safeParse(input);
  if (!parsed.success) return { ok: false, text: AGAIN };
  try {
    await saveAlertPrefs(ctx.viewer.userId, parsed.data);
  } catch (error) {
    console.error("[parent] alert choices could not be saved", error);
    return { ok: false, text: AGAIN };
  }
  return { ok: true, text: "Saved" };
}

const mailChoice = z.object({ id: z.enum(PARENT_CHOICE_IDS), on: z.boolean() });

/** One of the emails with its own switch in Account, on or off for this parent. */
export async function chooseMailAction(input: { id: ParentChoice; on: boolean }): Promise<Result> {
  const ctx = await requireParentContext();
  const refused = viewingAs(ctx);
  if (refused) return refused;
  const parsed = mailChoice.safeParse(input);
  if (!parsed.success) return { ok: false, text: AGAIN };
  try {
    await chooseMail(ctx.viewer.userId, parsed.data.id, parsed.data.on);
  } catch (error) {
    console.error("[parent] an email choice could not be saved", error);
    return { ok: false, text: AGAIN };
  }
  return { ok: true, text: "Saved" };
}

/** The answers in one of the two chats about this student were shown to the parent: they stop counting as unread. An admin
 *  viewing as the parent reads without marking. */
export async function markReadAction(id: string, to: ChatWith): Promise<{ ok: boolean }> {
  const ctx = await requireParentContext();
  const child = viewingAs(ctx) ? null : ownChild(ctx, id);
  if (!child) return { ok: false };
  try {
    await (to === "tutor" ? parentRead : markStaffRead)(ctx.viewer.userId, child.id);
  } catch (error) {
    console.error("[parent] messages could not be marked read", error);
    return { ok: false };
  }
  return { ok: true };
}

/** A parent writes to the tutor or to Karman support, or says a class will be missed. A message about a
 *  payment written to the tutor is shown to support too (src/lib/tutor-parent/server.ts); the parent is told
 *  nothing of it here, since the tutor answers. */
export async function sendMessageAction(input: {
  studentId: string;
  to: ChatWith;
  kind: string;
  sessionId?: string;
  body: string;
}): Promise<Result> {
  const ctx = await requireParentContext();
  const refused = viewingAs(ctx);
  if (refused) return refused;
  const parsed = sendMessageInput.safeParse({ ...input, sessionId: input.sessionId ?? "" });
  if (!parsed.success)
    return { ok: false, text: parsed.error.issues[0]?.message ?? "Check the message." };
  const child = ownChild(ctx, parsed.data.studentId);
  if (!child)
    return {
      ok: false,
      text: ctx.isAdmin
        ? "Admins answer families from the team inbox in admin."
        : "That student isn't connected to you.",
    };
  let sessionStartsAt: string | null = null;
  if (parsed.data.sessionId) {
    // Only a session of this child that hasn't ended yet.
    const sessions = await sessionsFor(untypedAdmin(), child, new Date()).catch(
      (error: unknown) => {
        console.error("[parent] sessions could not be read", error);
        return null;
      }
    );
    if (!sessions) return { ok: false, text: "That didn't send. Try again in a minute." };
    const session = sessions.upcoming.find((s) => s.id === parsed.data.sessionId);
    if (!session) return { ok: false, text: "That session isn't coming up anymore. Pick another." };
    sessionStartsAt = session.startsAt;
  } else if (NEEDS_SESSION.has(parsed.data.kind)) {
    return { ok: false, text: "Pick the session first." };
  }
  const sent = { ok: true as const, text: "Sent. The answer comes in Chat." };
  try {
    if (parsed.data.to === "tutor") {
      const r = await parentWrites({
        parentUserId: ctx.viewer.userId,
        studentUserId: child.id,
        kind: parsed.data.kind,
        sessionRef: parsed.data.sessionId ?? null,
        sessionStartsAt,
        body: parsed.data.body,
      });
      if (r === "sent") return sent;
      return {
        ok: false,
        text:
          r === "too_fast"
            ? TOO_FAST
            : `Write to ${SUPPORT} instead: no tutor can answer here now.`,
      };
    }
    const now = Date.now();
    const lately = await Promise.all([
      sentLately("family_messages", ctx.viewer.userId, now),
      sentLately("tutor_parent_messages", ctx.viewer.userId, now),
    ]);
    if (tooFast("parent", lately.flat(), now)) return { ok: false, text: TOO_FAST };
    await postFamilyMessage({
      parentUserId: ctx.viewer.userId,
      studentUserId: child.id,
      authorUserId: ctx.viewer.userId,
      authorRole: "parent",
      kind: parsed.data.kind,
      sessionRef: parsed.data.sessionId ?? null,
      sessionStartsAt,
      body: parsed.data.body,
    });
  } catch (error) {
    console.error("[parent] message could not be saved", error);
    return { ok: false, text: "That didn't send. Try again in a minute." };
  }
  // The team's assistant reads the new message after the response is sent. It only sorts and
  // drafts for the team; it never writes to the family.
  // It is a paid call, so it reads at most ASSISTANT_READS_PER_DAY times a day for one parent.
  if (isAssistantOn()) {
    const parentUserId = ctx.viewer.userId;
    after(async () => {
      try {
        if (!assistantMayRead(await parentMessagesToday(parentUserId))) return;
        await readFamily(parentUserId, child.id, { client: claudeAssistant() });
      } catch (e: unknown) {
        console.error("[assistant] read after a parent message failed", e);
      }
    });
  }
  return sent;
}
