// GET /api/view-as: the admin's "view as" notice for the page the browser is on, or null
// (lib/admin/view-as.ts). Asked by ViewAsBannerLater.tsx on pages the server draws the same for everyone.
// It answers only from the asker's own cookies, and only for a real admin; never kept by any cache.
import { NextResponse } from "next/server";
import { readViewAs } from "@/lib/admin/view-as";

export const dynamic = "force-dynamic";

export async function GET() {
  const viewAs = await readViewAs().catch(() => null);
  return NextResponse.json({ viewAs }, { headers: { "Cache-Control": "private, no-store" } });
}
