// The way back from Google or Microsoft after Connect: the same tutor, in the same browser, within ten minutes, or
// nothing is kept. Then every coming session goes into the calendar in the background.
//   ?calendar=done      connected
//   ?calendar=no        they said no, or a work account needs its own approval
//   ?calendar=unticked  they signed in but left the calendar permission out
//   ?calendar=failed    anything else
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { tutorCaller } from "@/lib/tutor-portal/access";
import { calendarSoon, connectCalendar } from "@/lib/tutor-calendar/connection";
import { forgetPlace, inSetup, landing } from "@/lib/tutor-connections/way-back";
import { finishSignIn, PROVIDERS, sameSignIn } from "@/lib/tutor-calendar/sign-in";

const Back = z.object({
  provider: z.enum(PROVIDERS),
  code: z.string().min(1).max(8000),
  state: z.string().min(1).max(200),
});

async function finish(req: NextRequest, provider: string): Promise<string> {
  const q = req.nextUrl.searchParams;
  if (q.has("error")) return /access_denied|consent/.test(q.get("error")!) ? "no" : "failed";
  const back = Back.safeParse({ provider, code: q.get("code"), state: q.get("state") });
  if (!back.success) return "failed";
  const caller = await tutorCaller();
  if (!caller || caller.readOnly || caller.kind !== "affiliate") return "failed";
  const verifier = sameSignIn(req.cookies.get("kp-calendar")?.value, {
    provider: back.data.provider,
    user: caller.userId,
    state: back.data.state,
  });
  if (!verifier) return "failed";
  const got = await finishSignIn(back.data.provider, back.data.code, verifier, req.nextUrl.origin);
  if (got === "unticked") return got;
  if (!(await connectCalendar(caller.userId, back.data.provider, got.tokens, got.account)))
    return "failed";
  calendarSoon(caller.userId);
  return "done";
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  const said = await finish(req, provider).catch(() => "failed");
  const res = NextResponse.redirect(landing(req, inSetup(req) && provider, { calendar: said }));
  res.cookies.delete({ name: "kp-calendar", path: "/api/tutor/calendar" });
  forgetPlace(res);
  return res;
}
