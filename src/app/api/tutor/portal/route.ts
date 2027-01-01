// The tutor portal's data, read again behind the page on show (src/app/tutor/_portal/useQuietRefresh.ts). A GET of
// its own, not the router's refresh: with a few quick moves that one answers for a page already left, and the router
// then loads the whole page again, at an earlier address.
import { NextResponse } from "next/server";
import { tutorCaller } from "@/lib/tutor-portal/access";
import { portalData } from "@/lib/tutor-portal/portal-data";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const caller = await tutorCaller();
    if (!caller) return NextResponse.json({ error: "Sign in as a tutor." }, { status: 401 });
    return NextResponse.json(await portalData(caller), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (e) {
    console.error("[tutor portal] could not be read:", (e as Error)?.message ?? e);
    return NextResponse.json({ error: "Not read." }, { status: 503 });
  }
}
