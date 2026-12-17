// A signed-out student opened their parent's invite (the page sends them here). The invite is kept
// in this browser for a day, then they go on to make their account, which comes back to the invite.
// Why both: src/lib/parent/invite-resume.ts.
import { NextResponse, type NextRequest } from "next/server";
import { INVITE_TOKEN_PATTERN } from "@/lib/parent/invite-core";
import { INVITE_COOKIE, inviteCookieOptions, signUpForInvite } from "@/lib/parent/invite-resume";
import { STUDENT_INVITE_NEXT } from "@/lib/parent/student-invite-model";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const res = NextResponse.redirect(
    new URL(signUpForInvite(token, STUDENT_INVITE_NEXT), request.url),
    303
  );
  // the token travels in the address only; no referrer leaves this hop
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("Cache-Control", "no-store");
  if (INVITE_TOKEN_PATTERN.test(token))
    res.cookies.set(
      INVITE_COOKIE,
      token,
      inviteCookieOptions(request.nextUrl.protocol === "https:")
    );
  return res;
}
