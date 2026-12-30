// ============================================================
// POST /api/track — Karman's own usage events (src/lib/analytics/client.ts sends them).
//
// Validated with Zod (src/lib/analytics/events.ts), at most 16 KB and 25 events a request,
// rate-limited per person (per address when signed out), and gated per event by src/lib/analytics/consent.ts:
// public-site events need the visitor's analytics consent, portal totals a signed-in user, and a refusal
// or a Do Not Track / Global Privacy Control signal stops both. The IP address only counts a signed-out
// visitor's requests for the minute (src/lib/security/rate-limit.ts): it is never written down.
// Answers 200 whether or not anything was kept, so the browser learns nothing about the gate.
// ============================================================

import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { safeAuth } from "@/lib/auth/dev-auth";
import { CONSENT_COOKIE, getVisitorRegion } from "@/lib/consent/server";
import { ingest } from "@/lib/analytics/ingest";
import { pruneOldEvents, record } from "@/lib/analytics/server";
import { MAX_BODY_BYTES } from "@/lib/analytics/shared";
import { clientIp, withinLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

async function signedInUser(): Promise<string | null> {
  try {
    return (await safeAuth()).userId;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return NextResponse.json({ ok: false }, { status: 413 });

  const h = await headers();
  const userId = await signedInUser();
  const address = clientIp(h);
  // by the account, or by the address: never by the visit's id, which the browser makes up
  if (!(await withinLimit("track", userId ?? address))) return NextResponse.json({ ok: true });

  const body = await req.text();
  const c = await cookies();
  const result = ingest({
    body,
    userId,
    address,
    consentCookie: c.get(CONSENT_COOKIE)?.value ?? null,
    region: await getVisitorRegion(),
    dnt: h.get("dnt"),
    gpc: h.get("sec-gpc"),
  });
  if (result.status !== 200) return NextResponse.json({ ok: false }, { status: result.status });

  await record(userId, result.rows, result.counts);
  await pruneOldEvents();
  return NextResponse.json({ ok: true });
}
