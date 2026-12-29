// Connect Google Calendar or Outlook, pressed by an outside tutor (src/lib/tutor-calendar/). Off to the sign-in,
// with a sealed note in the browser of who asked, checked on the way back.
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { tutorCaller } from "@/lib/tutor-portal/access";
import { keepPlace, landing } from "@/lib/tutor-connections/way-back";
import { beginSignIn, PROVIDERS, STATE_SECONDS } from "@/lib/tutor-calendar/sign-in";

const Provider = z.enum(PROVIDERS);

export async function GET(req: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const provider = Provider.safeParse((await ctx.params).provider);
  const setup =
    req.nextUrl.searchParams.get("from") === "setup" && provider.success && provider.data;
  const failed = NextResponse.redirect(landing(req, setup, { calendar: "failed" }));
  if (!provider.success) return failed;
  // an account that could not be read goes back too, never a bare error page
  const caller = await tutorCaller().catch(() => null);
  if (!caller || caller.readOnly || caller.kind !== "affiliate") return failed;
  const begun = beginSignIn(provider.data, caller.userId, req.nextUrl.origin);
  if (!begun) return failed;
  const res = NextResponse.redirect(begun.url);
  res.cookies.set("kp-calendar", begun.cookie, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: STATE_SECONDS,
    path: "/api/tutor/calendar",
  });
  keepPlace(req, res);
  return res;
}
