// ============================================================
// POST /api/ask
// The home page's question bar: a visitor's question, answered by Karman's automated assistant
// (src/lib/site-ask). Public, with a spending cap per visitor and for the whole site.
// ============================================================
import { NextRequest, NextResponse } from "next/server";
import { chatAssistantEnabled } from "@/lib/chat-assistant/model";
import { answerVisitor } from "@/lib/site-ask/claude";
import { takeQuestion, visitorKey } from "@/lib/site-ask/limit";
import { askBody } from "@/lib/site-ask/model";

export async function POST(req: NextRequest) {
  const parsed = askBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad" }, { status: 400 });
  if (!chatAssistantEnabled(process.env))
    return NextResponse.json({ error: "off" }, { status: 503 });

  const address =
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const allowance = await takeQuestion(await visitorKey(address));
  if (allowance === "busy") return NextResponse.json({ error: "busy" }, { status: 429 });
  // the live site never answers uncounted; on a developer's own computer the table may not exist yet
  if (allowance === "error" && process.env.NODE_ENV === "production")
    return NextResponse.json({ error: "broke" }, { status: 503 });

  const reply = await answerVisitor(parsed.data);
  if (!reply) return NextResponse.json({ error: "broke" }, { status: 502 });
  return NextResponse.json({ reply });
}
