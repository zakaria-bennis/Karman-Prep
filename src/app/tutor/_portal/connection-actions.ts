"use server";

// The check on a tutor's Zoom and calendars as Today or Account opens (useConnections.ts), and their private
// link for Apple Calendar (Connections.tsx, Setup.tsx). Each reads the tutor again and touches only their own.
import { headers } from "next/headers";
import { z } from "zod";
import { calendarFeedLinks } from "@/lib/calendar-feed/links";
import { getOrCreateFeedToken, removeFeedToken, resetFeedToken } from "@/lib/calendar-feed/server";
import type { Connection } from "@/lib/tutor-connections/health";
import { checkConnections, connectionsOf } from "@/lib/tutor-connections/server";
import { tutorCaller, tutorWriter } from "@/lib/tutor-portal/access";
import type { Done } from "./actions";

const MINUTE = 60_000;
const NO = "That didn't work. Try again.";

const checkInput = z.object({ again: z.boolean() });

/** Zoom, Google and Outlook are asked, at most every five minutes; `again` (the tutor is back from mending one)
 *  asks after fifteen seconds. */
export async function actionCheckConnections(
  raw: z.infer<typeof checkInput>
): Promise<Done<Connection[]>> {
  const parsed = checkInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: NO };
  const caller = await tutorCaller();
  if (!caller) return { ok: false, error: "Sign in as a tutor to see this." };
  // an admin only viewing as them asks no one anything
  const now = caller.readOnly
    ? await connectionsOf(caller)
    : await checkConnections(caller, parsed.data.again ? MINUTE / 4 : 5 * MINUTE);
  return now ? { ok: true, value: now } : { ok: false, error: NO };
}

const appleInput = z.object({ do: z.enum(["show", "reset", "off"]) });
export type AppleLink = { open: string; copy: string } | null;

/** show: the link, made the first time. reset: a new one, and the old one stops. off: none. */
export async function actionAppleLink(raw: z.infer<typeof appleInput>): Promise<Done<AppleLink>> {
  const parsed = appleInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: NO };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  // an admin has no calendar of sessions behind the link
  if (caller.role === "admin") return { ok: false, error: "Only a tutor has this link." };
  try {
    if (parsed.data.do === "off") {
      await removeFeedToken(caller.userId);
      return { ok: true, value: null };
    }
    const make = parsed.data.do === "reset" ? resetFeedToken : getOrCreateFeedToken;
    const links = calendarFeedLinks(await siteUrl(), await make(caller.userId));
    return { ok: true, value: { open: links.webcalUrl, copy: links.feedUrl } };
  } catch {
    return { ok: false, error: NO };
  }
}

async function siteUrl(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured && /^https?:\/\//.test(configured)) return configured;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "karmanprep.com";
  return `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
}
