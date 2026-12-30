// GET /api/numbers?week=0: the Growth page's week and the one before it, as counts, for Claude to read.
// Read only, and never a name, an email or an id. Opened by NUMBERS_KEY ("Authorization: Bearer ..."), of at
// least 32 characters; without that setting the address answers as if it were not there.
import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { WEEKS_BACK, loadWeeks } from "@/lib/analytics/week";

export const dynamic = "force-dynamic";

const digest = (s: string) => createHash("sha256").update(s).digest();
const weekSchema = z.coerce.number().int().min(0).max(WEEKS_BACK).catch(0);
const said = (body: object, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request) {
  const key = process.env.NUMBERS_KEY ?? "";
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (key.length < 32 || !timingSafeEqual(digest(given), digest(key)))
    return said({ error: "Not found" }, 404);
  try {
    const back = weekSchema.parse(new URL(req.url).searchParams.get("week") ?? 0);
    return said(await loadWeeks(back));
  } catch (err) {
    console.error("[numbers]", err instanceof Error ? err.message : err);
    return said({ error: "The numbers could not be read" }, 503);
  }
}
