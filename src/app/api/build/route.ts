// Which build the server runs (next.config.mjs, KP_BUILD_ID: the commit and the build's time). A page
// whose script will not load asks here before it reloads itself (src/lib/deploy/skew.ts): only a build
// other than its own means a deploy, and a reload; anything else, a refused script mid page change say,
// is left alone. Never cached, so it always answers for the build serving now.
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(
    { build: process.env.KP_BUILD_ID ?? "" },
    { headers: { "Cache-Control": "no-store" } }
  );
}
