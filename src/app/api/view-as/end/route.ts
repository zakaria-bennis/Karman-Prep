// GET /api/view-as/end?to=/admin: ends the view the Page Studio left on, writes the stop down, and goes on to the page
// that was asked for (lib/admin/view-as-studio.ts). It only ever takes the asker's own cookies away.
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { clearViewAs, readViewAs, recordViewAs } from "@/lib/admin/impersonation-cookies";
import { ownPath, STUDIO_VIEW_COOKIE } from "@/lib/admin/view-as-studio";
import { safeAuth } from "@/lib/auth/dev-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const to = request.nextUrl.searchParams.get("to") ?? "/";
  // a path of this site and nothing else
  const path = ownPath(to);
  // a view started with the admin's own View as is not the studio's to end
  if ((await cookies()).has(STUDIO_VIEW_COOKIE)) {
    const now = await readViewAs();
    const { userId } = await safeAuth();
    if (now && userId) await recordViewAs(userId, "stop", now);
    await clearViewAs();
  }
  return new NextResponse(null, {
    status: 307,
    headers: { Location: path, "Cache-Control": "private, no-store" },
  });
}
