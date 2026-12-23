// POST /api/webhooks/clerk: an account changed or was deleted in Clerk (src/lib/auth/clerk-sync.ts). Every
// request must carry Clerk's own signature, made with CLERK_WEBHOOK_SIGNING_SECRET; with no secret set the
// route does nothing. In Clerk's dashboard: Webhooks, this address, events user.updated and user.deleted.
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { NextResponse, type NextRequest } from "next/server";
import { closeClerkUser, syncClerkUser } from "@/lib/auth/clerk-sync";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const signingSecret = process.env.CLERK_WEBHOOK_SIGNING_SECRET;
  if (!signingSecret) return NextResponse.json({ error: "Not configured" }, { status: 404 });
  const event = await verifyWebhook(req, { signingSecret }).catch(() => null);
  if (!event) return NextResponse.json({ error: "Bad signature" }, { status: 400 });
  try {
    if (event.type === "user.updated") await syncClerkUser(event.data.id);
    if (event.type === "user.deleted" && event.data.id) await closeClerkUser(event.data.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[clerk-webhook]", e);
    // Clerk sends it again
    return NextResponse.json({ error: "Try again" }, { status: 500 });
  }
}
