// The way back from Google, Microsoft or Zoom after a tutor links an account: the state must match
// the cookie set at the start, and the signed-in tutor is read again before anything is stored.
import { NextResponse, type NextRequest } from "next/server";
import { tutorCaller } from "@/lib/tutor-portal/access";
import { AccountReadError } from "@/lib/auth/account-read";
import { finishLink, type LinkService } from "@/lib/tutor-portal/links";

export async function GET(req: NextRequest, ctx: { params: Promise<{ service: string }> }) {
  const { service } = await ctx.params;
  const back = new URL("/tutor?page=account", req.url);
  const cookie = req.cookies.get("kp-link-state")?.value ?? "";
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  // an account that could not be read goes back to the account page, never a bare 500 page
  const caller = await tutorCaller().catch((error: unknown) => {
    if (error instanceof AccountReadError) return null;
    throw error;
  });
  let ok = false;
  if (code && state && cookie === `${service}.${state}` && caller && !caller.readOnly)
    ok = await finishLink(service as LinkService, caller.userId, code, req.nextUrl.origin);
  back.searchParams.set("linked", ok ? service : "failed");
  const res = NextResponse.redirect(back);
  res.cookies.delete({ name: "kp-link-state", path: "/api/tutor/link" });
  return res;
}
