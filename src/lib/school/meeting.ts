/*
 * A class that meets on Zoom: the teacher pastes its link once, with the days and the time, and each of its
 * students gets a Join button (founder, 2026-12-30). Pure, safe on the client and the server.
 *
 *   zoomLinkIn     the meeting link in what was pasted, a whole Zoom invitation included; null for anything
 *                  that does not open a meeting
 *   meetingSchema  what a class keeps (school_classes.meeting)
 * When it meets next is meeting-times.ts.
 */
import { z } from "zod";
import { linkIn } from "@/lib/admin/portal/workshop-rules";
import type { Meeting } from "./meeting-times";

/** /j/ a meeting, /w/ a webinar, /my/ a personal room; never a page of Zoom's own site, or a host's /s/ link. */
const ROOM = /^\/(?:(?:j|w)\/\d{9,12}|my\/[\w.-]+)\/?$/;

export function zoomLinkIn(pasted: string): string | null {
  const found = linkIn(pasted);
  if (!found) return null;
  const url = new URL(found);
  const host = url.hostname === "zoom.us" || url.hostname.endsWith(".zoom.us");
  if (url.protocol !== "https:" || url.port || url.username || !host || !ROOM.test(url.pathname))
    return null;
  // the passcode is all of its address that a student needs
  const code = url.searchParams.get("pwd");
  return `https://${url.hostname}${url.pathname}${code ? `?pwd=${encodeURIComponent(code)}` : ""}`;
}

const isZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

export const meetingSchema = z
  .object({
    url: z
      .string()
      .max(4000)
      .transform((pasted, ctx) => {
        const url = zoomLinkIn(pasted);
        if (!url)
          ctx.addIssue({
            code: "custom",
            message:
              "That isn't a Zoom meeting link. It looks like https://zoom.us/j/ and a number.",
          });
        return url ?? "";
      }),
    /** 0 Sunday to 6 Saturday. */
    days: z
      .array(z.number().int().min(0).max(6))
      .min(1, "Pick the days it meets.")
      .max(7)
      .transform((days) => [...new Set(days)].sort()),
    /** "16:00", on the clock of `zone`. */
    at: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Pick the time it starts."),
    minutes: z.number().int().min(15).max(240),
    zone: z.string().max(64).refine(isZone, "That time zone is not known."),
  })
  .strict();

/** What a class has kept, or null: a row that does not read as a meeting shows no button. */
export const meetingOf = (kept: unknown): Meeting | null =>
  kept ? (meetingSchema.safeParse(kept).data ?? null) : null;
