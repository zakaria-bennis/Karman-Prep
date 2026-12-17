// ============================================================
// POST /api/ask
// The home page's question bar: a visitor's question, answered by Karman's automated assistant
// (src/lib/site-ask). Public, with a spending cap per visitor and for the whole site.
// ============================================================
import { NextRequest, NextResponse } from "next/server";
import { chatAssistantEnabled } from "@/lib/chat-assistant/model";
import { answerVisitor } from "@/lib/site-ask/claude";
import { takeQuestion, visitorKey, visitorSecret } from "@/lib/site-ask/limit";
import { askBody, originAllowed } from "@/lib/site-ask/model";

/** The largest body read: six earlier messages and a question fit in well under this. */
const MAX_BODY = 12_000;

export async function POST(req: NextRequest) {
  const production = process.env.NODE_ENV === "production";
  // a page on another site may not spend this site's questions
  if (!originAllowed(req.headers.get("origin"), req.headers.get("host"), production))
    return NextResponse.json({ error: "bad" }, { status: 403 });
  // a body too large to be a question is refused before it is read in full
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY)
    return NextResponse.json({ error: "bad" }, { status: 413 });
  const raw = await req.text().catch(() => "");
  if (raw.length > MAX_BODY) return NextResponse.json({ error: "bad" }, { status: 413 });
  let json: unknown = null;
  try {
    json = JSON.parse(raw);
  } catch {
    // not JSON: refused below
  }
  const parsed = askBody.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "bad" }, { status: 400 });
  if (!chatAssistantEnabled(process.env))
    return NextResponse.json({ error: "off" }, { status: 503 });

  const address =
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const secret = visitorSecret();
  if (!secret) {
    console.error("[site-ask] CRON_SECRET is missing: the bar is refusing questions");
    return NextResponse.json({ error: "broke" }, { status: 503 });
  }
  const allowance = await takeQuestion(await visitorKey(address, secret));
  if (allowance === "busy") return NextResponse.json({ error: "busy" }, { status: 429 });
  // the live site never answers uncounted; on a developer's own computer the table may not exist yet
  if (allowance === "error" && production)
    return NextResponse.json({ error: "broke" }, { status: 503 });

  const reply = await answerVisitor(parsed.data);
  if (!reply) return NextResponse.json({ error: "broke" }, { status: 502 });
  return NextResponse.json({ reply });
}
