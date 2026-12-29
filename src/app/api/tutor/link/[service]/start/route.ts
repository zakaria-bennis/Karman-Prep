// Starts linking a tutor's own Gmail, Outlook or Zoom (src/lib/tutor-portal/links.ts). Only a
// signed-in tutor (an outside one, only Zoom), and only when Karman has registered that app; the state is a random
// value kept in a short-lived cookie and checked on the way back.
import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { tutorCaller } from "@/lib/tutor-portal/access";
import { AccountReadError } from "@/lib/auth/account-read";
import { keepPlace, landing } from "@/lib/tutor-connections/way-back";
import { authorizeUrl, linkReady, zoomOpenTo, type LinkService } from "@/lib/tutor-portal/links";

const SERVICES = new Set<LinkService>(["google", "microsoft", "zoom"]);

export async function GET(req: NextRequest, ctx: { params: Promise<{ service: string }> }) {
  const { service } = await ctx.params;
  // every refusal goes back with the word the account page says it from (returnNotice.ts)
  const setup = req.nextUrl.searchParams.get("from") === "setup" && service;
  const back = landing(req, setup, { linked: "failed" });
  if (!SERVICES.has(service as LinkService)) return NextResponse.redirect(back);
  // an account that could not be read goes back to the account page, never a bare 500 page
  const caller = await tutorCaller().catch((error: unknown) => {
    if (error instanceof AccountReadError) return null;
    throw error;
  });
  if (!caller || caller.readOnly) return NextResponse.redirect(back);
  // an outside tutor connects only Zoom, for their own sessions' links and transcripts
  const open = service === "zoom" ? zoomOpenTo(caller.kind) : caller.kind === "staff";
  if (!open || !linkReady(service as LinkService)) return NextResponse.redirect(back);
  const state = randomBytes(18).toString("base64url");
  const url = authorizeUrl(service as LinkService, req.nextUrl.origin, state);
  if (!url) return NextResponse.redirect(back);
  const res = NextResponse.redirect(url);
  res.cookies.set("kp-link-state", `${service}.${state}`, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 600,
    path: "/api/tutor/link",
  });
  keepPlace(req, res);
  return res;
}
