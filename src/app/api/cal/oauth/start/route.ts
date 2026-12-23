// ============================================================
// GET /api/cal/oauth/start
//
// Kicks off the Cal.com OAuth handshake for the signed-in tutor.
// Generates a random `state` (anti-CSRF), stores it in a short-lived
// HTTP-only cookie, and redirects to Cal's authorize page. The
// callback verifies the cookie matches the ?state= it gets back.
//
// Only tutors can start the flow. A press on Connect opens this
// address as a page, so every refusal goes back to the account page
// with the reason (returnNotice.ts says it), never raw JSON.
// ============================================================

import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { randomBytes } from "node:crypto";
import { AccountReadError } from "@/lib/auth/account-read";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import { getAuthorizeUrl } from "@/lib/integrations/cal/oauth";
import { viewingAs } from "@/lib/tutor-portal/viewing";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const back = (error: string) => {
    const url = new URL("/tutor?page=account", req.nextUrl.origin);
    url.searchParams.set("cal_error", error);
    return NextResponse.redirect(url);
  };
  const { userId } = await auth();
  if (!userId) return NextResponse.redirect(new URL("/auth/sign-in", req.nextUrl.origin));
  let role: string | null;
  try {
    // an admin only viewing as a tutor would connect their own Cal.com account: refused
    if (await viewingAs(userId)) return back("viewing");
    role = await fetchUserRole(userId);
  } catch (error) {
    if (error instanceof AccountReadError) return back("account_unread");
    throw error;
  }
  if (role !== "tutor" && role !== "admin") return back("forbidden");

  const state = randomBytes(24).toString("base64url");
  let url: string;
  try {
    url = getAuthorizeUrl(state);
  } catch (err) {
    console.error("[cal/oauth/start] env not configured:", err);
    return back("not_configured");
  }

  const res = NextResponse.redirect(url);
  // 10 minutes is plenty for the round-trip to Cal's consent screen.
  res.cookies.set("cal_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  return res;
}
